import logging
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import Depends, FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import FileResponse

from .config import get_settings
from .db import SessionLocal
from .models import User
from .routers import admin, attempts, auth, content, progress, study_plan, tutor, vocabulary
from .security import get_current_user
from .services import content as content_service
from .services.attempts import sweep_stale

log = logging.getLogger("ai_ielts")
MEDIA_TYPES = {".mp3": "audio/mpeg", ".wav": "audio/wav", ".ogg": "audio/ogg", ".m4a": "audio/mp4"}


@asynccontextmanager
async def lifespan(app: FastAPI):
    s = get_settings()
    async with SessionLocal() as db:
        if s.seed_on_startup:
            result = await content_service.seed(db)
            if result["created"]:
                log.info("seeded %s content items", result["created"])
        swept = await sweep_stale(db)
        if swept:
            log.info("marked %s stale evaluations as failed", swept)
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(
        title="AI IELTS API",
        version="1.0.0",
        lifespan=lifespan,
        docs_url="/api/docs",
        redoc_url=None,
        openapi_url="/api/openapi.json",
    )
    app.add_middleware(
        CORSMiddleware, allow_origins=s.cors_origins, allow_credentials=True, allow_methods=["*"], allow_headers=["*"]
    )
    for module in (auth, content, attempts, progress, vocabulary, study_plan, tutor, admin):
        app.include_router(module.router)

    @app.get("/api/health", tags=["meta"])
    async def health():
        return {"status": "ok"}

    @app.get("/api/media/{name}", tags=["meta"])
    async def media(name: str, _: User = Depends(get_current_user)):
        path = Path(get_settings().media_dir).resolve() / name
        if "/" in name or "\\" in name or name.startswith(".") or not path.is_file() or path.suffix.lower() not in MEDIA_TYPES:
            raise HTTPException(404, "Файл не найден")
        return FileResponse(path, media_type=MEDIA_TYPES[path.suffix.lower()])

    return app


app = create_app()
