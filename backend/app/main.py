"""
PathoCell AI - FastAPI Core Application
Explainable Cancer Detection from Whole Slide Images
Persona: Dr. Sanket Kumar Tiwari, Pathologist (SKT)
"""

import os
import sys
from contextlib import asynccontextmanager
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import JSONResponse, FileResponse

# Ensure root in sys.path
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..")))

from backend.app.config import settings
from backend.app.db.database import init_db, SessionLocal
from backend.app.db.seed_data import seed_database_slides
from backend.app.routes import health, auth, slides, audit


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Startup: initialize database tables and seed sample biopsy slides
    init_db()
    db = SessionLocal()
    try:
        seed_database_slides(db)
    finally:
        db.close()
    yield
    # Shutdown logic if any


app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Explainable Multiple Instance Learning (Attention-MIL) Cancer Detection from Whole Slide Images. Decision support only.",
    lifespan=lifespan
)

# CORS configuration allowing local frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def add_clinical_disclaimer_header(request: Request, call_next):
    response = await call_next(request)
    response.headers["X-Medical-Disclaimer"] = (
        "Research prototype. Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use."
    )
    return response


# Register sub-routers
app.include_router(health.router)
app.include_router(auth.router)
app.include_router(slides.router)
app.include_router(audit.router)


FRONTEND_DIST = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", "frontend", "dist"))
SERVE_FRONTEND = os.getenv("SERVE_FRONTEND", "").lower() == "true" and os.path.exists(os.path.join(FRONTEND_DIST, "index.html"))

if SERVE_FRONTEND:
    assets_dir = os.path.join(FRONTEND_DIST, "assets")
    if os.path.isdir(assets_dir):
        app.mount("/assets", StaticFiles(directory=assets_dir), name="frontend-assets")

    @app.api_route("/{full_path:path}", methods=["GET", "HEAD"])
    def serve_react_app(full_path: str):
        if full_path.startswith("api/") or full_path == "health":
            raise HTTPException(status_code=404, detail="Not found")
        candidate = os.path.join(FRONTEND_DIST, full_path) if full_path else ""
        if full_path and os.path.isfile(candidate):
            return FileResponse(candidate)
        return FileResponse(os.path.join(FRONTEND_DIST, "index.html"))
else:
    @app.api_route("/", methods=["GET", "HEAD"])
    def root():
        return {
            "product": "PathoCell AI",
            "version": settings.VERSION,
            "clinician": settings.DEFAULT_DOCTOR_NAME,
            "status": "Operational",
            "docs_url": "/docs",
            "disclaimer": "Research prototype. Decision support only. Final diagnosis is made by a licensed pathologist. Not validated for clinical use."
        }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("backend.app.main:app", host=settings.API_HOST, port=settings.API_PORT, reload=settings.DEBUG)
