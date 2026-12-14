# Password Generator

A small Flask web app that creates custom passwords in the browser.

The page sets the character types, the length and the number of passwords. Generation runs in the browser with the Web Crypto API, so no password, setting or option is sent to the server. Flask serves the pages only. There is no application database.

## Features

- digits, lowercase letters, uppercase letters and special characters
- individual checkbox for each special character
- "exclude similar characters" option for `o O 0 1 l I`
- length from 4 to 64 characters and 1 to 20 passwords
- at least one character from each selected type in every password
- list of results with one copy button per password and a "copy all" button
- light and dark theme
- French, English and Spanish interface
- legal notice and privacy page
- ready for local development, Docker and o2switch hosting

## Tech Stack

- Python 3
- Flask for the web app
- Plain CSS and JavaScript for the page
- Waitress for standalone serving and Docker
- Phusion Passenger on o2switch

## Project Structure

```text
.
|-- app.py
|-- bootstrap.py
|-- Dockerfile
|-- LICENSE
|-- README.md
|-- serve.py
|-- requirements.txt
|-- requirements-dev.txt
|-- templates/
|   |-- index.html
|   |-- legal.html
|   |-- legal/
|   |   |-- fr.html
|   |   |-- en.html
|   |   `-- es.html
|   |-- site_header.html
|   `-- styles.html
|-- static/
|   |-- favicon.svg
|   |-- css/
|   |   |-- base.css
|   |   |-- forms.css
|   |   |-- language-switcher.css
|   |   |-- layout.css
|   |   `-- result.css
|   `-- js/
|       |-- i18n.js
|       |-- language.js
|       |-- password.js
|       `-- theme.js
`-- tests/
    `-- test_app.py
```

## Local Installation

### Windows PowerShell

```powershell
python -m venv .venv
.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
pip install -r requirements-dev.txt
```

### macOS or Linux

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install --upgrade pip
pip install -r requirements-dev.txt
```

## Local Run

For a production-like local run:

```powershell
python serve.py
```

For the Flask development server:

```powershell
python app.py
```

Then open `http://127.0.0.1:10000` (or `http://127.0.0.1:5000` with `app.py`).

If a local `.venv` exists, `app.py` and `serve.py` reuse it even when they are started from another Python interpreter.

## Docker

```powershell
docker build -t password-generator .
docker run --rm -p 10000:10000 -e PORT=10000 password-generator
```

## Deploy on o2switch

o2switch serves the app through Phusion Passenger. The Flask WSGI callable is `app` in `app.py`.

1. Put the project sources in the application's directory.
2. In cPanel, open **Setup Python App**. Set **Application Root** to the project directory, select the domain, set **Application Startup File** to `app.py` and **Application Entry Point** to `app`.
3. Activate the virtual environment with the command shown in cPanel, then run `python -m pip install -r requirements.txt`.
4. Restart the application and check that `/health` returns `ok`.

Set these environment variables in the hosting panel when needed:

- `PUBLIC_SITE_ORIGIN`: public address used for the canonical links. Default is `https://www.motdepasse.pixellabo.fr`.
- `PRIVACY_CONTROLLER_NAME` and `PRIVACY_CONTACT_EMAIL`: publisher identity and contact on the legal page.

## Usage

1. Select the character types.
2. Clear the special characters you do not want.
3. Choose the number of characters and the number of passwords.
4. Select **Create your passwords**.
5. Copy one password, or copy the whole list.

The list stays in the page. It disappears when the page reloads and is never saved by the server.

## Browser Preferences

- `site_theme` cookie: saves the light or dark theme for one year.
- `site_language` local storage key: saves the chosen language until the site data is cleared.

## Tests

```powershell
pytest
```

## License

Copyright (c) 2026 Gob-coder-dev. All rights reserved.

This project is proprietary. The source code is available for viewing only.
Use, modification, distribution, sublicensing, sale, or commercial exploitation
is not permitted without prior written permission.
