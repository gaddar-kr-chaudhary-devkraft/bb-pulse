"""FastAPI application factory."""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.controllers import eval_controller, kb_controller, research_controller
from app.core.config import get_settings
from app.services.evals.eval_service import get_eval_service
from app.services.research_service import get_research_service


@asynccontextmanager
async def lifespan(_: FastAPI):
    get_research_service().recover_interrupted()
    get_eval_service().recover_interrupted()
    yield


def create_app() -> FastAPI:
    s = get_settings()
    app = FastAPI(title="Multi-agent Research API", version="1.0.0", lifespan=lifespan)
    app.add_middleware(
        CORSMiddleware,
        allow_origins=[o.strip() for o in s.cors_origins.split(",") if o.strip()],
        allow_origin_regex=s.cors_origin_regex or None,
        allow_methods=["*"],
        allow_headers=["*"],
    )

    @app.get("/api/health")
    def health():
        return {"ok": True}

    app.include_router(research_controller.router)
    app.include_router(kb_controller.router)
    app.include_router(eval_controller.router)

    # Serve the built frontend (fe/dist) from the same origin when present.
    if s.fe_dist_dir.exists():
        app.mount("/", StaticFiles(directory=s.fe_dist_dir, html=True), name="fe")
    return app


app = create_app()
