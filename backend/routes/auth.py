import re
import secrets
import os
import phonenumbers

from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify
from werkzeug.security import generate_password_hash, check_password_hash
from flask_jwt_extended import create_access_token
from sqlalchemy.exc import SQLAlchemyError
from extensions import db, limiter
from models import User, PendingRegistration, PasswordReset
from email_service import send_email
from google.oauth2 import id_token
from google.auth.transport import requests as google_requests


auth_bp = Blueprint("auth", __name__, url_prefix="/api/auth")


def utc_now():
    # Naive UTC datetime for consistent SQLite comparisons.
    return datetime.now(timezone.utc).replace(tzinfo=None)


def validate_phone(phone, country_code):
    if not isinstance(phone, str) or not isinstance(country_code, str):
        return None

    phone = phone.strip()
    country_code = country_code.strip()

    if not phone.isdigit():
        return None

    if not country_code.startswith("+") or not country_code[1:].isdigit():
        return None

    try:
        parsed = phonenumbers.parse(country_code + phone, None)

        if not phonenumbers.is_valid_number(parsed):
            return None

        return phonenumbers.format_number(
            parsed,
            phonenumbers.PhoneNumberFormat.E164
        )

    except phonenumbers.NumberParseException:
        return None


def validate_password(password):
    if not isinstance(password, str) or len(password) < 8:
        return False

    return all([
        re.search(r"[A-Z]", password),
        re.search(r"[a-z]", password),
        re.search(r"\d", password),
        re.search(r"[^A-Za-z0-9]", password)
    ])


def generate_otp():
    return f"{secrets.randbelow(1000000):06d}"


def send_registration_otp(registration):
    otp = generate_otp()

    registration.otp_hash = generate_password_hash(otp)
    registration.expires_at = utc_now() + timedelta(minutes=5)
    registration.attempts = 0

    db.session.commit()

    email_sent = send_email(
        subject="SwiftTrack - Email Verification Code",
        recipients=registration.email,
        body=f"""
Hello {registration.full_name},

Thank you for registering with SwiftTrack.

Your email verification code is:

{otp}

This code expires in 5 minutes.

If you did not request this registration, please ignore this email.

SwiftTrack Team
"""
    )

    return email_sent


@auth_bp.route("/register", methods=["POST"])
@limiter.limit("5 per hour")
def register():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    full_name = data.get("full_name")
    email = data.get("email")
    phone = data.get("phone")
    country_code = data.get("country_code")
    password = data.get("password")
    account_type = data.get("account_type", "customer")

    if not all(isinstance(value, str) for value in [
        full_name, email, phone, country_code, password, account_type
    ]):
        return jsonify({"message": "All fields are required"}), 400

    full_name = full_name.strip()
    email = email.strip().lower()
    account_type = account_type.strip().lower()

    if not full_name or len(full_name) > 100:
        return jsonify({"message": "Enter a valid full name"}), 400

    if len(email) > 120 or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        return jsonify({"message": "Enter a valid email address"}), 400

    if account_type not in ["customer", "rider"]:
        return jsonify({"message": "Invalid account type"}), 400

    if not validate_password(password):
        return jsonify({
            "message": (
                "Password must contain at least 8 characters, "
                "an uppercase letter, a lowercase letter, "
                "a number and a special character"
            )
        }), 400

    formatted_phone = validate_phone(phone, country_code)

    if not formatted_phone:
        return jsonify({
            "message": "Enter a valid phone number for the selected country"
        }), 400

    existing_user = User.query.filter(
        (User.email == email) | (User.phone == formatted_phone)
    ).first()

    if existing_user:
        return jsonify({
            "message": "Email or phone number already registered"
        }), 409

    existing_pending = PendingRegistration.query.filter(
        (PendingRegistration.email == email) |
        (PendingRegistration.phone == formatted_phone)
    ).first()

    if existing_pending:
        return jsonify({
            "message": (
                "A registration verification is already pending. "
                "Please request a new OTP."
            )
        }), 409

    registration = PendingRegistration(
        full_name=full_name,
        email=email,
        phone=formatted_phone,
        password_hash=generate_password_hash(password),
        role=account_type,
        otp_hash="",
        expires_at=utc_now() + timedelta(minutes=5)
    )

    try:
        db.session.add(registration)
        db.session.flush()

        email_sent = send_registration_otp(registration)

        if not email_sent:
            db.session.delete(registration)
            db.session.commit()

            return jsonify({
                "message": "Unable to send verification email. Please try again."
            }), 500

    except Exception:
        db.session.rollback()
        return jsonify({
            "message": "Unable to start registration. Please try again."
        }), 500

    return jsonify({
        "message": "A verification code has been sent to your email.",
        "email": email
    }), 200


