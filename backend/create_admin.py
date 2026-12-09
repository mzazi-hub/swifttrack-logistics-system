from getpass import getpass

from werkzeug.security import generate_password_hash

from app import create_app
from extensions import db
from models import User


app = create_app()

with app.app_context():
    print("\n=== SwiftTrack Administrator Account Creation ===")

    full_name = input("Administrator full name: ").strip()
    email = input("Administrator email: ").strip().lower()
    phone = input("Administrator phone: ").strip()
    password = getpass("Administrator password: ")

    if not all([full_name, email, phone, password]):
        print("All fields are required.")

    elif (
        len(password) < 8
        or not any(c.isupper() for c in password)
        or not any(c.islower() for c in password)
        or not any(c.isdigit() for c in password)
        or not any(not c.isalnum() for c in password)
    ):
        print(
            "Password must contain at least 8 characters, "
            "including uppercase, lowercase, number, and special character."
        )

    else:
        existing_user = User.query.filter(
            (User.email == email) | (User.phone == phone)
        ).first()

        if existing_user:
            print("Email or phone number is already registered.")

        else:
            admin = User(
                full_name=full_name,
                email=email,
                phone=phone,
                password_hash=generate_password_hash(password),
                role="admin",
                account_status="active"
            )

            db.session.add(admin)
            db.session.commit()

            print("\nAdministrator account created successfully!")