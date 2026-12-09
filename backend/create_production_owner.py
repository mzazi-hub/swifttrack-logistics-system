from getpass import getpass
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from werkzeug.security import generate_password_hash
from models import User


def main():
    database_url = getpass("Paste External Database URL: ").strip()

    if database_url.startswith("postpostgresql://"):
        database_url = database_url.replace(
            "postpostgresql://", "postgresql://", 1
        )
    elif database_url.startswith("postgres://"):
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
        existing_owner = session.query(User).filter_by(
            role="owner"
        ).first()

        if existing_owner:
            print("An owner already exists:", existing_owner.email)
            return

        name = input("Owner full name: ").strip()
        email = input("Owner email: ").strip().lower()
        phone = input("Owner phone: ").strip()
        password = getpass("Create owner password: ")

        if not all([name, email, phone, password]):
            print("All fields are required.")
            return

        if len(password) < 8:
            print("Password must contain at least 8 characters.")
            return

        existing_user = session.query(User).filter(
            (User.email == email) | (User.phone == phone)
        ).first()

        if existing_user:
            print("That email or phone is already registered.")
            return

        owner = User(
            full_name=name,
            email=email,
            phone=phone,
            password_hash=generate_password_hash(password),
            role="owner",
            account_status="active"
        )

        session.add(owner)
        session.commit()

        print("SUCCESS: Production Owner account created.")
        print("Email:", owner.email)

    except Exception as error:
        session.rollback()
        print("Operation failed:", error)

    finally:
        session.close()
        engine.dispose()


if __name__ == "__main__":
    main()