@auth_bp.route("/verify-otp", methods=["POST"])
@limiter.limit("5 per minute")
def verify_otp():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    email = data.get("email")
    otp = data.get("otp")

    if not isinstance(email, str) or not isinstance(otp, str):
        return jsonify({"message": "Email and OTP are required"}), 400

    email = email.strip().lower()
    otp = otp.strip()

    if not re.fullmatch(r"\d{6}", otp):
        return jsonify({"message": "Enter a valid 6-digit OTP"}), 400

    registration = PendingRegistration.query.filter_by(
        email=email
    ).first()

    if not registration:
        return jsonify({
            "message": "No pending registration found. Please register again."
        }), 404

    if registration.expires_at <= utc_now():
        db.session.delete(registration)
        db.session.commit()

        return jsonify({
            "message": "OTP has expired. Please register again."
        }), 400

    if registration.attempts >= 5:
        db.session.delete(registration)
        db.session.commit()

        return jsonify({
            "message": "Too many incorrect attempts. Please register again."
        }), 429

    if not check_password_hash(registration.otp_hash, otp):
        registration.attempts += 1
        db.session.commit()

        return jsonify({
            "message": "Incorrect verification code."
        }), 400

    existing_user = User.query.filter(
        (User.email == registration.email) |
        (User.phone == registration.phone)
    ).first()

    if existing_user:
        db.session.delete(registration)
        db.session.commit()

        return jsonify({
            "message": "Email or phone number already registered."
        }), 409

    new_user = User(
        full_name=registration.full_name,
        email=registration.email,
        phone=registration.phone,
        password_hash=registration.password_hash,
        role=registration.role,
        account_status=(
            "active" if registration.role == "customer" else "pending"
        )
    )

    try:
        db.session.add(new_user)
        db.session.delete(registration)
        db.session.commit()

    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to complete registration"}), 500

    message = (
        "Email verified and account created successfully. Please sign in."
        if new_user.role == "customer"
        else "Email verified. Rider application submitted. Await administrator approval."
    )

    return jsonify({
        "message": message,
        "user": {
            "id": new_user.id,
            "full_name": new_user.full_name,
            "email": new_user.email,
            "role": new_user.role,
            "account_status": new_user.account_status
        }
    }), 201


@auth_bp.route("/resend-otp", methods=["POST"])
@limiter.limit("3 per hour")
def resend_otp():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    email = data.get("email")

    if not isinstance(email, str):
        return jsonify({"message": "Email is required"}), 400

    email = email.strip().lower()

    registration = PendingRegistration.query.filter_by(
        email=email
    ).first()

    if not registration:
        return jsonify({
            "message": "No pending registration found. Please register again."
        }), 404

    try:
        email_sent = send_registration_otp(registration)

        if not email_sent:
            return jsonify({
                "message": "Unable to send OTP. Please try again."
            }), 500

    except Exception:
        db.session.rollback()
        return jsonify({
            "message": "Unable to resend OTP. Please try again."
        }), 500

    return jsonify({
        "message": "A new verification code has been sent to your email."
    }), 200

