import os
from flask import Flask, jsonify
from dotenv import load_dotenv

from config import Config
from extensions import db, migrate, jwt, cors, limiter, mail

from models import User, Parcel, DeliveryHistory

from routes.auth import auth_bp
from routes.parcels import parcels_bp
from routes.admin import admin_bp


def create_app():
    load_dotenv()

    app = Flask(__name__)
    app.config.from_object(Config)

    # Initialize extensions
    db.init_app(app)
    migrate.init_app(app, db)
    jwt.init_app(app)
    mail.init_app(app)
    limiter.init_app(app)

    # Register blueprints
    app.register_blueprint(auth_bp)
    app.register_blueprint(parcels_bp)
    app.register_blueprint(admin_bp)

    # Configure allowed frontend origins
    allowed_origins = os.getenv(
        "FRONTEND_URL",
        "http://localhost:5173,http://127.0.0.1:5173"
    ).split(",")

    cors.init_app(
        app,
        resources={
            r"/*": {
                "origins": allowed_origins
            }
        },
        supports_credentials=True
    )

    @app.route("/")
    def home():
        return jsonify({
            "message": "Smart Logistics API is running!",
            "status": "success"
        })

    @app.route("/api/health")
    def health():
        return jsonify({
            "status": "healthy",
            "service": "Smart Logistics Backend"
        })

    return app


app = create_app()


if __name__ == "__main__":
    debug_mode = os.getenv("FLASK_DEBUG", "false").lower() == "true"
    app.run(debug=debug_mode)