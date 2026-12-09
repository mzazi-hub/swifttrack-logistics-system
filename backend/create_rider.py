from getpass import getpass

from werkzeug.security import generate_password_hash

from app import create_app
from extensions import db
from models import User


app = create_app()

with app.app_context():
    print("\n=== SwiftTrack Rider Account Creation ===")

    full_name = input("Rider full name: ").strip()
    email = input("Rider email: ").strip().lower()
    phone = input("Rider phone: ").strip()
    password = getpass("Rider password: ")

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
            rider = User(
                full_name=full_name,
                email=email,
                phone=phone,
                password_hash=generate_password_hash(password),
                role="rider"
            )

            db.session.add(rider)
            db.session.commit()

            print("Rider account created successfully!")