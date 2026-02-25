from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import settings
from app.routers import accounts, artifacts, auth, dashboard, transactions
from app.services.vision import check_ollama_health


@asynccontextmanager
async def lifespan(app: FastAPI):  # type: ignore[type-arg]
    # Ensure upload directory exists at startup
    Path(settings.upload_dir).mkdir(parents=True, exist_ok=True)
    yield


app = FastAPI(
    title="Kakei API",
    version="0.1.0",
    description="Personal finance tracker backend",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded images directly (e.g. for receipt preview in frontend)
upload_dir = Path(settings.upload_dir)
upload_dir.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(upload_dir)), name="uploads")

# Register API routers
app.include_router(auth.router, prefix="/api")
app.include_router(artifacts.router, prefix="/api")
app.include_router(accounts.router, prefix="/api")
app.include_router(transactions.router, prefix="/api")
app.include_router(dashboard.router, prefix="/api")


@app.get("/api/health")
def health() -> dict:
    return {"status": "ok"}


@app.get("/api/health/ollama")
async def ollama_health() -> dict:
    return await check_ollama_health()
