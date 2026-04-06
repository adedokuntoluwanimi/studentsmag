from __future__ import annotations

from pathlib import Path

from fastapi import Depends, FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles

from backend.auth import verify_token
from backend.routes.health import router as health_router
from student.backend.routes import router as student_router

app = FastAPI(title="GAIA Student", version="0.1.0")
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)

frontend_dir = Path(__file__).resolve().parents[1] / "frontend"
app.include_router(health_router)
app.mount("/student/static", StaticFiles(directory=frontend_dir), name="student-static")
app.mount("/static", StaticFiles(directory=frontend_dir), name="static")

_auth = [Depends(verify_token)]
app.include_router(student_router, dependencies=_auth)


@app.on_event("startup")
def startup_checks() -> None:
    from backend.auth import _get_firebase_app
    from backend.services.container import get_ai_service

    _get_firebase_app()
    get_ai_service().run_startup_checks()


@app.get("/", include_in_schema=False)
def root() -> FileResponse:
    return FileResponse(frontend_dir / "index.html")


@app.get("/login", include_in_schema=False)
def login_page() -> FileResponse:
    return FileResponse(frontend_dir / "login.html")


@app.get("/student", include_in_schema=False)
def student_root() -> FileResponse:
    return FileResponse(frontend_dir / "index.html")


@app.get("/student/login", include_in_schema=False)
def student_login() -> FileResponse:
    return FileResponse(frontend_dir / "login.html")
