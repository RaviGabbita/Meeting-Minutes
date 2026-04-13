from fastapi import APIRouter, Header, HTTPException, Depends
from datetime import date, datetime, timedelta
from typing import Optional

import backend.database as _db

router = APIRouter()


def require_key(x_api_key: Optional[str] = Header(default=None)) -> str:
    if not x_api_key:
        raise HTTPException(status_code=401, detail="X-API-Key header is required")
    return x_api_key


def _parse_week(iso_str: Optional[str]):
    if not iso_str:
        return (0, 0)
    try:
        dt = datetime.fromisoformat(iso_str)
        cal = dt.date().isocalendar()
        return (int(cal[0]), int(cal[1]))
    except (ValueError, AttributeError):
        return (0, 0)


@router.get("")
async def get_dashboard(api_key: str = Depends(require_key)):
    today = date.today()
    all_items = _db.action_items_db.get_all()
    all_meetings = _db.meetings_db.get_all()

    total_open = sum(1 for i in all_items if i.get("status") == "open")
    total_in_progress = sum(1 for i in all_items if i.get("status") == "in_progress")

    overdue = []
    for item in all_items:
        if item.get("status") == "done":
            continue
        due_str = item.get("due_date")
        if not due_str:
            continue
        try:
            if date.fromisoformat(due_str) < today:
                overdue.append(item)
        except ValueError:
            pass

    iso_cal = today.isocalendar()
    current_week = int(iso_cal[1])
    current_year = int(iso_cal[0])
    meetings_this_week = sum(
        1
        for m in all_meetings
        if m.get("week_number") == current_week and m.get("year") == current_year
    )

    status_counts: dict = {}
    for item in all_items:
        s = item.get("status", "open")
        status_counts[s] = status_counts.get(s, 0) + 1

    # Sparkline: 8 weeks ending this week
    sparkline = []
    for weeks_back in range(7, -1, -1):
        ref = today - timedelta(weeks=weeks_back)
        ref_cal = ref.isocalendar()
        wn = int(ref_cal[1])
        wy = int(ref_cal[0])
        opened = sum(
            1
            for i in all_items
            if _parse_week(i.get("updated_at")) == (wy, wn) and i.get("status") == "open"
        )
        closed = sum(
            1
            for i in all_items
            if _parse_week(i.get("updated_at")) == (wy, wn) and i.get("status") == "done"
        )
        sparkline.append({"week": f"W{wn}", "year": wy, "opened": opened, "closed": closed})

    return {
        "kpi": {
            "total_open": total_open,
            "in_progress": total_in_progress,
            "overdue": len(overdue),
            "meetings_this_week": meetings_this_week,
        },
        "status_distribution": status_counts,
        "sparkline": sparkline,
        "action_items": all_items,
        "overdue_items": overdue,
    }
