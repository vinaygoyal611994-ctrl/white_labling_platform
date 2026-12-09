import os
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

from app.core.config import settings
from app.core.database import create_tables
from app.api import documents, pages, elements, branding, export

app = FastAPI(
    title="PDF WhiteLabel Platform API",
    version="1.0.0",
    description="Interactive PDF Editor and White-Labeling Platform",
)

# CORS – allow configured origins (comma-separated env var)
origins = [o.strip() for o in settings.CORS_ORIGINS.split(",") if o.strip()]
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_origin_regex=r"https://.*\.up\.railway\.app",
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# API routers
app.include_router(documents.router, prefix="/api/documents", tags=["Documents"])
app.include_router(pages.router, prefix="/api/documents", tags=["Pages"])
app.include_router(elements.router, prefix="/api/documents", tags=["Elements"])
app.include_router(export.router, prefix="/api/documents", tags=["Export"])
app.include_router(branding.router, prefix="/api/branding", tags=["Branding"])


@app.on_event("startup")
async def startup():
    create_tables()
    for d in [settings.uploads_dir, settings.exports_dir,
               settings.thumbnails_dir, settings.logos_dir]:
        d.mkdir(parents=True, exist_ok=True)


@app.get("/api/health")
def health():
    return {"status": "ok", "version": "1.0.0"}


# --- Production static file serving (Next.js output) ---
# After `npm run build` in frontend, run `npx next export` or use `output: 'export'`
# Then FastAPI serves the `frontend/out` directory.
_frontend_out = Path(__file__).parent.parent.parent / "frontend" / "out"
if _frontend_out.exists():
    app.mount("/", StaticFiles(directory=str(_frontend_out), html=True), name="static")
