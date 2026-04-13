import os
import uuid
import logging
from datetime import datetime
from pathlib import Path
from typing import Optional

import aiofiles
from fastapi import APIRouter, Header, HTTPException, Depends, UploadFile, File
from fastapi.responses import FileResponse

import backend.database as _db
from backend.database import ATTACHMENTS_DIR

logger = logging.getLogger(__name__)
router = APIRouter()

MAX_FILE_SIZE = 20 * 1024 * 1024  # 20 MB


def require_key(x_api_key: Optional[str] = Header(default=None)) -> str:
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key header is required")
    return x_api_key


@router.post("/{item_id}/attachments", status_code=201)
async def upload_attachment(
    item_id: str,
    file: UploadFile = File(...),
    api_key: str = Depends(require_key),
):
    item = _db.action_items_db.get_by_uuid(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found")

    content = await file.read()
    if len(content) > MAX_FILE_SIZE:
        raise HTTPException(status_code=413, detail="File exceeds 20 MB limit")

    item_dir = ATTACHMENTS_DIR / item_id
    item_dir.mkdir(parents=True, exist_ok=True)

    original_name = file.filename or "upload"
    ext = Path(original_name).suffix
    stored_filename = f"{uuid.uuid4()}{ext}"
    file_path = item_dir / stored_filename

    async with aiofiles.open(str(file_path), "wb") as f:
        await f.write(content)

    attachment_info = {
        "filename": stored_filename,
        "original_name": original_name,
        "size_bytes": len(content),
        "mime_type": file.content_type or "application/octet-stream",
        "uploaded_at": datetime.utcnow().isoformat(),
    }

    current = item.get("attachments", [])
    current.append(attachment_info)
    _db.action_items_db.update(item_id, {"attachments": current})

    logger.info("Attachment saved: %s -> %s", original_name, stored_filename)
    return attachment_info


@router.get("/{item_id}/attachments")
async def list_attachments(item_id: str, api_key: str = Depends(require_key)):
    item = _db.action_items_db.get_by_uuid(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found")
    return item.get("attachments", [])


@router.get("/{item_id}/attachments/{filename}")
async def download_attachment(
    item_id: str, filename: str, api_key: str = Depends(require_key)
):
    item = _db.action_items_db.get_by_uuid(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found")

    file_path = ATTACHMENTS_DIR / item_id / filename
    if not file_path.exists():
        raise HTTPException(status_code=404, detail="Attachment file not found")

    original_name = filename
    for att in item.get("attachments", []):
        if att.get("filename") == filename:
            original_name = att.get("original_name", filename)
            break

    return FileResponse(
        path=str(file_path),
        filename=original_name,
        media_type="application/octet-stream",
    )


@router.delete("/{item_id}/attachments/{filename}")
async def delete_attachment(
    item_id: str, filename: str, api_key: str = Depends(require_key)
):
    item = _db.action_items_db.get_by_uuid(item_id)
    if not item:
        raise HTTPException(status_code=404, detail="Action item not found")

    file_path = ATTACHMENTS_DIR / item_id / filename
    if file_path.exists():
        os.remove(str(file_path))

    updated = [a for a in item.get("attachments", []) if a.get("filename") != filename]
    _db.action_items_db.update(item_id, {"attachments": updated})
    return {"success": True}
