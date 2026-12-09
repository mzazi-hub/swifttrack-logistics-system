import logging
import traceback

from flask import current_app
from flask_mail import Message
from extensions import mail


def send_email(subject, recipients, body):
    try:
        message = Message(
            subject=subject,
            recipients=[recipients],
            body=body
        )

        mail.send(message)
        current_app.logger.info(
            "Email successfully sent to %s", recipients
        )
        return True

    except Exception:
        current_app.logger.exception(
            "Email sending failed for %s", recipients
        )
        return False