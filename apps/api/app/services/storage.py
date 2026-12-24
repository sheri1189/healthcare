import asyncio
import logging
from functools import lru_cache
from typing import Protocol

from supabase import Client

from app.core.config import get_settings
from app.core.supabase import get_admin_client

logger = logging.getLogger("shifora.storage")

SIGNED_URL_SECONDS = 300


class FileStore(Protocol):
    async def put(self, path: str, data: bytes, mime: str) -> None: ...

    async def get(self, path: str) -> bytes: ...

    async def remove(self, path: str) -> None: ...

    async def signed_url(self, path: str, seconds: int = SIGNED_URL_SECONDS) -> str: ...


class SupabaseFileStore:
    def __init__(self, client: Client, bucket: str) -> None:
        self._client = client
        self._bucket = bucket
        self._ready = False

    def _ensure_bucket(self) -> None:
        if self._ready:
            return
        try:
            self._client.storage.get_bucket(self._bucket)
        except Exception:
            self._client.storage.create_bucket(self._bucket, options={"public": False})
        self._ready = True

    def _put(self, path: str, data: bytes, mime: str) -> None:
        self._ensure_bucket()
        self._client.storage.from_(self._bucket).upload(
            path, data, {"content-type": mime, "upsert": "false"}
        )

    def _get(self, path: str) -> bytes:
        return bytes(self._client.storage.from_(self._bucket).download(path))

    def _remove(self, path: str) -> None:
        self._client.storage.from_(self._bucket).remove([path])

    def _signed(self, path: str, seconds: int) -> str:
        response = self._client.storage.from_(self._bucket).create_signed_url(path, seconds)
        return str(response["signedURL"])

    async def put(self, path: str, data: bytes, mime: str) -> None:
        await asyncio.to_thread(self._put, path, data, mime)

    async def get(self, path: str) -> bytes:
        return await asyncio.to_thread(self._get, path)

    async def remove(self, path: str) -> None:
        await asyncio.to_thread(self._remove, path)

    async def signed_url(self, path: str, seconds: int = SIGNED_URL_SECONDS) -> str:
        return await asyncio.to_thread(self._signed, path, seconds)


@lru_cache
def get_file_store() -> FileStore:
    settings = get_settings()
    return SupabaseFileStore(get_admin_client(), settings.supabase_storage_bucket)
