from openai import OpenAI
from typing import List


def get_embedding(text: str, api_key: str) -> List[float]:
    """Generate a text embedding using OpenAI text-embedding-3-small (dim=1536)."""
    client = OpenAI(api_key=api_key)
    response = client.embeddings.create(
        model="text-embedding-3-small",
        input=text.replace("\n", " "),
    )
    return response.data[0].embedding


def validate_api_key(api_key: str) -> bool:
    """Test key validity with a minimal embedding call."""
    try:
        get_embedding("test", api_key)
        return True
    except Exception:
        return False
