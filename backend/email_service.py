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
        return True

    except Exception as error:
        current_app.logger.error(f"Email sending failed: {error}")
        return False