#!/usr/bin/env python3
"""
seed.py — Populate FAISS indexes and JSON stores with 3 weeks of sample data.

Usage:
    python seed.py <your-openai-api-key>

This script:
  - Creates 8 meetings across 3 ISO weeks and 3 meeting types
  - Creates 15 action items with mixed statuses (including 2 overdue)
  - Attaches sample text files to 3 action items
  - Creates 3 sample users

Run once before starting the backend for the first time.
Re-running wipes the existing stores and rebuilds from scratch.
"""

import sys
import json
import uuid
import shutil
from datetime import datetime, date, timedelta
from pathlib import Path

# Allow running as "python seed.py" from the project root
sys.path.insert(0, str(Path(__file__).parent))

import backend.database as _db
from backend.database import init_db, save_users, ATTACHMENTS_DIR, DATA_DIR
from backend.embeddings import get_embedding


# ─────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────

def wipe_stores():
    """Remove existing FAISS indexes and JSON stores so we start clean."""
    for fname in [
        "meetings.index", "meetings_store.json",
        "action_items.index", "action_items_store.json",
        "users.json",
    ]:
        p = DATA_DIR / fname
        if p.exists():
            p.unlink()
            print(f"  Removed {p.name}")
    if ATTACHMENTS_DIR.exists():
        shutil.rmtree(ATTACHMENTS_DIR)
        print(f"  Removed {ATTACHMENTS_DIR.name}/")


def week_date(weeks_ago: int, weekday: int = 1) -> str:
    """Return ISO date string for a given weekday (Mon=0) of a past ISO week."""
    today  = date.today()
    monday = today - timedelta(days=today.weekday()) - timedelta(weeks=weeks_ago)
    return (monday + timedelta(days=weekday)).isoformat()


def make_meeting(api_key, title, date_str, meeting_type, tags, attendees, agenda, notes):
    d = date.fromisoformat(date_str)
    cal = d.isocalendar()
    meeting_id = str(uuid.uuid4())
    record = {
        "id": meeting_id,
        "title": title,
        "date": date_str,
        "week_number": int(cal[1]),
        "year": int(cal[0]),
        "meeting_type": meeting_type,
        "tags": tags,
        "attendees": attendees,
        "agenda": agenda,
        "notes": notes,
        "created_at": datetime.utcnow().isoformat(),
        "deleted": False,
    }
    text = f"{title} {meeting_type} {' '.join(tags)} {agenda} {notes}"
    print(f"  [{meeting_type}] Embedding: {title[:55]}…")
    embedding = get_embedding(text, api_key)
    _db.meetings_db.add(record, embedding)
    return meeting_id


def make_action_item(api_key, meeting_id, description, owner, due_date, priority, status):
    item_id = str(uuid.uuid4())
    record = {
        "id": item_id,
        "meeting_id": meeting_id,
        "description": description,
        "owner": owner,
        "due_date": due_date,
        "priority": priority,
        "status": status,
        "updated_at": datetime.utcnow().isoformat(),
        "deleted": False,
        "attachments": [],
    }
    text = f"{description} {owner}"
    print(f"  Action item: {description[:60]}…")
    embedding = get_embedding(text, api_key)
    _db.action_items_db.add(record, embedding)
    return item_id


def attach_text_file(item_id, filename, content):
    item = _db.action_items_db.get_by_uuid(item_id)
    if not item:
        print(f"  [WARN] Action item {item_id[:8]} not found — skipping attachment")
        return

    item_dir = ATTACHMENTS_DIR / item_id
    item_dir.mkdir(parents=True, exist_ok=True)

    stored = f"{uuid.uuid4()}.txt"
    (item_dir / stored).write_text(content, encoding="utf-8")

    att = {
        "filename": stored,
        "original_name": filename,
        "size_bytes": len(content.encode()),
        "mime_type": "text/plain",
        "uploaded_at": datetime.utcnow().isoformat(),
    }
    current = item.get("attachments", [])
    current.append(att)
    _db.action_items_db.update(item_id, {"attachments": current})
    print(f"  Attached {filename} to item {item_id[:8]}")


# ─────────────────────────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────────────────────────