@auth_bp.route("/google/register", methods=["POST"])
@limiter.limit("5 per hour")
def google_register():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    credential = data.get("credential")
    phone = data.get("phone")
    country_code = data.get("country_code")
    account_type = data.get("account_type", "customer")

    if not all(isinstance(value, str) for value in [
        credential, phone, country_code, account_type
    ]):
        return jsonify({"message": "All fields are required"}), 400

    account_type = account_type.strip().lower()

    if account_type not in ["customer", "rider"]:
        return jsonify({"message": "Invalid account type"}), 400

    formatted_phone = validate_phone(phone, country_code)

    if not formatted_phone:
        return jsonify({"message": "Enter a valid phone number"}), 400

    try:
        google_user = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            os.getenv("GOOGLE_CLIENT_ID")
        )

        if not google_user.get("email_verified"):
            return jsonify({"message": "Google email is not verified"}), 401

        email = google_user.get("email", "").strip().lower()
        full_name = google_user.get("name", "").strip()

        if not email or not full_name or len(full_name) > 100:
            return jsonify({"message": "Invalid Google account details"}), 400

        existing_user = User.query.filter(
            (User.email == email) | (User.phone == formatted_phone)
        ).first()

        if existing_user:
            return jsonify({
                "message": "Email or phone number already registered. Please sign in."
            }), 409

        existing_pending = PendingRegistration.query.filter(
            (PendingRegistration.email == email) |
            (PendingRegistration.phone == formatted_phone)
        ).first()

        if existing_pending:
            return jsonify({
                "message": "A registration with this email or phone is already pending."
            }), 409

        new_user = User(
            full_name=full_name,
            email=email,
            phone=formatted_phone,
            password_hash=generate_password_hash(secrets.token_urlsafe(32)),
            role=account_type,
            account_status=(
                "active" if account_type == "customer" else "pending"
            )
        )

        db.session.add(new_user)
        db.session.commit()

        return jsonify({
            "message": (
                "Google registration successful. You can now sign in."
                if account_type == "customer"
                else "Google registration successful. Your rider application is awaiting administrator approval."
            ),
            "user": {
                "id": new_user.id,
                "full_name": new_user.full_name,
                "email": new_user.email,
                "role": new_user.role,
                "account_status": new_user.account_status
            }
        }), 201

    except ValueError:
        return jsonify({"message": "Invalid Google credential"}), 401

    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to create your account"}), 500

    except Exception:
        db.session.rollback()
        return jsonify({"message": "Google registration failed"}), 500

@auth_bp.route("/google", methods=["POST"])
@limiter.limit("5 per minute")
def google_login():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    credential = data.get("credential")

    if not isinstance(credential, str) or not credential:
        return jsonify({"message": "Google credential is required"}), 400

    try:
        google_user = id_token.verify_oauth2_token(
            credential,
            google_requests.Request(),
            os.getenv("GOOGLE_CLIENT_ID")
        )

        if not google_user.get("email_verified"):
            return jsonify({"message": "Google email is not verified"}), 401

        email = google_user.get("email", "").lower()

        user = User.query.filter_by(email=email).first()

        if not user:
            return jsonify({
                "message": "No account found. Please register first."
            }), 404

        if user.account_status != "active":
            return jsonify({
                "message": "Your account is not active. Please contact support."
            }), 403

        access_token = create_access_token(
            identity=str(user.id),
            additional_claims={"role": user.role}
        )

        return jsonify({
            "message": "Google login successful",
            "access_token": access_token,
            "user": {
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "role": user.role
            }
        }), 200

    except ValueError:
        return jsonify({"message": "Invalid Google credential"}), 401

    except Exception:
        return jsonify({"message": "Google login failed"}), 500

@auth_bp.route("/forgot-password", methods=["POST"])
@limiter.limit("3 per hour")
def forgot_password():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    email = data.get("email")

    if not isinstance(email, str) or not email.strip():
        return jsonify({"message": "Enter a valid email address"}), 400

    email = email.strip().lower()

    user = User.query.filter_by(email=email).first()

    # Use a generic response to avoid revealing registered emails.
    generic_message = (
        "If an eligible account exists, a password reset code will be sent."
    )

    if not user:
        return jsonify({"message": generic_message}), 200

    otp = str(secrets.randbelow(900000) + 100000)

    reset_record = PasswordReset.query.filter_by(email=email).first()

    if not reset_record:
        reset_record = PasswordReset(email=email)

    reset_record.otp_hash = generate_password_hash(otp)
    reset_record.expires_at = utc_now() + timedelta(minutes=5)
    reset_record.attempts = 0

    db.session.add(reset_record)
    db.session.commit()

    email_sent = send_email(
        "SwiftTrack Password Reset Code",
        email,
        f"""
Hello {user.full_name},

Your SwiftTrack password reset code is: {otp}

This code expires in 5 minutes.

If you did not request this, please ignore this email.
"""
    )

    if not email_sent:
        db.session.delete(reset_record)
        db.session.commit()
        return jsonify({
            "message": "Unable to send the reset code. Please try again."
        }), 500

    return jsonify({"message": generic_message}), 200

