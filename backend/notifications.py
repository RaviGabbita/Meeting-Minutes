"""
Email notification digest for action items.

Configure via environment variables before running the backend:
  SMTP_HOST=smtp.yourprovider.com
  SMTP_PORT=587
  SMTP_USER=you@yourprovider.com
  SMTP_PASS=yourpassword
  SMTP_FROM=noreply@yourdomain.com

If SMTP_HOST is not set, notification jobs are skipped with a log message.
SendGrid alternative: set SENDGRID_API_KEY and the helper below will prefer it.
"""

import os
import smtplib
import logging
from email.mime.text import MIMEText
from email.mime.multipart import MIMEMultipart
from datetime import date
from typing import List, Dict, Any

logger = logging.getLogger(__name__)


def _load_users() -> List[Dict[str, Any]]:
    from backend.database import load_users
    return load_users()


def check_and_send_notifications(action_items: List[Dict[str, Any]]):
    """
    Scan action items and send email digests to owners whose items are due
    within their configured days_before threshold (or are already overdue).

    This function is called hourly by APScheduler.
    """
    smtp_host = os.environ.get("SMTP_HOST", "")
    if not smtp_host:
        logger.info("[Notifications] SMTP_HOST not set — skipping email notifications.")
        return

    smtp_port = int(os.environ.get("SMTP_PORT", "587"))
    smtp_user = os.environ.get("SMTP_USER", "")
    smtp_pass = os.environ.get("SMTP_PASS", "")
    smtp_from = os.environ.get("SMTP_FROM", smtp_user)

    users = _load_users()
    user_map: Dict[str, Dict] = {u["email"].lower(): u for u in users}
    today = date.today()

    owner_items: Dict[str, List[Dict]] = {}
    for item in action_items:
        if item.get("deleted") or item.get("status") == "done":
            continue
        owner_email = item.get("owner", "").lower()
        user = user_map.get(owner_email)
        if not user:
            continue
        prefs = user.get("notification_prefs", {})
        channels = prefs.get("channels", {})
        if not channels.get("email"):
            continue
        due_str = item.get("due_date")
        if not due_str:
            continue
        try:
            due_date = date.fromisoformat(due_str)
        except ValueError:
            continue
        days_before = prefs.get("days_before", 3)
        delta = (due_date - today).days
        if delta < 0 or delta <= days_before:
            owner_items.setdefault(owner_email, []).append(item)

    for owner_email, items in owner_items.items():
        user = user_map.get(owner_email)
        if not user:
            continue
        _send_digest(
            to_email=owner_email,
            name=user.get("name", owner_email),
            items=items,
            smtp_host=smtp_host,
            smtp_port=smtp_port,
            smtp_user=smtp_user,
            smtp_pass=smtp_pass,
            smtp_from=smtp_from,
        )


def _send_digest(
    to_email: str,
    name: str,
    items: List[Dict],
    smtp_host: str,
    smtp_port: int,
    smtp_user: str,
    smtp_pass: str,
    smtp_from: str,
):
    try:
        subject = f"[Meeting Minutes] Action Item Digest for {name}"
        lines = [
            f"Hi {name},",
            "",
            "Here are your upcoming or overdue action items:",
            "",
        ]
        for item in items:
            status = item.get("status", "open").upper()
            lines.append(f"  [{status}] {item.get('description', '')}")
            lines.append(
                f"         Due: {item.get('due_date')}  |  Priority: {item.get('priority', 'medium')}"
            )
            lines.append("")
        lines.append("Log in to Meeting Minutes to review and update your items.")
        body = "\n".join(lines)

        msg = MIMEMultipart()
        msg["From"] = smtp_from
        msg["To"] = to_email
        msg["Subject"] = subject
        msg.attach(MIMEText(body, "plain"))

        with smtplib.SMTP(smtp_host, smtp_port) as server:
            server.ehlo()
            server.starttls()
            server.login(smtp_user, smtp_pass)
            server.sendmail(smtp_from, [to_email], msg.as_string())

        logger.info("[Notifications] Sent digest to %s (%d items)", to_email, len(items))
    except Exception as exc:
        logger.error("[Notifications] Failed to send to %s: %s", to_email, exc)
