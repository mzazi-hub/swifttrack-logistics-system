from functools import wraps
import re
import phonenumbers

from flask import Blueprint, jsonify, request
from flask_jwt_extended import jwt_required, get_jwt_identity
from werkzeug.security import generate_password_hash
from sqlalchemy.exc import SQLAlchemyError

from email_service import send_email
from extensions import db
from models import User, Parcel, AdminActivity


admin_bp = Blueprint("admin", __name__, url_prefix="/api/admin")

def log_admin_activity(
    admin_id,
    action,
    description,
    affected_user_id=None,
    parcel_id=None
):
    activity = AdminActivity(
        admin_id=admin_id,
        action=action,
        description=description,
        affected_user_id=affected_user_id,
        parcel_id=parcel_id
    )

    db.session.add(activity)


def admin_required(fn):
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        user_id = get_jwt_identity()
        user = db.session.get(User, int(user_id))

        if (
            not user
            or user.role not in ("admin", "owner")
            or user.account_status != "active"
        ):
            return jsonify({
                "message": "Active administrator access required"
            }), 403

        return fn(*args, **kwargs)

    return wrapper


def owner_required(fn):
    @wraps(fn)
    @jwt_required()
    def wrapper(*args, **kwargs):
        user_id = get_jwt_identity()
        user = db.session.get(User, int(user_id))

        if (
            not user
            or user.role != "owner"
            or user.account_status != "active"
        ):
            return jsonify({
                "message": "Active owner access required"
            }), 403

        return fn(*args, **kwargs)

    return wrapper


def validate_admin_data(data):
    if not isinstance(data, dict):
        return None, "Invalid request data"

    full_name = data.get("full_name")
    email = data.get("email")
    phone = data.get("phone")
    password = data.get("password")

    if not all(isinstance(value, str) for value in [
        full_name, email, phone, password
    ]):
        return None, "All fields are required"

    full_name = full_name.strip()
    email = email.strip().lower()
    phone = phone.strip()

    if not full_name or len(full_name) > 100:
        return None, "Enter a valid full name"

    if len(email) > 120 or not re.fullmatch(
        r"[^@\s]+@[^@\s]+\.[^@\s]+", email
    ):
        return None, "Enter a valid email address"

    if not (
        len(password) >= 8
        and re.search(r"[A-Z]", password)
        and re.search(r"[a-z]", password)
        and re.search(r"\d", password)
        and re.search(r"[^A-Za-z0-9]", password)
    ):
        return None, (
            "Password must contain at least 8 characters, "
            "an uppercase letter, a lowercase letter, "
            "a number and a special character"
        )

    try:
        parsed_phone = phonenumbers.parse(phone, None)

        if not phonenumbers.is_valid_number(parsed_phone):
            return None, "Enter a valid international phone number"

        phone = phonenumbers.format_number(
            parsed_phone,
            phonenumbers.PhoneNumberFormat.E164
        )

    except phonenumbers.NumberParseException:
        return None, "Enter a valid international phone number"

    return {
        "full_name": full_name,
        "email": email,
        "phone": phone,
        "password": password,
    }, None


# RIDER APPLICATIONS

@admin_bp.route("/rider-applications", methods=["GET"])
@admin_required
def get_rider_applications():
    riders = User.query.filter_by(
        role="rider",
        account_status="pending"
    ).all()

    return jsonify({
        "rider_applications": [
            {
                "id": rider.id,
                "full_name": rider.full_name,
                "email": rider.email,
                "phone": rider.phone,
                "account_status": rider.account_status
            }
            for rider in riders
        ]
    }), 200


@admin_bp.route(
    "/rider-applications/<int:rider_id>/approve",
    methods=["PATCH"]
)
@admin_required
def approve_rider(rider_id):
    rider = User.query.filter_by(
        id=rider_id,
        role="rider"
    ).first()

    if not rider:
        return jsonify({"message": "Rider not found"}), 404

    if rider.account_status != "pending":
        return jsonify({
            "message": "Only pending applications can be approved"
        }), 400

    rider.account_status = "active"

    log_admin_activity(
        admin_id=int(get_jwt_identity()),
        action="RIDER_APPROVED",
        description=f"Approved rider application for {rider.full_name}",
        affected_user_id=rider.id
    )

    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to approve rider"}), 500

    email_sent = send_email(
        subject="SwiftTrack - Rider Application Approved",
        recipients=rider.email,
        body=f"""
Hello {rider.full_name},

Congratulations!

Your SwiftTrack rider application has been approved.

Your rider account is now active. You can log in to SwiftTrack
and access your rider dashboard.

Welcome to the SwiftTrack team!

SwiftTrack Team
"""
    )

    print("APPROVAL EMAIL RESULT:", email_sent)

    return jsonify({
        "message": "Rider approved successfully"
    }), 200


