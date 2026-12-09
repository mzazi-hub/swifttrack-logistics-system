from flask import Blueprint, request, jsonify
from flask_jwt_extended import jwt_required, get_jwt_identity
from sqlalchemy.exc import SQLAlchemyError
from extensions import db
from models import User, Parcel, DeliveryHistory
from email_service import send_email


import phonenumbers
import uuid

parcels_bp = Blueprint("parcels", __name__, url_prefix="/api")


def validate_parcel_data(data):
    if not isinstance(data, dict):
        return None, "Invalid request data"

    fields = {
        "sender_name": 100,
        "sender_phone": 20,
        "receiver_name": 100,
        "receiver_phone": 20,
        "pickup_address": 255,
        "delivery_address": 255,
        "description": 255,
    }

    cleaned = {}

    for field, max_length in fields.items():
        value = data.get(field, "")

        if not isinstance(value, str):
            return None, f"{field.replace('_', ' ').title()} must be text"

        value = value.strip()

        if field != "description" and not value:
            return None, f"{field.replace('_', ' ').title()} is required"

        if len(value) > max_length:
            return None, f"{field.replace('_', ' ').title()} is too long"

        cleaned[field] = value

    # Validate and normalize sender phone
    for field in ["sender_phone", "receiver_phone"]:
        try:
            parsed_phone = phonenumbers.parse(cleaned[field], None)

            if not phonenumbers.is_valid_number(parsed_phone):
                return None, f"Please enter a valid {field.replace('_', ' ')}"

            cleaned[field] = phonenumbers.format_number(
                parsed_phone,
                phonenumbers.PhoneNumberFormat.E164
            )

        except phonenumbers.NumberParseException:
            return None, f"Please enter a valid {field.replace('_', ' ')}"

    return cleaned, None


@parcels_bp.route("/parcels/", methods=["POST"])
@jwt_required()
def create_parcel():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user or user.role != "customer":
        return jsonify({"message": "Customer access required"}), 403

    if user.account_status != "active":
        return jsonify({"message": "Your account is not active"}), 403

    data = request.get_json(silent=True)
    cleaned, error = validate_parcel_data(data)

    if error:
        return jsonify({"message": error}), 400

    tracking_number = "ST" + uuid.uuid4().hex[:10].upper()

    parcel = Parcel(
        tracking_number=tracking_number,
        customer_id=user.id,
        sender_name=cleaned["sender_name"],
        sender_phone=cleaned["sender_phone"],
        receiver_name=cleaned["receiver_name"],
        receiver_phone=cleaned["receiver_phone"],
        pickup_address=cleaned["pickup_address"],
        delivery_address=cleaned["delivery_address"],
        description=cleaned["description"],
        delivery_fee=300,
        status="pending",
    )

    try:
        db.session.add(parcel)
        db.session.flush()

        history = DeliveryHistory(
            parcel_id=parcel.id,
            status="pending",
            location=cleaned["pickup_address"],
            note="Parcel booking created",
        )

        db.session.add(history)
        db.session.commit()

        send_email(
            subject="SwiftTrack - Parcel Booking Confirmation",
            recipients=user.email,
            body=f"""
        Hello {user.full_name},

        Your parcel has been successfully booked with SwiftTrack.

        Tracking Number: {parcel.tracking_number}
        Sender: {parcel.sender_name}
        Recipient: {parcel.receiver_name}
        Pickup Address: {parcel.pickup_address}
        Delivery Address: {parcel.delivery_address}
        Delivery Fee: KSh {parcel.delivery_fee}
        Status: {parcel.status.upper()}

        You can use your tracking number to follow your parcel.

        Thank you for choosing SwiftTrack!

        SwiftTrack Team
        """
        )

        return jsonify({
            "message": "Parcel booked successfully",
            "parcel": {
                "id": parcel.id,
                "tracking_number": parcel.tracking_number,
                "status": parcel.status,
                "delivery_fee": parcel.delivery_fee,
            },
        }), 201

    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to book parcel"}), 500


@parcels_bp.route("/parcels/", methods=["GET"])
@jwt_required()
def get_my_parcels():
    user_id = int(get_jwt_identity())

    parcels = Parcel.query.filter_by(
        customer_id=user_id
    ).order_by(Parcel.created_at.desc()).all()

    return jsonify({
        "parcels": [
            {
                "id": parcel.id,
                "tracking_number": parcel.tracking_number,
                "sender_name": parcel.sender_name,
                "receiver_name": parcel.receiver_name,
                "pickup_address": parcel.pickup_address,
                "delivery_address": parcel.delivery_address,
                "status": parcel.status,
                "delivery_fee": parcel.delivery_fee,
                "created_at": parcel.created_at.isoformat(),
            }
            for parcel in parcels
        ]
    }), 200


