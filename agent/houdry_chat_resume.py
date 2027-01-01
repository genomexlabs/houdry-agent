"""Resume a Houdry chat after the original HTTP request drops.

``POST /v1/chat/completions`` still blocks, so a normal OpenAI client keeps
working. The transport adds an idempotency key and, if that request dies or
times out, asks the control plane for the same job instead of starting a
second inference.
"""

from __future__ import annotations

import json
import logging
import uuid
from typing import Optional
from urllib.parse import urlparse

logger = logging.getLogger(__name__)


def wrap_houdry_chat_client(client, base_url: str):
    """Wrap an httpx client so Houdry chat calls can resume. Other URLs pass through."""
    if client is None or not base_url:
        return client
    try:
        from hermes_cli.houdry_tls import is_houdry_lan_https
    except Exception:
        return client
    if not is_houdry_lan_https(base_url):
        return client
    try:
        import httpx
    except Exception:
        return client

    if isinstance(client, httpx.AsyncClient):
        if not isinstance(client._transport, _AsyncResumeTransport):
            client._transport = _AsyncResumeTransport(client._transport)
        mounts = getattr(client, "_mounts", None) or {}
        for key, transport in list(mounts.items()):
            if transport is not None and not isinstance(transport, _AsyncResumeTransport):
                mounts[key] = _AsyncResumeTransport(transport)
        return client

    if not isinstance(client._transport, _ResumeTransport):
        client._transport = _ResumeTransport(client._transport)
    mounts = getattr(client, "_mounts", None) or {}
    for key, transport in list(mounts.items()):
        if transport is not None and not isinstance(transport, _ResumeTransport):
            mounts[key] = _ResumeTransport(transport)
    return client


def _is_chat_post(request) -> bool:
    if request.method.upper() != "POST":
        return False
    path = urlparse(str(request.url)).path.rstrip("/")
    return path.endswith("/chat/completions")


def _resume_url(request, job_id: str, stream: bool) -> str:
    parsed = urlparse(str(request.url))
    base = f"{parsed.scheme}://{parsed.netloc}/v1/chat/completions/{job_id}"
    if stream:
        return base + "?stream=true"
    return base


def _wants_stream(request) -> bool:
    try:
        body = request.content or b""
        if not body:
            return False
        payload = json.loads(body.decode("utf-8"))
        return bool(payload.get("stream"))
    except Exception:
        return False


def _job_id_from(response) -> str:
    return (response.headers.get("x-houdry-job-id") or "").strip()


class _ResumeTransport:
    def __init__(self, inner):
        self._inner = inner

    def handle_request(self, request):
        if not _is_chat_post(request):
            return self._inner.handle_request(request)
        import httpx

        key = request.headers.get("idempotency-key") or request.headers.get("x-houdry-request-id")
        if not key:
            key = uuid.uuid4().hex
        request.headers["Idempotency-Key"] = key
        request.headers["X-Houdry-Request-Id"] = key
        stream = _wants_stream(request)
        last_error: Optional[BaseException] = None
        for _ in range(3):
            try:
                response = self._inner.handle_request(request)
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                last_error = exc
                resumed = self._retry(request, key, stream)
                if resumed is not None:
                    return resumed
                continue
            if response.status_code in (502, 504):
                job_id = _job_id_from(response)
                response.close()
                resumed = self._get_job(request, job_id, stream) if job_id else self._retry(request, key, stream)
                if resumed is not None and resumed.status_code < 500:
                    return resumed
                if resumed is not None:
                    resumed.close()
            return response
        if last_error is not None:
            raise last_error
        return self._inner.handle_request(request)

    def _retry(self, request, key: str, stream: bool):
        retry = _clone_request(request)
        retry.headers["Idempotency-Key"] = key
        try:
            return self._inner.handle_request(retry)
        except Exception:
            logger.debug("Houdry chat retry failed", exc_info=True)
            return None

    def _get_job(self, request, job_id: str, stream: bool):
        import httpx

        headers = {k: v for k, v in request.headers.items() if k.lower() != "content-length"}
        resume = httpx.Request("GET", _resume_url(request, job_id, stream), headers=headers)
        try:
            return self._inner.handle_request(resume)
        except Exception:
            logger.debug("Houdry chat resume failed for %s", job_id, exc_info=True)
            return None

    def close(self):
        close = getattr(self._inner, "close", None)
        if close:
            close()


class _AsyncResumeTransport:
    def __init__(self, inner):
        self._inner = inner

    async def handle_async_request(self, request):
        if not _is_chat_post(request):
            return await self._inner.handle_async_request(request)
        import httpx

        key = request.headers.get("idempotency-key") or request.headers.get("x-houdry-request-id")
        if not key:
            key = uuid.uuid4().hex
        request.headers["Idempotency-Key"] = key
        request.headers["X-Houdry-Request-Id"] = key
        stream = _wants_stream(request)
        last_error: Optional[BaseException] = None
        for _ in range(3):
            try:
                response = await self._inner.handle_async_request(request)
            except (httpx.TimeoutException, httpx.TransportError) as exc:
                last_error = exc
                resumed = await self._retry(request, key)
                if resumed is not None:
                    return resumed
                continue
            if response.status_code in (502, 504):
                job_id = _job_id_from(response)
                await response.aclose()
                resumed = await self._get_job(request, job_id, stream) if job_id else await self._retry(request, key)
                if resumed is not None and resumed.status_code < 500:
                    return resumed
                if resumed is not None:
                    await resumed.aclose()
            return response
        if last_error is not None:
            raise last_error
        return await self._inner.handle_async_request(request)

    async def _retry(self, request, key: str):
        retry = _clone_request(request)
        retry.headers["Idempotency-Key"] = key
        try:
            return await self._inner.handle_async_request(retry)
        except Exception:
            logger.debug("Houdry chat retry failed", exc_info=True)
            return None

    async def _get_job(self, request, job_id: str, stream: bool):
        import httpx

        headers = {k: v for k, v in request.headers.items() if k.lower() != "content-length"}
        resume = httpx.Request("GET", _resume_url(request, job_id, stream), headers=headers)
        try:
            return await self._inner.handle_async_request(resume)
        except Exception:
            logger.debug("Houdry chat resume failed for %s", job_id, exc_info=True)
            return None

    async def aclose(self):
        close = getattr(self._inner, "aclose", None)
        if close:
            await close()


def _clone_request(request):
    import httpx

    return httpx.Request(
        request.method,
        request.url,
        headers=request.headers,
        content=request.content,
    )