@admin_bp.route(
    "/rider-applications/<int:rider_id>/reject",
    methods=["PATCH"]
)
@admin_required
def reject_rider(rider_id):
    rider = User.query.filter_by(
        id=rider_id,
        role="rider"
    ).first()

    if not rider:
        return jsonify({"message": "Rider not found"}), 404

    if rider.account_status != "pending":
        return jsonify({
            "message": "Only pending applications can be rejected"
        }), 400

    rider.account_status = "rejected"

    log_admin_activity(
        admin_id=int(get_jwt_identity()),
        action="RIDER_REJECTED",
        description=f"Rejected rider application for {rider.full_name}",
        affected_user_id=rider.id
    )

    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to reject rider"}), 500

    email_sent = send_email(
        subject="SwiftTrack - Rider Application Update",
        recipients=rider.email,
        body=f"""
Hello {rider.full_name},

Thank you for applying to become a SwiftTrack rider.

Unfortunately, your application has not been approved at this time.

Thank you for your interest in joining the SwiftTrack team.

SwiftTrack Team
"""
    )

    print("REJECTION EMAIL RESULT:", email_sent)

    return jsonify({
        "message": "Rider application rejected"
    }), 200


# CUSTOMER AND RIDER MANAGEMENT

@admin_bp.route("/users", methods=["GET"])
@admin_required
def get_users():
    users = User.query.filter(
        User.role.in_(["customer", "rider"])
    ).order_by(User.created_at.desc()).all()

    return jsonify({
        "users": [
            {
                "id": user.id,
                "full_name": user.full_name,
                "email": user.email,
                "phone": user.phone,
                "role": user.role,
                "account_status": user.account_status,
                "created_at": user.created_at.isoformat()
            }
            for user in users
        ]
    }), 200


# ADMINISTRATOR MANAGEMENT

@admin_bp.route("/admins", methods=["GET"])
@owner_required
def get_admins():
    admins = User.query.filter_by(
        role="admin"
    ).order_by(User.created_at.desc()).all()

    return jsonify({
        "admins": [
            {
                "id": admin.id,
                "full_name": admin.full_name,
                "email": admin.email,
                "phone": admin.phone,
                "account_status": admin.account_status,
                "created_at": admin.created_at.isoformat()
            }
            for admin in admins
        ]
    }), 200


@admin_bp.route("/admins", methods=["POST"])
@owner_required
def create_admin():
    data = request.get_json(silent=True)
    cleaned, error = validate_admin_data(data)

    if error:
        return jsonify({"message": error}), 400

    existing_user = User.query.filter(
        (User.email == cleaned["email"]) |
        (User.phone == cleaned["phone"])
    ).first()

    if existing_user:
        return jsonify({
            "message": "Email or phone number is already registered"
        }), 409

    new_admin = User(
        full_name=cleaned["full_name"],
        email=cleaned["email"],
        phone=cleaned["phone"],
        password_hash=generate_password_hash(cleaned["password"]),
        role="admin",
        account_status="active"
    )

    try:
        db.session.add(new_admin)
        db.session.flush()

        log_admin_activity(
            admin_id=int(get_jwt_identity()),
            action="ADMIN_CREATED",
            description=f"Created administrator account for {new_admin.full_name}",
            affected_user_id=new_admin.id
        )

        db.session.commit()

    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to create administrator"}), 500

    return jsonify({
        "message": "Administrator created successfully",
        "admin": {
            "id": new_admin.id,
            "full_name": new_admin.full_name,
            "email": new_admin.email,
            "phone": new_admin.phone,
            "account_status": new_admin.account_status
        }
    }), 201


# ACCOUNT DEACTIVATION

@admin_bp.route("/users/<int:user_id>/deactivate", methods=["PATCH"])
@admin_required
def deactivate_user(user_id):
    current_admin_id = int(get_jwt_identity())

    if user_id == current_admin_id:
        return jsonify({
            "message": "You cannot deactivate your own account"
        }), 400

    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"message": "Account not found"}), 404

    current_admin = db.session.get(User, current_admin_id)

    if user.role == "owner":
        return jsonify({
            "message": "The owner account cannot be deactivated"
        }), 403

    if user.role == "admin" and current_admin.role != "owner":
        return jsonify({
            "message": "Only the owner can deactivate administrators"
        }), 403

    if user.account_status == "deactivated":
        return jsonify({
            "message": "This account is already deactivated"
        }), 400

    user.account_status = "deactivated"

    log_admin_activity(
        admin_id=current_admin_id,
        action="ACCOUNT_DEACTIVATED",
        description=f"Deactivated account belonging to {user.full_name}",
        affected_user_id=user.id
    )

    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to deactivate account"}), 500

    return jsonify({
        "message": "Account deactivated successfully"
    }), 200