@auth_bp.route("/reset-password", methods=["POST"])
@limiter.limit("5 per hour")
def reset_password():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    email = data.get("email")
    otp = data.get("otp")
    new_password = data.get("new_password")

    if not all(isinstance(value, str) for value in [
        email, otp, new_password
    ]):
        return jsonify({"message": "All fields are required"}), 400

    email = email.strip().lower()

    if not re.fullmatch(r"\d{6}", otp):
        return jsonify({"message": "Invalid reset code"}), 400

    if (
        len(new_password) < 8
        or not re.search(r"[A-Z]", new_password)
        or not re.search(r"[a-z]", new_password)
        or not re.search(r"\d", new_password)
        or not re.search(r"[^A-Za-z0-9]", new_password)
    ):
        return jsonify({
            "message": (
                "Password must contain at least 8 characters, "
                "uppercase, lowercase, number and special character."
            )
        }), 400

    reset_record = PasswordReset.query.filter_by(email=email).first()

    if not reset_record:
        return jsonify({"message": "Invalid or expired reset code"}), 400

    if utc_now() > reset_record.expires_at.replace(tzinfo=None):
        db.session.delete(reset_record)
        db.session.commit()
        return jsonify({"message": "Reset code has expired"}), 400

    if reset_record.attempts >= 5:
        db.session.delete(reset_record)
        db.session.commit()
        return jsonify({
            "message": "Too many attempts. Request a new reset code."
        }), 429

    if not check_password_hash(reset_record.otp_hash, otp):
        reset_record.attempts += 1
        db.session.commit()
        return jsonify({"message": "Incorrect reset code"}), 400

    user = User.query.filter_by(email=email).first()

    if not user:
        db.session.delete(reset_record)
        db.session.commit()
        return jsonify({"message": "Account not found"}), 404

    user.password_hash = generate_password_hash(new_password)

    db.session.delete(reset_record)
    db.session.commit()

    return jsonify({
        "message": "Password reset successful. You can now sign in."
    }), 200

@auth_bp.route("/login", methods=["POST"])
@limiter.limit("5 per minute")
def login():
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    email = data.get("email")
    password = data.get("password")

    if not isinstance(email, str) or not isinstance(password, str):
        return jsonify({
            "message": "Email and password are required"
        }), 400

    email = email.strip().lower()

    if not email or not password:
        return jsonify({
            "message": "Email and password are required"
        }), 400

    user = User.query.filter_by(email=email).first()

    if not user or not check_password_hash(
        user.password_hash, password
    ):
        return jsonify({
            "message": "Invalid email or password"
        }), 401

    if user.account_status == "deactivated":
        return jsonify({
            "message": "Your account has been deactivated. Please contact support."
        }), 403

    if user.account_status == "pending":
        return jsonify({
            "message": "Your rider application is awaiting administrator approval."
        }), 403

    if user.account_status == "rejected":
        return jsonify({
            "message": "Your rider application was rejected. Please contact support."
        }), 403

    if user.account_status != "active":
        return jsonify({
            "message": "Your account is not active. Please contact support."
        }), 403

    access_token = create_access_token(
        identity=str(user.id),
        additional_claims={"role": user.role}
    )

    return jsonify({
        "message": "Login successful",
        "access_token": access_token,
        "user": {
            "id": user.id,
            "full_name": user.full_name,
            "email": user.email,
            "role": user.role
        }
    }), 200