@parcels_bp.route("/parcels/track/<tracking_number>", methods=["GET"])
def track_parcel(tracking_number):
    parcel = Parcel.query.filter_by(
        tracking_number=tracking_number.strip().upper()
    ).first()

    if not parcel:
        return jsonify({"message": "Parcel not found"}), 404

    history = DeliveryHistory.query.filter_by(
        parcel_id=parcel.id
    ).order_by(DeliveryHistory.created_at.asc()).all()

    return jsonify({
        "parcel": {
            "tracking_number": parcel.tracking_number,
            "status": parcel.status,
            "created_at": parcel.created_at.isoformat(),
            "history": [
                {
                    "status": item.status,
                    "location": item.location,
                    "note": item.note,
                    "created_at": item.created_at.isoformat(),
                }
                for item in history
            ],
        }
    }), 200


@parcels_bp.route("/parcels/<int:parcel_id>/status", methods=["PATCH"])
@jwt_required()
def update_parcel_status(parcel_id):
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user or user.role != "rider":
        return jsonify({"message": "Rider access required"}), 403

    if user.account_status != "active":
        return jsonify({"message": "Your rider account is not active"}), 403

    data = request.get_json(silent=True)

    if not isinstance(data, dict):
        return jsonify({"message": "Invalid request data"}), 400

    status = data.get("status")

    if not isinstance(status, str):
        return jsonify({"message": "A valid status is required"}), 400

    status = status.strip().lower()

    allowed_statuses = [
        "picked_up",
        "in_transit",
        "delivered",
    ]

    if status not in allowed_statuses:
        return jsonify({"message": "Invalid parcel status"}), 400

    parcel = Parcel.query.filter_by(
        id=parcel_id,
        rider_id=user.id
    ).first()

    if not parcel:
        return jsonify({"message": "Assigned parcel not found"}), 404

    status_order = {
        "pending": 0,
        "picked_up": 1,
        "in_transit": 2,
        "delivered": 3,
    }

    if status_order.get(status, 0) != status_order.get(parcel.status, -1) + 1:
        return jsonify({
            "message": "Parcel status cannot skip steps or move backwards"
        }), 400

    try:
        parcel.status = status

        history = DeliveryHistory(
            parcel_id=parcel.id,
            status=status,
            location=parcel.delivery_address if status == "delivered" else None,
            note=f"Parcel status updated to {status.replace('_', ' ')}",
        )

        db.session.add(history)
        db.session.commit()

    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({"message": "Unable to update parcel status"}), 500

    if status == "delivered":
        customer = db.session.get(User, parcel.customer_id)

        if customer:
            email_sent = send_email(
                subject="SwiftTrack - Parcel Delivery Receipt",
                recipients=customer.email,
                body=f"""
Hello {customer.full_name},

Your parcel has been successfully delivered!

DELIVERY RECEIPT

Tracking Number: {parcel.tracking_number}
Recipient Name: {parcel.receiver_name}
Recipient Phone: {parcel.receiver_phone}
Pickup Address: {parcel.pickup_address}
Delivery Address: {parcel.delivery_address}
Description: {parcel.description or "Not provided"}
Delivery Fee: KSh {parcel.delivery_fee:.2f}
Delivery Status: Delivered

Thank you for choosing SwiftTrack.

SwiftTrack Team
"""
            )

            print("DELIVERY RECEIPT EMAIL RESULT:", email_sent)

    return jsonify({
        "message": "Parcel status updated successfully",
        "parcel": {
            "id": parcel.id,
            "tracking_number": parcel.tracking_number,
            "status": parcel.status,
        },
    }), 200

@parcels_bp.route("/rider/parcels", methods=["GET"])
@jwt_required()
def get_rider_parcels():
    user_id = int(get_jwt_identity())
    user = db.session.get(User, user_id)

    if not user or user.role != "rider":
        return jsonify({"message": "Rider access required"}), 403

    if user.account_status != "active":
        return jsonify({"message": "Your rider account is not active"}), 403

    parcels = Parcel.query.filter_by(
        rider_id=user.id
    ).order_by(Parcel.created_at.desc()).all()

    return jsonify({
        "parcels": [
            {
                "id": parcel.id,
                "tracking_number": parcel.tracking_number,
                "sender_name": parcel.sender_name,
                "sender_phone": parcel.sender_phone,
                "receiver_name": parcel.receiver_name,
                "receiver_phone": parcel.receiver_phone,
                "pickup_address": parcel.pickup_address,
                "delivery_address": parcel.delivery_address,
                "status": parcel.status,
                "delivery_fee": parcel.delivery_fee,
                "created_at": parcel.created_at.isoformat(),
            }
            for parcel in parcels
        ]
    }), 200