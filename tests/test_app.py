import pytest

import app
from app import SPECIAL_CHARACTERS, create_app


def test_index_page_renders_the_generator():
    response = create_app().test_client().get("/")

    assert response.status_code == 200
    page = response.text
    assert "Générateur de mot de passe personnalisé" in page
    assert 'id="password-form"' in page
    assert 'id="special-grid"' in page
    assert 'id="exclude-similar"' in page
    assert 'id="specials-block"' in page
    assert 'id="password-length"' in page
    assert 'id="password-count"' in page
    assert 'id="password-list"' in page
    assert 'id="copy-all"' in page
    assert 'id="copy-preview"' in page
    assert 'class="button-icon"' in page
    assert "js/password.js" in page
    assert "css/forms.css" in page
    assert "css/result.css" in page
    assert "favicon.svg" in page
    assert 'data-language="fr"' in page
    assert 'data-language="en"' in page
    assert 'data-language="es"' in page
    assert "QR" not in page


def test_every_special_character_has_a_checkbox():
    page = create_app().test_client().get("/").text

    assert SPECIAL_CHARACTERS == "!@#$%*()-_=+[]{};:,.?/"
    for character in SPECIAL_CHARACTERS:
        assert f'name="special" value="{character}"' in page


def test_length_and_count_choices_are_rendered():
    page = create_app().test_client().get("/").text

    assert '<option value="4"' in page
    assert '<option value="64"' in page
    assert '<option value="14" selected>14</option>' in page
    assert '<option value="20"' in page


def test_health_endpoint_returns_ok():
    response = create_app().test_client().get("/health")

    assert response.status_code == 200
    assert response.json == {"status": "ok"}


@pytest.mark.parametrize("language, path, title", [
    ("fr", "/mentions-legales", "Mentions légales et confidentialité"),
    ("en", "/mentions-legales/en", "Legal notice and privacy"),
    ("es", "/mentions-legales/es", "Aviso legal y privacidad"),
])
def test_legal_notice_has_localized_metadata_and_privacy_section(language, path, title):
    response = create_app().test_client().get(path)

    assert response.status_code == 200
    assert f'<html lang="{language}">' in response.text
    assert f'<title>{title} | PixelLabo</title>' in response.text
    assert 'id="confidentialite"' in response.text
    assert "<code>site_theme</code>" in response.text
    assert "<code>site_language</code>" in response.text
    assert "QR" not in response.text


def test_legal_notice_renders_configured_privacy_contact(monkeypatch):
    monkeypatch.setenv("PRIVACY_CONTROLLER_NAME", "Example & Co")
    monkeypatch.setenv("PRIVACY_CONTACT_EMAIL", "privacy@example.org")
    response = create_app().test_client().get("/mentions-legales")

    assert "Example &amp; Co" in response.text
    assert 'href="mailto:privacy@example.org"' in response.text
    assert "restent à compléter" not in response.text


def test_canonical_origin_comes_from_the_environment(monkeypatch):
    monkeypatch.setenv("PUBLIC_SITE_ORIGIN", "https://example.org")
    response = create_app().test_client().get("/mentions-legales/en")

    assert 'rel="canonical" href="https://example.org/mentions-legales/en"' in response.text


def test_security_headers_are_set():
    response = create_app().test_client().get("/")

    assert response.headers["X-Content-Type-Options"] == "nosniff"
    assert response.headers["X-Frame-Options"] == "DENY"
    assert "object-src 'none'" in response.headers["Content-Security-Policy"]


def test_release_revision_is_fixed_at_worker_startup(monkeypatch, tmp_path):
    (tmp_path / "tmp").mkdir()
    revision = tmp_path / "tmp" / "revision"
    revision.write_text("a" * 40, encoding="ascii")
    monkeypatch.setattr(app, "get_runtime_root", lambda: tmp_path)
    old_worker = create_app().test_client()
    revision.write_text("b" * 40, encoding="ascii")
    new_worker = create_app().test_client()

    assert old_worker.get("/health").json == {"status": "ok", "revision": "a" * 40}
    health = new_worker.get("/health")
    assert health.json == {"status": "ok", "revision": "b" * 40}
    assert health.headers["Cache-Control"] == "no-store"
    assert health.headers["X-App-Revision"] == "b" * 40