def main():
    if len(sys.argv) < 2:
        print("Usage: python seed.py <openai-api-key>")
        sys.exit(1)

    api_key = sys.argv[1].strip()
    today   = date.today()

    print("\n── Wiping existing stores ──")
    wipe_stores()

    print("\n── Initialising database ──")
    init_db()

    # ── Dates ──────────────────────────────────────────────────
    # Week 1 = 3 weeks ago
    # Week 2 = 2 weeks ago
    # Week 3 = last week

    print("\n── Creating meetings ──")

    # Week 1
    m1 = make_meeting(api_key,
        "Q4 Planning Sprint Kickoff",
        week_date(3, 1),  # Monday
        "Planning",
        ["Q4", "sprint", "planning", "OKR"],
        ["alice@company.com", "bob@company.com", "carol@company.com"],
        "1. Review Q3 outcomes\n2. Set Q4 OKRs\n3. Resource allocation\n4. Risk register",
        "The team reviewed Q3 outcomes showing 23% revenue growth. Alice presented a resource allocation plan; "
        "Bob raised concerns about API migration timeline. Agreed to add 2 backend engineers. OKRs drafted "
        "for review by department heads within one week.",
    )

    m2 = make_meeting(api_key,
        "Backend Architecture Review",
        week_date(3, 2),  # Tuesday
        "Technical",
        ["architecture", "backend", "API", "GraphQL"],
        ["bob@company.com", "dave@company.com", "eve@company.com"],
        "1. Current API state\n2. GraphQL migration proposal\n3. Tech debt triage",
        "Bob walked through the current REST API bottlenecks. Dave proposed a phased migration to GraphQL "
        "for internal services over 6 weeks. Eve flagged 12 critical tech debt items. "
        "Team approved the migration proposal with added load-test gate before each phase.",
    )

    m3 = make_meeting(api_key,
        "Customer Success Weekly Sync",
        week_date(3, 3),  # Wednesday
        "Sync",
        ["customer-success", "NPS", "escalations"],
        ["carol@company.com", "frank@company.com"],
        "1. NPS score review\n2. Support ticket triage\n3. Customer escalations",
        "NPS improved to 67 (from 61 last week). Three escalations resolved. Frank flagged a new enterprise "
        "customer needing custom SLA terms. Carol to coordinate with legal and close the contract within 10 days.",
    )

    # Week 2
    m4 = make_meeting(api_key,
        "Product Roadmap Review — October",
        week_date(2, 1),
        "Planning",
        ["roadmap", "product", "Q4", "mobile"],
        ["alice@company.com", "carol@company.com", "grace@company.com"],
        "1. Roadmap progress check\n2. Feature reprioritisation\n3. Release timeline",
        "Alice walked through the updated roadmap. Three features reprioritised based on customer feedback. "
        "Grace presented the competitive analysis. Mobile app launch date confirmed for December 15.",
    )

    m5 = make_meeting(api_key,
        "Infrastructure Cost Optimisation",
        week_date(2, 2),
        "Technical",
        ["infrastructure", "cost", "AWS", "auto-scaling"],
        ["dave@company.com", "henry@company.com"],
        "1. Current AWS spend analysis\n2. Reserved instance strategy\n3. Auto-scaling improvements",
        "AWS spend analysis identified $12,000/month savings. Dave recommended switching production DBs to "
        "reserved instances. Henry will implement auto-scaling for the web tier. Target: 30% cost reduction by Q4 end.",
    )

    m6 = make_meeting(api_key,
        "October All-Hands Meeting",
        week_date(2, 3),
        "All-Hands",
        ["all-hands", "company", "announcements"],
        ["alice@company.com", "bob@company.com", "carol@company.com",
         "dave@company.com", "eve@company.com", "frank@company.com",
         "grace@company.com", "henry@company.com"],
        "1. Q3 results\n2. Product announcements\n3. Team highlights\n4. Q&A",
        "Alice announced 23% revenue growth and 15% new customer acquisition in Q3. "
        "Launched the new enterprise tier preview. Bob demoed the API dashboard. "
        "Hiring plan: 8 new roles in Q4. Q&A covered product roadmap and culture initiatives.",
    )

    # Week 3
    m7 = make_meeting(api_key,
        "Mobile App Launch Preparation",
        week_date(1, 1),
        "Planning",
        ["mobile", "launch", "app-store", "marketing"],
        ["grace@company.com", "carol@company.com", "dave@company.com"],
        "1. Launch readiness review\n2. Marketing coordination\n3. Support preparation\n4. Contingency plan",
        "Grace confirmed technical readiness. Carol coordinating with marketing on announcement copy. "
        "Dave reviewed App Store requirements — submission ready. Launch confirmed for Dec 15. "
        "Contingency: 1-week slip window before holiday freeze.",
    )

    m8 = make_meeting(api_key,
        "Security Audit Follow-up",
        week_date(1, 2),
        "Technical",
        ["security", "audit", "compliance", "vulnerability"],
        ["eve@company.com", "dave@company.com", "henry@company.com"],
        "1. Audit findings review\n2. Remediation timeline\n3. Compliance checklist",
        "Eve presented 12 findings: 2 critical, 4 high, 6 medium. Critical items: "
        "SQL injection in legacy search endpoint; internal API exposed without auth. "
        "Henry assigned to patch both critical items within 48 hours. "
        "High and medium items tracked in the remediation sprint.",
    )

    # ── Action items ───────────────────────────────────────────
    print("\n── Creating action items ──")

    overdue1 = (today - timedelta(days=5)).isoformat()   # clearly overdue
    overdue2 = (today - timedelta(days=2)).isoformat()   # just overdue

    ai_ids = []

    # M1 — Q4 Planning
    ai_ids.append(make_action_item(api_key, m1,
        "Finalise Q4 OKRs and share with all department heads",
        "alice@company.com", (today + timedelta(days=7)).isoformat(), "high", "in_progress"))

    ai_ids.append(make_action_item(api_key, m1,
        "Hire 2 additional backend engineers for API migration project",
        "alice@company.com", (today + timedelta(days=14)).isoformat(), "high", "open"))

    # M2 — Backend Architecture
    ai_ids.append(make_action_item(api_key, m2,
        "Write GraphQL migration proposal with phased timeline and success metrics",
        "bob@company.com", (today + timedelta(days=3)).isoformat(), "high", "in_progress"))

    ai_ids.append(make_action_item(api_key, m2,
        "Prioritise top 5 tech debt items and add them to Q4 sprint backlog",
        "eve@company.com", overdue1, "medium", "open"))  # ← OVERDUE

    # M3 — CS Sync
    ai_ids.append(make_action_item(api_key, m3,
        "Negotiate custom SLA terms with new enterprise customer and get legal sign-off",
        "carol@company.com", (today + timedelta(days=10)).isoformat(), "high", "in_progress"))

    ai_ids.append(make_action_item(api_key, m3,
        "Implement automated customer health scoring dashboard",
        "frank@company.com", overdue2, "medium", "open"))  # ← OVERDUE

    # M4 — Roadmap
    ai_ids.append(make_action_item(api_key, m4,
        "Update product roadmap deck with final Q4 priorities and send to stakeholders",
        "alice@company.com", (today + timedelta(days=5)).isoformat(), "high", "done"))

    ai_ids.append(make_action_item(api_key, m4,
        "Prepare full competitive analysis slide deck for board meeting",
        "grace@company.com", (today + timedelta(days=2)).isoformat(), "medium", "in_progress"))

    # M5 — Infra
    ai_ids.append(make_action_item(api_key, m5,
        "Switch all production databases to AWS reserved instances",
        "dave@company.com", (today + timedelta(days=7)).isoformat(), "high", "open"))

    ai_ids.append(make_action_item(api_key, m5,
        "Implement and test auto-scaling policies for the web tier in staging",
        "henry@company.com", (today + timedelta(days=5)).isoformat(), "medium", "in_progress"))

    # M6 — All-Hands
    ai_ids.append(make_action_item(api_key, m6,
        "Publish enterprise tier launch announcement blog post",
        "alice@company.com", (today + timedelta(days=3)).isoformat(), "high", "open"))

    # M7 — Mobile
    ai_ids.append(make_action_item(api_key, m7,
        "Submit mobile app binary to Apple App Store and Google Play Store",
        "dave@company.com", (today + timedelta(days=4)).isoformat(), "high", "in_progress"))

    ai_ids.append(make_action_item(api_key, m7,
        "Train customer support team on mobile app features and common issues",
        "carol@company.com", (today + timedelta(days=6)).isoformat(), "medium", "open"))

    # M8 — Security
    ai_ids.append(make_action_item(api_key, m8,
        "Patch SQL injection vulnerability in legacy search endpoint",
        "henry@company.com", (today + timedelta(days=1)).isoformat(), "high", "done"))

    ai_ids.append(make_action_item(api_key, m8,
        "Add authentication middleware to the internal metrics API endpoint",
        "eve@company.com", (today + timedelta(days=1)).isoformat(), "high", "in_progress"))

    # ── Attachments ────────────────────────────────────────────
    print("\n── Creating sample attachments ──")

    attach_text_file(ai_ids[0],
        "Q4_OKR_Draft.txt",
        "Q4 Objectives and Key Results — DRAFT\n\n"
        "Objective 1: Accelerate Revenue Growth\n"
        "  KR1: Achieve $2.5M ARR by Dec 31 (currently $1.8M)\n"
        "  KR2: Onboard 15 new enterprise customers\n"
        "  KR3: Reduce churn below 5%\n\n"
        "Objective 2: Ship Mobile App\n"
        "  KR1: Launch on App Store and Play Store by Dec 15\n"
        "  KR2: Achieve 4.2+ star average rating in first month\n"
        "  KR3: 500 DAU within 30 days of launch\n\n"
        "Objective 3: Improve Engineering Quality\n"
        "  KR1: Zero P0 bugs in production\n"
        "  KR2: 99.9% uptime SLA maintained\n"
        "  KR3: 30% reduction in mean time to recovery\n"
    )

    attach_text_file(ai_ids[2],
        "GraphQL_Migration_Proposal.txt",
        "GraphQL Migration Proposal — Backend Architecture\n\n"
        "Phase 1 (Weeks 1–2): Schema Design\n"
        "  - Define GraphQL schema for Meetings, Users, ActionItems\n"
        "  - Set up Apollo Server alongside existing Express\n"
        "  - Write and test resolvers for read operations\n\n"
        "Phase 2 (Weeks 3–4): Internal Service Migration\n"
        "  - Migrate inter-service HTTP calls to GraphQL\n"
        "  - Update API gateway routing\n"
        "  - Load test with 2x production traffic baseline\n\n"
        "Phase 3 (Weeks 5–6): External API\n"
        "  - Expose GraphQL endpoint to partner integrations\n"
        "  - Publish deprecation timeline for REST v1 endpoints\n"
        "  - Update developer documentation portal\n\n"
        "Success criteria: <200ms p95 latency, zero breaking changes to REST consumers.\n"
    )

    attach_text_file(ai_ids[7],
        "Competitive_Analysis_Notes.txt",
        "Competitive Analysis — Q4 2024\n\n"
        "Competitor A (MeetTrack)\n"
        "  - Launched offline-capable mobile app in September\n"
        "  - Pricing: $299/mo teams, $899/mo enterprise\n"
        "  - Weakness: no API for third-party integrations; limited search\n\n"
        "Competitor B (NoteFlow)\n"
        "  - Strong SMB segment (60% market share under 50 seats)\n"
        "  - Raised Series B $45M in August; hiring aggressively\n"
        "  - Investing in AI transcription and auto-summarisation\n\n"
        "Our Key Differentiators\n"
        "  - Semantic search (FAISS) — unique in the market\n"
        "  - Enterprise security (SOC 2 Type II pending)\n"
        "  - NPS 67 vs industry average 42\n"
        "  - Best-in-class REST + GraphQL API\n"
    )

    # ── Users ──────────────────────────────────────────────────
    print("\n── Creating users ──")
    users = [
        {
            "id": str(uuid.uuid4()),
            "name": "Alice Johnson",
            "email": "alice@company.com",
            "notification_prefs": {"days_before": 3, "channels": {"in_app": True, "email": False}},
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Bob Smith",
            "email": "bob@company.com",
            "notification_prefs": {"days_before": 2, "channels": {"in_app": True, "email": True}},
        },
        {
            "id": str(uuid.uuid4()),
            "name": "Carol Davis",
            "email": "carol@company.com",
            "notification_prefs": {"days_before": 5, "channels": {"in_app": True, "email": False}},
        },
    ]
    save_users(users)
    for u in users:
        print(f"  {u['name']} <{u['email']}>")

    # ── Summary ────────────────────────────────────────────────
    print("\n── Seed complete ──")
    print(f"  Meetings:     {len(_db.meetings_db.get_all())}")
    print(f"  Action items: {len(_db.action_items_db.get_all())}")
    print(f"  Users:        {len(users)}")
    print(f"  FAISS indexes: {DATA_DIR / 'meetings.index'}  /  {DATA_DIR / 'action_items.index'}")
    print(f"  Attachments:   {ATTACHMENTS_DIR}")
    print("\nStart the backend with:  uvicorn backend.main:app --reload")
    print("Start the frontend with: cd frontend && npm run dev\n")


if __name__ == "__main__":
    main()
