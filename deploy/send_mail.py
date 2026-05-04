#!/usr/bin/env python3
"""Envoi d'email avec pièce jointe optionnelle via SMTP SSL."""
import sys
import smtplib
import ssl
import os
from email.mime.multipart import MIMEMultipart
from email.mime.text import MIMEText
from email.mime.base import MIMEBase
from email import encoders


def send_mail(smtp_host, smtp_port, username, password, mail_to, subject, body, attachment=None):
    msg = MIMEMultipart()
    msg['From'] = username
    msg['To'] = mail_to
    msg['Subject'] = subject
    msg.attach(MIMEText(body, 'plain', 'utf-8'))

    if attachment and os.path.isfile(attachment):
        with open(attachment, 'rb') as f:
            part = MIMEBase('application', 'octet-stream')
            part.set_payload(f.read())
        encoders.encode_base64(part)
        part.add_header(
            'Content-Disposition',
            f'attachment; filename="{os.path.basename(attachment)}"'
        )
        msg.attach(part)

    ctx = ssl.create_default_context()
    with smtplib.SMTP_SSL(smtp_host, int(smtp_port), context=ctx) as server:
        server.login(username, password)
        server.sendmail(username, mail_to, msg.as_string())


if __name__ == '__main__':
    if len(sys.argv) < 8:
        print("Usage: send_mail.py HOST PORT USER PASS TO SUBJECT BODY [ATTACHMENT]")
        sys.exit(1)

    _, host, port, user, pwd, to, subj, body = sys.argv[:8]
    attach = sys.argv[8] if len(sys.argv) > 8 else None
    send_mail(host, int(port), user, pwd, to, subj, body, attach)
    print("Email envoyé.")
