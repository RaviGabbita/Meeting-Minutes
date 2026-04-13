import logging
import uuid
from typing import Optional

from fastapi import FastAPI, Header, HTTPException
from fastapi.middleware.cors import CORSMiddleware

from backend.database import init_db, load_users, save_users
from backend.embeddings import validate_api_key
from backend.models import UserUpdate
from backend.routers import meetings, action_items, attachments, search, dashboard
from backend.scheduler import setup_scheduler, shutdown_scheduler

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s  %(levelname)-8s  %(name)s  %(message)s",
)
logger = logging.getLogger(__name__)

app = FastAPI(title="Meeting Minutes API", version="1.0.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ---------------------------------------------------------------------------
# Lifecycle
# ---------------------------------------------------------------------------

@app.on_event("startup")
async def on_startup():
    logger.info("Initialising FAISS database...")
    init_db()
    logger.info("Starting background scheduler...")
    setup_scheduler()
    logger.info("API ready.")


@app.on_event("shutdown")
async def on_shutdown():
    shutdown_scheduler()


# ---------------------------------------------------------------------------
# Key validation
# ---------------------------------------------------------------------------

@app.post("/api/validate-key")
async def validate_key(x_api_key: Optional[str] = Header(default=None)):
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key header is required")
    if validate_api_key(x_api_key):
        masked = "••••" + x_api_key[-4:]
        return {"valid": True, "masked": masked}
    raise HTTPException(status_code=401, detail="Invalid API key")


# ---------------------------------------------------------------------------
# Users (flat-file, no FAISS)
# ---------------------------------------------------------------------------

@app.get("/api/users")
async def list_users(x_api_key: Optional[str] = Header(default=None)):
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key header is required")
    return load_users()


@app.put("/api/users/{user_id}")
async def update_user(
    user_id: str,
    data: UserUpdate,
    x_api_key: Optional[str] = Header(default=None),
):
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key header is required")
    users = load_users()
    for user in users:
        if user.get("id") == user_id:
            if data.name is not None:
                user["name"] = data.name
            if data.email is not None:
                user["email"] = data.email
            if data.notification_prefs is not None:
                user["notification_prefs"] = data.notification_prefs.model_dump()
            save_users(users)
            return user
    raise HTTPException(status_code=404, detail="User not found")


# ---------------------------------------------------------------------------
# Routers
# ---------------------------------------------------------------------------

app.include_router(meetings.router, prefix="/api/meetings", tags=["meetings"])
app.include_router(action_items.router, prefix="/api/action-items", tags=["action-items"])
app.include_router(attachments.router, prefix="/api/action-items", tags=["attachments"])
app.include_router(search.router, prefix="/api/search", tags=["search"])
app.include_router(dashboard.router, prefix="/api/dashboard", tags=["dashboard"])


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("backend.main:app", host="0.0.0.0", port=8000, reload=True)
