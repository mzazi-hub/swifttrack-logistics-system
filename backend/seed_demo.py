from app import create_app
from extensions import db
from models import User
from werkzeug.security import generate_password_hash

app = create_app()

demo_users = [
    {
        "full_name": "Demo Customer",
        "email": "customer@swifttrack-demo.test",
        "phone": "0700000001",
        "password": "CustomerDemo2026!",
        "role": "customer",
    },
    {
        "full_name": "Demo Rider",
        "email": "rider@swifttrack-demo.test",
        "phone": "0700000002",
        "password": "RiderDemo2026!",
        "role": "rider",
    },
    {
        "full_name": "Demo Administrator",
        "email": "admin@swifttrack-demo.test",
        "phone": "0700000003",
        "password": "AdminDemo2026!",
        "role": "admin",
    },
    {
        "full_name": "Demo Owner",
        "email": "owner@swifttrack-demo.test",
        "phone": "0700000004",
        "password": "OwnerDemo2026!",
        "role": "owner",
    },
]

with app.app_context():
    for account in demo_users:
        user = User.query.filter_by(email=account["email"]).first()

        if not user:
            user = User(
                full_name=account["full_name"],
                email=account["email"],
                phone=account["phone"],
                password_hash=generate_password_hash(account["password"]),
                role=account["role"],
                account_status="active",
            )
            db.session.add(user)

    db.session.commit()
    print("Demo accounts created successfully.")