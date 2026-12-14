from __future__ import annotations

import os
import sys
from pathlib import Path

from bootstrap import ensure_project_interpreter

if __name__ == "__main__":
    ensure_project_interpreter()

from flask import Flask, jsonify, render_template, request

SPECIAL_CHARACTERS = "!@#$%*()-_=+[]{};:,.?/"
SIMILAR_CHARACTERS = "oO01lI"
MIN_PASSWORD_LENGTH = 4
MAX_PASSWORD_LENGTH = 64
DEFAULT_PASSWORD_LENGTH = 14
MAX_PASSWORD_COUNT = 20
LEGAL_LANGUAGES = ("fr", "en", "es")
DEFAULT_PUBLIC_SITE_ORIGIN = "https://www.motdepasse.pixellabo.fr"


def get_runtime_root() -> Path:
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS"))

    return Path(__file__).resolve().parent


def create_app() -> Flask:
    runtime_root = get_runtime_root()
    try:
        revision = (runtime_root / "tmp" / "revision").read_text(encoding="ascii").strip()
    except FileNotFoundError:
        revision = ""
    public_site_origin = os.environ.get(
        "PUBLIC_SITE_ORIGIN", DEFAULT_PUBLIC_SITE_ORIGIN
    ).strip().rstrip("/")
    app = Flask(
        __name__,
        template_folder=str(runtime_root / "templates"),
        static_folder=str(runtime_root / "static"),
    )
    app.config.from_mapping(
        PRIVACY_CONTROLLER_NAME=os.environ.get("PRIVACY_CONTROLLER_NAME", "").strip(),
        PRIVACY_CONTACT_EMAIL=os.environ.get("PRIVACY_CONTACT_EMAIL", "").strip(),
    )

    @app.get("/")
    def index() -> str:
        return render_template(
            "index.html",
            special_characters=list(SPECIAL_CHARACTERS),
            similar_characters=list(SIMILAR_CHARACTERS),
            lengths=range(MIN_PASSWORD_LENGTH, MAX_PASSWORD_LENGTH + 1),
            counts=range(1, MAX_PASSWORD_COUNT + 1),
            default_length=DEFAULT_PASSWORD_LENGTH,
        )

    @app.get("/mentions-legales", defaults={"language": "fr"})
    @app.get("/mentions-legales/<any(en,es):language>")
    def legal_page(language: str) -> str:
        return render_template(
            f"legal/{language}.html",
            legal_language=language,
            legal_languages=LEGAL_LANGUAGES,
            public_site_origin=public_site_origin,
            privacy_controller=app.config["PRIVACY_CONTROLLER_NAME"],
            privacy_email=app.config["PRIVACY_CONTACT_EMAIL"],
        )

    @app.get("/health")
    def health():
        data = {"status": "ok"}
        if revision:
            data["revision"] = revision
        return jsonify(data)

    @app.after_request
    def set_response_headers(response):
        response.headers["Content-Security-Policy"] = (
            "default-src 'self'; img-src 'self'; object-src 'none'; "
            "base-uri 'none'; frame-ancestors 'none'; form-action 'self'"
        )
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        if request.endpoint == "health":
            response.headers["Cache-Control"] = "no-store"
        if revision:
            response.headers["X-App-Revision"] = revision
        return response

    return app


app = create_app()


if __name__ == "__main__":
    app.run(
        host="127.0.0.1",
        port=int(os.environ.get("PORT", "5000")),
        debug=True,
    )
