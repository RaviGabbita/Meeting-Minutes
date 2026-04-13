from pydantic import BaseModel, Field
from typing import Optional, List, Dict, Any
from datetime import datetime
import uuid


class AttachmentInfo(BaseModel):
    filename: str
    original_name: str
    size_bytes: int
    mime_type: str
    uploaded_at: str


class NotificationPrefs(BaseModel):
    days_before: int = 3
    channels: Dict[str, bool] = Field(
        default_factory=lambda: {"in_app": True, "email": False}
    )


class UserRecord(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    email: str
    notification_prefs: NotificationPrefs = Field(default_factory=NotificationPrefs)


class UserUpdate(BaseModel):
    name: Optional[str] = None
    email: Optional[str] = None
    notification_prefs: Optional[NotificationPrefs] = None


class ActionItemInline(BaseModel):
    description: str
    owner: str
    due_date: str
    priority: str = "medium"
    status: str = "open"


class MeetingCreate(BaseModel):
    title: str
    date: str
    meeting_type: str
    tags: List[str] = []
    attendees: List[str] = []
    agenda: str = ""
    notes: str = ""
    action_items: List[ActionItemInline] = []


class MeetingUpdate(BaseModel):
    title: Optional[str] = None
    date: Optional[str] = None
    meeting_type: Optional[str] = None
    tags: Optional[List[str]] = None
    attendees: Optional[List[str]] = None
    agenda: Optional[str] = None
    notes: Optional[str] = None


class ActionItemCreate(BaseModel):
    meeting_id: str
    description: str
    owner: str
    due_date: str
    priority: str = "medium"
    status: str = "open"


class ActionItemUpdate(BaseModel):
    description: Optional[str] = None
    owner: Optional[str] = None
    due_date: Optional[str] = None
    priority: Optional[str] = None
    status: Optional[str] = None


class SearchRequest(BaseModel):
    query: str
    filters: Dict[str, Any] = {}
    k: int = 20
