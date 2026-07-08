"""
AI Engineer Portfolio — backend
--------------------------------
FastAPI app that:
  - Serves the static frontend (index.html, admin.html, css/js/images)
  - Exposes a JSON API for portfolio projects backed by SQLite
  - Lets an admin add / edit / delete / reorder projects after the site is published,
    protected by a single shared password (set via the ADMIN_PASSWORD env var)

Run locally:
    pip install -r requirements.txt
    uvicorn main:app --reload --port 8000

Then open http://127.0.0.1:8000  (site)  and  http://127.0.0.1:8000/admin.html  (admin panel)
"""

import os
import sqlite3
from contextlib import contextmanager
from pathlib import Path
from typing import Optional

from fastapi import FastAPI, HTTPException, Header, Depends
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse
from pydantic import BaseModel, Field

# ---------------------------------------------------------------------------
# Config
# ---------------------------------------------------------------------------

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR.parent / "static"
DB_PATH = BASE_DIR / "portfolio.db"

# Change this via an environment variable in real deployments:
#   export ADMIN_PASSWORD="something-only-you-know"
ADMIN_PASSWORD = os.environ.get("ADMIN_PASSWORD", "Krsnaportfolio@2761")

app = FastAPI(title="AI Engineer Portfolio API")

# Initialize the database when the module is imported so serverless-style
# deployments have the tables ready immediately.
init_db()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],       # tighten this to your real domain when you deploy
    allow_methods=["*"],
    allow_headers=["*"],
)

# ---------------------------------------------------------------------------
# Database helpers
# ---------------------------------------------------------------------------


@contextmanager
def get_db():
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    try:
        yield conn
        conn.commit()
    finally:
        conn.close()


def init_db():
    with get_db() as conn:
        conn.execute(
            """
            CREATE TABLE IF NOT EXISTS projects (
                id            INTEGER PRIMARY KEY AUTOINCREMENT,
                title         TEXT NOT NULL,
                description   TEXT NOT NULL,
                tech_stack    TEXT NOT NULL DEFAULT '',
                project_link  TEXT DEFAULT '',
                github_link   TEXT DEFAULT '',
                image_url     TEXT DEFAULT '',
                featured      INTEGER NOT NULL DEFAULT 0,
                sort_order    INTEGER NOT NULL DEFAULT 0,
                created_at    TEXT NOT NULL DEFAULT (datetime('now'))
            )
            """
        )
        # Seed with a couple of starter projects the first time the DB is created,
        # so the site never launches empty. Safe to delete from the admin panel.
        count = conn.execute("SELECT COUNT(*) FROM projects").fetchone()[0]
        if count == 0:
            conn.executemany(
                """
                INSERT INTO projects
                    (title, description, tech_stack, project_link, github_link, image_url, featured, sort_order)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?)
                """,
                [
                    (
                        "Natural Language to SQL",
                        "A production-style RAG pipeline over private docs: chunking, hybrid "
                        "search, and an evaluation harness for answer faithfulness.",
                        "Python, FastAPI, LangChain, pgvector",
                        "",
                        "",
                        "",
                        1,
                        1,
                    ),
                    (
                        "Fine-tuned Vision Classifier",
                        "Fine-tuned a vision transformer for defect detection, with an active-"
                        "learning loop to prioritize which images get labeled next.",
                        "PyTorch, timm, ONNX Runtime",
                        "",
                        "",
                        "",
                        0,
                        2,
                    ),
                ],
            )


# ---------------------------------------------------------------------------
# Schemas
# ---------------------------------------------------------------------------


class ProjectIn(BaseModel):
    title: str = Field(..., min_length=1, max_length=120)
    description: str = Field(..., min_length=1, max_length=2000)
    tech_stack: str = Field("", max_length=300)
    project_link: str = Field("", max_length=500)
    github_link: str = Field("", max_length=500)
    image_url: str = Field("", max_length=500)
    featured: bool = False
    sort_order: int = 0


class ProjectOut(ProjectIn):
    id: int
    created_at: str


class AdminLogin(BaseModel):
    password: str


# ---------------------------------------------------------------------------
# Auth
# ---------------------------------------------------------------------------


def require_admin(x_admin_password: Optional[str] = Header(None)):
    if not x_admin_password or x_admin_password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid admin password")
    return True


# ---------------------------------------------------------------------------
# Startup
# ---------------------------------------------------------------------------


@app.on_event("startup")
def on_startup():
    init_db()


# ---------------------------------------------------------------------------
# API routes
# ---------------------------------------------------------------------------


@app.post("/api/admin/login")
def admin_login(payload: AdminLogin):
    """Check the admin password. Returns ok=true if correct — the frontend then
    stores the password locally and sends it as X-Admin-Password on writes."""
    if payload.password != ADMIN_PASSWORD:
        raise HTTPException(status_code=401, detail="Invalid admin password")
    return {"ok": True}


@app.get("/api/projects", response_model=list[ProjectOut])
def list_projects():
    with get_db() as conn:
        rows = conn.execute(
            "SELECT * FROM projects ORDER BY sort_order ASC, created_at DESC"
        ).fetchall()
        return [dict(r) for r in rows]


@app.get("/api/projects/{project_id}", response_model=ProjectOut)
def get_project(project_id: int):
    with get_db() as conn:
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not row:
            raise HTTPException(status_code=404, detail="Project not found")
        return dict(row)


@app.post("/api/projects", response_model=ProjectOut, dependencies=[Depends(require_admin)])
def create_project(payload: ProjectIn):
    with get_db() as conn:
        cur = conn.execute(
            """
            INSERT INTO projects
                (title, description, tech_stack, project_link, github_link, image_url, featured, sort_order)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?)
            """,
            (
                payload.title,
                payload.description,
                payload.tech_stack,
                payload.project_link,
                payload.github_link,
                payload.image_url,
                int(payload.featured),
                payload.sort_order,
            ),
        )
        new_id = cur.lastrowid
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (new_id,)).fetchone()
        return dict(row)


@app.put("/api/projects/{project_id}", response_model=ProjectOut, dependencies=[Depends(require_admin)])
def update_project(project_id: int, payload: ProjectIn):
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Project not found")
        conn.execute(
            """
            UPDATE projects
               SET title = ?, description = ?, tech_stack = ?, project_link = ?,
                   github_link = ?, image_url = ?, featured = ?, sort_order = ?
             WHERE id = ?
            """,
            (
                payload.title,
                payload.description,
                payload.tech_stack,
                payload.project_link,
                payload.github_link,
                payload.image_url,
                int(payload.featured),
                payload.sort_order,
                project_id,
            ),
        )
        row = conn.execute("SELECT * FROM projects WHERE id = ?", (project_id,)).fetchone()
        return dict(row)


@app.delete("/api/projects/{project_id}", dependencies=[Depends(require_admin)])
def delete_project(project_id: int):
    with get_db() as conn:
        existing = conn.execute("SELECT id FROM projects WHERE id = ?", (project_id,)).fetchone()
        if not existing:
            raise HTTPException(status_code=404, detail="Project not found")
        conn.execute("DELETE FROM projects WHERE id = ?", (project_id,))
        return {"ok": True}


# ---------------------------------------------------------------------------
# Static frontend
# ---------------------------------------------------------------------------

# Everything under /static/* (css, js, images) is served as-is.
app.mount("/static", StaticFiles(directory=STATIC_DIR), name="static")


@app.get("/")
def serve_home():
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/admin.html")
def serve_admin():
    return FileResponse(STATIC_DIR / "admin.html")
