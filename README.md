# AI Engineer Portfolio

A minimal personal portfolio site: home (with photo), about, experience,
projects, and connect sections. Projects are stored in a small database so
you (the admin) can add, edit, or remove projects any time — even after the
site is published — without touching code.

- **Frontend:** plain HTML + Tailwind (via CDN) + a little vanilla JS
- **Backend:** Python FastAPI + SQLite
- **Design:** minimal, paper background, single signal-blue accent, one
  small "typing cursor" flourish in the hero — see `static/css/style.css`
  for the full palette/type tokens.

## Project structure

```
portfolio/
├── backend/
│   ├── main.py            FastAPI app + API + serves the frontend
│   ├── requirements.txt
│   └── portfolio.db       created automatically on first run
└── static/
    ├── index.html         the public site
    ├── admin.html         password-protected admin panel
    ├── css/style.css      design tokens + custom styles
    ├── js/main.js          fetches & renders projects on the home page
    ├── js/admin.js         login + add/edit/delete projects
    └── images/            put your profile.jpg here
```

## Run it locally

```bash
cd backend
pip install -r requirements.txt

# optional: set your own admin password (default is "changeme123")
export ADMIN_PASSWORD="pick-something-only-you-know"

uvicorn main:app --reload --port 8000
```

Then open:
- **Site:** http://127.0.0.1:8000
- **Admin panel:** http://127.0.0.1:8000/admin.html

## Adding projects after the site is live

Go to `/admin.html`, sign in with the admin password, and use the "Add a
new project" form. New projects appear on the public site immediately —
no redeploy needed. You can also edit or delete any project from the same
screen, and set a sort order or mark one as "featured".

## Customize it

- **Photo:** drop a square image into `static/images/profile.jpg`.
- **Name, tagline, about text, experience, contact links:** edit the text
  directly in `static/index.html` — these are static on purpose since they
  rarely change, while projects are the part meant to grow over time.
- **Colors/fonts:** all defined as CSS variables at the top of
  `static/css/style.css`.
- **Admin password:** set the `ADMIN_PASSWORD` environment variable before
  starting the server. Don't leave it as the default in production.

## Deploying

Any host that can run a small Python process works (Render, Railway, a VPS,
etc.). Point it at `uvicorn main:app --host 0.0.0.0 --port $PORT`, set the
`ADMIN_PASSWORD` environment variable in that host's dashboard, and the
SQLite file will persist on disk between requests as long as the host gives
you persistent storage (most small-app hosts do; some serverless platforms
don't — in that case swap SQLite for a hosted Postgres and change the few
`sqlite3` calls in `main.py` accordingly).
