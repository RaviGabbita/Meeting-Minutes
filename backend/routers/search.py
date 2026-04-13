from fastapi import APIRouter, Header, HTTPException, Depends
from typing import Optional

from backend.models import SearchRequest
import backend.database as _db
from backend.embeddings import get_embedding

router = APIRouter()


def require_key(x_api_key: Optional[str] = Header(default=None)) -> str:
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key header is required")
    return x_api_key


def _dist_to_score(dist: float) -> float:
    return round(1.0 / (1.0 + dist), 4)


def _apply_filters(record: dict, filters: dict) -> bool:
    for key, val in filters.items():
        if val is None or val == [] or val == "":
            continue
        if key == "date_range" and isinstance(val, dict):
            rec_date = record.get("date", "")
            if val.get("from") and rec_date < val["from"]:
                return False
            if val.get("to") and rec_date > val["to"]:
                return False
        elif key == "meeting_type" and isinstance(val, list) and val:
            if record.get("meeting_type") not in val:
                return False
        elif key == "attendees" and isinstance(val, list) and val:
            rec_attendees = record.get("attendees", [])
            if not any(a in rec_attendees for a in val):
                return False
        elif key == "tags" and isinstance(val, list) and val:
            rec_tags = record.get("tags", [])
            if not any(t in rec_tags for t in val):
                return False
        elif key == "status" and isinstance(val, list) and val:
            if record.get("status") not in val:
                return False
    return True


@router.post("")
async def semantic_search(data: SearchRequest, api_key: str = Depends(require_key)):
    embedding = get_embedding(data.query, api_key)
    k = min(data.k, 50)

    meeting_hits = _db.meetings_db.search(embedding, k=k)
    ai_hits = _db.action_items_db.search(embedding, k=k)

    meetings_out = []
    for record, dist in meeting_hits:
        if not _apply_filters(record, data.filters):
            continue
        excerpt = (record.get("notes") or record.get("agenda") or record.get("title") or "")[:200]
        meetings_out.append({**record, "excerpt": excerpt, "score": _dist_to_score(dist)})

    action_items_out = []
    for record, dist in ai_hits:
        if not _apply_filters(record, data.filters):
            continue
        action_items_out.append(
            {**record, "excerpt": record.get("description", "")[:200], "score": _dist_to_score(dist)}
        )

    return {
        "meetings": meetings_out,
        "action_items": action_items_out,
        "total": len(meetings_out) + len(action_items_out),
    }
