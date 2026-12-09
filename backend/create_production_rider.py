from getpass import getpass
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from werkzeug.security import generate_password_hash
from models import User


def main():
    database_url = getpass("Paste External Database URL: ").strip()

    if database_url.startswith("postgres://"):
        database_url = database_url.replace(
            "postgres://", "postgresql://", 1
        )

    if database_url.startswith("postgresql://"):
        database_url = database_url.replace(
            "postgresql://",
            "postgresql+psycopg2://",
            1
        )

    engine = create_engine(database_url, pool_pre_ping=True)
    Session = sessionmaker(bind=engine)
    session = Session()

    try:
        name = input("Test rider full name: ").strip()
        email = input("Test rider email: ").strip().lower()
        phone = input("Test rider phone: ").strip()
        password = getpass("Create test rider password: ")

        if not all([name, email, phone, password]):
            print("All fields are required.")
            return

        if len(name) > 100 or len(email) > 120 or len(phone) > 20:
            print("One of the fields exceeds its maximum length.")
            return

        if len(password) < 8:
            print("Password must contain at least 8 characters.")
            return

        existing = session.query(User).filter(
            (User.email == email) | (User.phone == phone)
        ).first()

        if existing:
            print("That email or phone is already registered.")
            return

        rider = User(
            full_name=name,
            email=email,
            phone=phone,
            password_hash=generate_password_hash(password),
            role="rider",
            account_status="pending"
        )

        session.add(rider)
        session.commit()

        print("SUCCESS: Test rider created.")
        print("Email:", rider.email)
        print("Status: pending")

    except Exception as error:
        session.rollback()
        print("Operation failed:", error)

    finally:
        session.close()
        engine.dispose()


if __name__ == "__main__":
    main()