# ACCOUNT REACTIVATION

@admin_bp.route("/users/<int:user_id>/activate", methods=["PATCH"])
@admin_required
def activate_user(user_id):
    user = db.session.get(User, user_id)

    if not user:
        return jsonify({"message": "Account not found"}), 404

    current_admin_id = int(get_jwt_identity())
    current_admin = db.session.get(User, current_admin_id)

    if user.role == "owner":
        return jsonify({
            "message": "The owner account cannot be modified"
        }), 403

    if user.role == "admin" and current_admin.role != "owner":
        return jsonify({
            "message": "Only the owner can reactivate administrators"
        }), 403

    if user.account_status != "deactivated":
        return jsonify({
            "message": "This account is not deactivated"
        }), 400

    # Riders must go through approval again.
    if user.role == "rider":
        user.account_status = "pending"
    else:
        user.account_status = "active"

    log_admin_activity(
        admin_id=current_admin_id,
        action="ACCOUNT_REACTIVATED",
        description=f"Reactivated account belonging to {user.full_name}",
        affected_user_id=user.id
    )

    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to reactivate account"}), 500

    return jsonify({
        "message": "Account reactivated successfully",
        "account_status": user.account_status
    }), 200


# PARCEL MANAGEMENT

@admin_bp.route("/parcels", methods=["GET"])
@admin_required
def get_all_parcels():
    parcels = Parcel.query.order_by(
        Parcel.created_at.desc()
    ).all()

    parcel_list = []

    for parcel in parcels:
        customer = db.session.get(User, parcel.customer_id)

        rider = (
            db.session.get(User, parcel.rider_id)
            if parcel.rider_id
            else None
        )

        parcel_list.append({
            "id": parcel.id,
            "tracking_number": parcel.tracking_number,
            "sender_name": parcel.sender_name,
            "receiver_name": parcel.receiver_name,
            "pickup_address": parcel.pickup_address,
            "delivery_address": parcel.delivery_address,
            "delivery_fee": parcel.delivery_fee,
            "status": parcel.status,
            "customer_name": customer.full_name if customer else "Unknown",
            "rider_name": rider.full_name if rider else "Not assigned",
            "created_at": parcel.created_at.isoformat()
        })

    return jsonify({
        "parcels": parcel_list
    }), 200


@admin_bp.route(
    "/parcels/<int:parcel_id>/assign",
    methods=["PATCH"]
)
@admin_required
def assign_parcel(parcel_id):
    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    rider_id = data.get("rider_id")

    if not isinstance(rider_id, int) or isinstance(rider_id, bool):
        return jsonify({"message": "A valid rider ID is required"}), 400

    rider = User.query.filter_by(
        id=rider_id,
        role="rider",
        account_status="active"
    ).first()

    if not rider:
        return jsonify({"message": "Approved rider not found"}), 404

    parcel = db.session.get(Parcel, parcel_id)

    if not parcel:
        return jsonify({"message": "Parcel not found"}), 404

    if parcel.status != "pending":
        return jsonify({
            "message": "Only pending parcels can be assigned"
        }), 400

    parcel.rider_id = rider.id

    log_admin_activity(
        admin_id=int(get_jwt_identity()),
        action="PARCEL_ASSIGNED",
        description=(
            f"Assigned parcel {parcel.tracking_number} "
            f"to rider {rider.full_name}"
        ),
        affected_user_id=rider.id,
        parcel_id=parcel.id
    )

    try:
        db.session.commit()
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to assign parcel"}), 500

    return jsonify({
        "message": "Parcel assigned successfully",
        "rider_name": rider.full_name
    }), 200

# ADMIN ACTIVITY LOGS

@admin_bp.route("/activity-logs", methods=["GET"])
@admin_required
def get_activity_logs():
    activities = AdminActivity.query.order_by(
        AdminActivity.created_at.desc()
    ).limit(100).all()

    return jsonify({
        "activities": [
            {
                "id": activity.id,
                "admin_id": activity.admin_id,
                "admin_name": (
                    db.session.get(User, activity.admin_id).full_name
                    if db.session.get(User, activity.admin_id)
                    else "Unknown"
                ),
                "action": activity.action,
                "description": activity.description,
                "affected_user_id": activity.affected_user_id,
                "parcel_id": activity.parcel_id,
                "created_at": activity.created_at.isoformat()
            }
            for activity in activities
        ]
    }), 200