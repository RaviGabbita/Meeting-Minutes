from fastapi import APIRouter, Header, HTTPException, Depends
from datetime import datetime
from typing import Optional
import uuid

from backend.models import MeetingCreate, MeetingUpdate
import backend.database as _db
from backend.embeddings import get_embedding

router = APIRouter()


def require_key(x_api_key: Optional[str] = Header(default=None)) -> str:
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key header is required")
    return x_api_key


@router.get("")
async def list_meetings(api_key: str = Depends(require_key)):
    return _db.meetings_db.get_all()


@router.post("", status_code=201)
async def create_meeting(data: MeetingCreate, api_key: str = Depends(require_key)):
    from datetime import date

    meeting_date = date.fromisoformat(data.date)
    iso_cal = meeting_date.isocalendar()
    week_number = int(iso_cal[1])
    year = int(iso_cal[0])

    meeting_id = str(uuid.uuid4())
    record = {
        "id": meeting_id,
        "title": data.title,
        "date": data.date,
        "week_number": week_number,
        "year": year,
        "meeting_type": data.meeting_type,
        "tags": data.tags,
        "attendees": data.attendees,
        "agenda": data.agenda,
        "notes": data.notes,
        "created_at": datetime.utcnow().isoformat(),
        "deleted": False,
    }

    text = f"{data.title} {data.meeting_type} {' '.join(data.tags)} {data.agenda} {data.notes}"
    embedding = get_embedding(text, api_key)
    _db.meetings_db.add(record, embedding)

    # Create inline action items
    for ai in data.action_items:
        ai_id = str(uuid.uuid4())
        ai_record = {
            "id": ai_id,
            "meeting_id": meeting_id,
            "description": ai.description,
            "owner": ai.owner,
            "due_date": ai.due_date,
            "priority": ai.priority,
            "status": ai.status,
            "updated_at": datetime.utcnow().isoformat(),
            "deleted": False,
            "attachments": [],
        }
        ai_text = f"{ai.description} {ai.owner}"
        ai_embedding = get_embedding(ai_text, api_key)
        _db.action_items_db.add(ai_record, ai_embedding)

    return _db.meetings_db.get_by_uuid(meeting_id)


@router.get("/{meeting_id}")
async def get_meeting(meeting_id: str, api_key: str = Depends(require_key)):
    meeting = _db.meetings_db.get_by_uuid(meeting_id)
    if not meeting:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return meeting


@router.put("/{meeting_id}")
async def update_meeting(
    meeting_id: str, data: MeetingUpdate, api_key: str = Depends(require_key)
):
    updates = data.model_dump(exclude_none=True)
    if not updates:
        raise HTTPException(status_code=400, detail="No updates provided")
    result = _db.meetings_db.update(meeting_id, updates)
    if not result:
        raise HTTPException(status_code=404, detail="Meeting not found")
    return result


@router.delete("/{meeting_id}")
async def delete_meeting(meeting_id: str, api_key: str = Depends(require_key)):
    if not _db.meetings_db.soft_delete(meeting_id):
        raise HTTPException(status_code=404, detail="Meeting not found")
    return {"success": True}


@router.get("/{meeting_id}/action-items")
async def get_meeting_action_items(meeting_id: str, api_key: str = Depends(require_key)):
    all_items = _db.action_items_db.get_all()
    return [item for item in all_items if item.get("meeting_id") == meeting_id]
