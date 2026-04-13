# Meeting Minutes

A full-stack application for capturing, organising, searching, and tracking meeting minutes — with semantic FAISS search powered by OpenAI embeddings.

---

## Tech Stack

| Layer     | Technology                                           |
|-----------|------------------------------------------------------|
| Frontend  | React 18, React Router v6, TailwindCSS, Framer Motion, React Query, React Dropzone, Lucide React, Recharts, Axios |
| Backend   | FastAPI, FAISS (faiss-cpu), OpenAI SDK, APScheduler, Pydantic v2, python-multipart, aiofiles |
| Storage   | FAISS indexes (vector search) + JSON flat files (metadata) |
| Auth      | OpenAI API key passed per-request via `X-API-Key` header — never stored server-side |

---

## Local Setup

### Prerequisites

- Python 3.11+
- Node.js 18+
- An OpenAI API key with access to `text-embedding-3-small`

---

### 1. Backend

```bash
# From the project root
pip install -r requirements.txt

# Start the API server
uvicorn backend.main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at `http://localhost:8000`. Interactive docs at `http://localhost:8000/docs`.

---

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

The frontend runs at `http://localhost:3000` and proxies `/api/*` requests to the backend on port 8000.

---

### 3. Seed sample data

Run **after** the backend dependencies are installed and **before** starting the server for the first time (or any time you want to reset to a clean state):

```bash
python seed.py sk-your-openai-key-here
```

This creates:
- **8 meetings** across 3 ISO weeks, spanning 3 meeting types (Planning, Technical, Sync, All-Hands)
- **15 action items** with mixed statuses including 2 overdue items
- **3 sample text attachments** on 3 action items
- **3 users** (alice, bob, carol)
- Writes FAISS index files and JSON stores to `backend/data/`

> Re-running `seed.py` wipes and rebuilds the data stores from scratch.

---

## API Key Entry

1. Open the app in your browser.
2. In the **left sidebar**, enter your OpenAI API key in the password field and click **Connect**.
3. The backend validates the key by calling `text-embedding-3-small` with a test string.
4. On success, the sidebar shows a `••••xxxx` masked pill badge.
5. Every subsequent API call sends the key in the `X-API-Key` header. The backend reads it from the header on each request — it is **never stored on the server** between requests.

> **Security note:** The frontend optionally stores the validated key in `localStorage` for convenience across page reloads. This means the key is readable by any JS on the same origin. Only use this on trusted, personal devices. Use HTTPS in production (see below).

---

## Screens

| Screen | Route | Description |
|--------|-------|-------------|
| **Weekly View** | `/weekly` | Accordion list of ISO weeks → meeting type sub-sections → horizontal scroll of meeting cards. Click a card to open the right drawer with full meeting detail. |
| **Dashboard** | `/dashboard` | Four KPI cards (Open, In Progress, Overdue, Meetings This Week) with count-up animation. Full action items table with status tabs, owner filter, and column sort. Donut chart and 8-week sparkline. |
| **New Meeting** | `/meetings/new` | Full-page form: meeting info, agenda, notes (rich textarea), and a dynamic action items builder with owner autocomplete from the attendees list. |
| **Right Drawer** | (slide-in) | Meeting detail (notes, agenda, attendees, action items list) or action item detail (status toggle, due countdown, priority badge, attachment panel). |
| **Search** | (top bar) | Semantic search across meetings and action items. Results slide down grouped by type with a similarity score pill. Date range, tag, attendee, and status filters available. |

---

## FAISS Index Locations

```
backend/data/meetings.index          # FAISS IndexIDMap for meetings
backend/data/meetings_store.json     # JSON metadata store for meetings
backend/data/action_items.index      # FAISS IndexIDMap for action items
backend/data/action_items_store.json # JSON metadata store for action items
```

Embeddings are generated using `text-embedding-3-small` (1536 dimensions).  
Indexes are persisted to disk after every write. A nightly APScheduler job (02:00 UTC) rebuilds the indexes from non-deleted records only (compaction).

---

## Attachment Storage

```
backend/data/attachments/{action_item_id}/{uuid}.{ext}
```

- One subfolder per action item UUID.
- Uploaded filenames are prefixed with a UUID to prevent collisions.
- Original filenames are stored in the JSON store and sent as `Content-Disposition` on download.
- Maximum file size: **20 MB** per file (enforced both client-side and server-side).

---

## SMTP / Email Notifications

Email digests are sent by an APScheduler job that runs every hour. To enable:

```bash
export SMTP_HOST=smtp.yourprovider.com
export SMTP_PORT=587
export SMTP_USER=you@yourprovider.com
export SMTP_PASS=yourpassword
export SMTP_FROM=noreply@yourdomain.com
```

If `SMTP_HOST` is not set, the notification job logs a message and skips sending.

**SendGrid alternative:** replace the `_send_digest` function in `backend/notifications.py` with a SendGrid API call using the `sendgrid` Python library.

Each user's notification preferences (days-before threshold and email/in-app channel toggles) are stored in `backend/data/users.json` and editable from the sidebar.

---

## Background Jobs (APScheduler)

| Job | Schedule | Description |
|-----|----------|-------------|
| `hourly_notifications` | Every hour (`:00`) | Scans action items for items due within each user's `days_before` threshold and sends email digests. |
| `nightly_compaction` | Daily at 02:00 UTC | Rebuilds both FAISS indexes from non-deleted records, removing soft-deleted vectors. |

---

## Production / HTTPS

> **Deploy over HTTPS in production.** Running over plain HTTP exposes the OpenAI API key in transit.

Recommended approaches:
- Put the backend behind **nginx** or **Caddy** with a TLS certificate (Let's Encrypt via Certbot or Caddy's auto-HTTPS).
- Use a platform like **Railway**, **Render**, **Fly.io**, or **AWS App Runner** that provides HTTPS termination automatically.
- For the frontend, deploy to **Vercel**, **Netlify**, or serve the Vite build (`npm run build`) via the same nginx instance.

Minimum production checklist:
- [ ] HTTPS termination in front of both services
- [ ] `SMTP_HOST` and credentials set as environment variables (not in code)
- [ ] `backend/data/` directory on persistent storage (not ephemeral container FS)
- [ ] Backend port not exposed publicly — only the reverse proxy

---

## Project Structure

```
meeting_minutes/
├── backend/
│   ├── main.py                  # FastAPI app + lifecycle + user endpoints
│   ├── database.py              # FAISSStore class, init_db, JSON helpers
│   ├── embeddings.py            # get_embedding, validate_api_key (OpenAI)
│   ├── models.py                # Pydantic v2 request/response models
│   ├── notifications.py         # Email digest logic (SMTP / SendGrid scaffold)
│   ├── scheduler.py             # APScheduler setup
│   ├── routers/
│   │   ├── meetings.py          # CRUD + inline action item creation
│   │   ├── action_items.py      # CRUD for standalone action items
│   │   ├── attachments.py       # Upload / list / download / delete
│   │   ├── search.py            # FAISS semantic search
│   │   └── dashboard.py        # Aggregated KPIs + sparkline
│   └── data/                    # FAISS indexes, JSON stores, attachments
├── frontend/
│   ├── src/
│   │   ├── App.jsx              # Router shell, sidebar layout, toast system
│   │   ├── components/          # Reusable UI components
│   │   ├── views/               # Page-level components
│   │   ├── hooks/               # useApiKey, useMeetings, useSearch
│   │   └── api/client.js        # Axios instance with X-API-Key injection
│   └── package.json
├── seed.py                      # Seed script — 8 meetings, 15 items, 3 attachments
└── README.md
```
