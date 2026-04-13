import faiss
import numpy as np
import json
from pathlib import Path
from typing import Dict, Any, List, Optional, Tuple
from datetime import datetime

DATA_DIR = Path(__file__).parent / "data"
ATTACHMENTS_DIR = DATA_DIR / "attachments"
DIM = 1536  # text-embedding-3-small dimension


class FAISSStore:
    """Manages a FAISS IndexIDMap and a companion JSON store.

    JSON store layout: { "0": {record...}, "1": {record...}, ... }
    Each record includes internal keys _faiss_id and _embedding (stripped on output).
    """

    def __init__(self, index_filename: str, store_filename: str, dim: int = DIM):
        self.index_path = DATA_DIR / index_filename
        self.store_path = DATA_DIR / store_filename
        self.dim = dim
        self.index: faiss.IndexIDMap = None  # type: ignore
        self.store: Dict[str, Dict[str, Any]] = {}
        self._next_id: int = 0
        self._load()

    # ------------------------------------------------------------------
    # Init / persistence
    # ------------------------------------------------------------------

    def _load(self):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        if self.index_path.exists():
            self.index = faiss.read_index(str(self.index_path))
        else:
            self.index = faiss.IndexIDMap(faiss.IndexFlatL2(self.dim))

        if self.store_path.exists():
            with open(self.store_path, "r", encoding="utf-8") as f:
                self.store = json.load(f)
            if self.store:
                self._next_id = max(int(k) for k in self.store.keys()) + 1

    def _save(self):
        DATA_DIR.mkdir(parents=True, exist_ok=True)
        faiss.write_index(self.index, str(self.index_path))
        with open(self.store_path, "w", encoding="utf-8") as f:
            json.dump(self.store, f, indent=2, default=str)

    # ------------------------------------------------------------------
    # CRUD
    # ------------------------------------------------------------------

    def add(self, record: Dict[str, Any], embedding: List[float]) -> str:
        """Add a record with its embedding. Returns the record's UUID."""
        int_id = self._next_id
        self._next_id += 1
        vec = np.array([embedding], dtype=np.float32)
        ids = np.array([int_id], dtype=np.int64)
        self.index.add_with_ids(vec, ids)
        record["_faiss_id"] = int_id
        record["_embedding"] = embedding
        self.store[str(int_id)] = record
        self._save()
        return record["id"]

    def get_by_uuid(self, uuid: str) -> Optional[Dict[str, Any]]:
        for v in self.store.values():
            if v.get("id") == uuid and not v.get("deleted"):
                return self._clean(v)
        return None

    def get_all(self, extra_filter: Optional[Dict[str, Any]] = None) -> List[Dict[str, Any]]:
        results = [self._clean(v) for v in self.store.values() if not v.get("deleted")]
        if extra_filter:
            for key, val in extra_filter.items():
                if val is not None:
                    results = [r for r in results if r.get(key) == val]
        return results

    def update(self, uuid: str, updates: Dict[str, Any]) -> Optional[Dict[str, Any]]:
        for k, v in self.store.items():
            if v.get("id") == uuid and not v.get("deleted"):
                self.store[k].update(updates)
                if "updated_at" not in updates:
                    self.store[k]["updated_at"] = datetime.utcnow().isoformat()
                self._save()
                return self._clean(self.store[k])
        return None

    def soft_delete(self, uuid: str) -> bool:
        for k, v in self.store.items():
            if v.get("id") == uuid and not v.get("deleted"):
                self.store[k]["deleted"] = True
                self._save()
                return True
        return False

    # ------------------------------------------------------------------
    # Search
    # ------------------------------------------------------------------

    def search(
        self, query_embedding: List[float], k: int = 20
    ) -> List[Tuple[Dict[str, Any], float]]:
        if self.index.ntotal == 0:
            return []
        vec = np.array([query_embedding], dtype=np.float32)
        k_search = min(k * 3, max(int(self.index.ntotal), 1))
        distances, ids = self.index.search(vec, k_search)
        results: List[Tuple[Dict[str, Any], float]] = []
        for dist, id_ in zip(distances[0], ids[0]):
            if id_ == -1:
                continue
            record = self.store.get(str(id_))
            if record and not record.get("deleted"):
                results.append((self._clean(record), float(dist)))
                if len(results) >= k:
                    break
        return results

    # ------------------------------------------------------------------
    # Compaction (nightly job)
    # ------------------------------------------------------------------

    def compact(self):
        """Rebuild index from non-deleted records only (requires stored embeddings)."""
        active = [
            (k, v)
            for k, v in self.store.items()
            if not v.get("deleted") and "_embedding" in v
        ]
        new_inner = faiss.IndexFlatL2(self.dim)
        new_index = faiss.IndexIDMap(new_inner)
        new_store: Dict[str, Any] = {}
        for k, v in active:
            embedding = v.get("_embedding")
            if embedding:
                vec = np.array([embedding], dtype=np.float32)
                ids = np.array([int(k)], dtype=np.int64)
                new_index.add_with_ids(vec, ids)
            new_store[k] = v
        self.index = new_index
        self.store = new_store
        self._save()

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _clean(record: Dict[str, Any]) -> Dict[str, Any]:
        """Strip internal underscore-prefixed keys before returning to callers."""
        return {k: v for k, v in record.items() if not k.startswith("_")}


# ---------------------------------------------------------------------------
# Module-level singletons (populated by init_db on startup)
# ---------------------------------------------------------------------------

meetings_db: FAISSStore = None  # type: ignore
action_items_db: FAISSStore = None  # type: ignore


def init_db():
    global meetings_db, action_items_db
    meetings_db = FAISSStore("meetings.index", "meetings_store.json")
    action_items_db = FAISSStore("action_items.index", "action_items_store.json")
    ATTACHMENTS_DIR.mkdir(parents=True, exist_ok=True)
    users_path = DATA_DIR / "users.json"
    if not users_path.exists():
        with open(users_path, "w", encoding="utf-8") as f:
            json.dump([], f)


def load_users() -> List[Dict[str, Any]]:
    users_path = DATA_DIR / "users.json"
    if users_path.exists():
        with open(users_path, "r", encoding="utf-8") as f:
            return json.load(f)
    return []


def save_users(users: List[Dict[str, Any]]):
    users_path = DATA_DIR / "users.json"
    with open(users_path, "w", encoding="utf-8") as f:
        json.dump(users, f, indent=2)
