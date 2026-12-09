import os
import json
import logging
import urllib.request
import urllib.error

from flask import current_app


def send_email(subject, recipients, body):
    api_key = os.getenv("RESEND_API_KEY")

    if not api_key:
        current_app.logger.error("RESEND_API_KEY is missing")
        return False

    if isinstance(recipients, str):
        recipients = [recipients]

    payload = {
        "from": "SwiftTrack <onboarding@resend.dev>",
        "to": recipients,
        "subject": subject,
        "text": body
    }

    request = urllib.request.Request(
        "https://api.resend.com/emails",
        data=json.dumps(payload).encode("utf-8"),
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
            "Accept": "application/json",
            "User-Agent": "SwiftTrack-Logistics/1.0"
        },
        method="POST"
    )

    try:
        with urllib.request.urlopen(request, timeout=20) as response:
            current_app.logger.info(
                "Resend email response: %s",
                response.status
            )
            return 200 <= response.status < 300

    except urllib.error.HTTPError as error:
        current_app.logger.error(
            "Resend API error: %s",
            error.read().decode("utf-8", errors="replace")
        )
        return False

    except Exception:
        current_app.logger.exception("Resend email sending failed")
        return False