from app import app
from extensions import db
from models import User


def promote_to_owner():
    email = input("Enter your existing administrator email: ").strip().lower()

    with app.app_context():
        existing_owner = User.query.filter_by(role="owner").first()

        if existing_owner:
            print("An owner account already exists.")
            return

        user = User.query.filter_by(email=email).first()

        if not user:
            print("Account not found.")
            return

        if user.role != "admin":
            print("Only an existing administrator can become owner.")
            return

        if user.account_status != "active":
            print("The administrator account must be active.")
            return

        confirmation = input(
            f"Promote {user.email} to SwiftTrack owner? (yes/no): "
        ).strip().lower()

        if confirmation != "yes":
            print("Promotion cancelled.")
            return

        user.role = "owner"

        try:
            db.session.commit()
            print("Success! Your account is now the SwiftTrack owner.")
        except Exception as error:
            db.session.rollback()
            print("Promotion failed:", error)


if __name__ == "__main__":
    promote_to_owner()