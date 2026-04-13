from fastapi import APIRouter, Header, HTTPException, Depends
from datetime import datetime
from typing import Optional
import uuid

from backend.models import ActionItemCreate, ActionItemUpdate
import backend.database as _db
from backend.embeddings import get_embedding

router = APIRouter()


def require_key(x_api_key: Optional[str] = Header(default=None)) -> str:
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key header is required")
    return x_api_key


@router.post("", status_code=201)
async def create_action_item(data: ActionItemCreate, api_key: str = Depends(require_key)):
    item_id = str(uuid.uuid4())
    record = {
        "id": item_id,
        "meeting_id": data.meeting_id,
        "description": data.description,
        "owner": data.owner,
        "due_date": data.due_date,
        "priority": data.priority,
        "status": data.status,
        "updated_at": datetime.utcnow().isoformat(),
        "deleted": False,
        "attachments": [],
    }
    text = f"{data.description} {data.owner}"
    embedding = get_embedding(text, api_key)
    _db.action_items_db.add(record, embedding)
    return _db.action_items_db.get_by_uuid(item_id)


@router.put("/{item_id}")
async def update_action_item(
    item_id: str, data: ActionItemUpdate, api_key: str = Depends(require_key)
):
    updates = data.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No updates provided")
    result = _db.action_items_db.update(item_id, updates)
    if not result:
        raise HTTPException(status_code=404, detail="Action item not found")
    return result


@router.delete("/{item_id}")
async def delete_action_item(item_id: str, api_key: str = Depends(require_key)):
    if not _db.action_items_db.soft_delete(item_id):
        raise HTTPException(status_code=404, detail="Action item not found")
    return {"success": True}
