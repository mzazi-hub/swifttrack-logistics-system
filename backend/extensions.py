from flask_sqlalchemy import SQLAlchemy
from flask_migrate import Migrate
from flask_jwt_extended import JWTManager
from flask_cors import CORS
from flask_limiter import Limiter
from flask import request
from flask_limiter.util import get_remote_address
from flask_mail import Mail


def get_client_ip():
    return (
        request.headers.get("CF-Connecting-IP")
        or get_remote_address()
    )


limiter = Limiter(
    key_func=get_client_ip,
    default_limits=[]
)

db = SQLAlchemy()
migrate = Migrate()
jwt = JWTManager()
cors = CORS()
mail = Mail()