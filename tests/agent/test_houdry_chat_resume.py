"""Houdry chat transport resumes the same job after a dropped request."""

import httpx

from agent.houdry_chat_resume import _ResumeTransport, _is_chat_post, _resume_url


class _Req:
    def __init__(self, method, url):
        self.method = method
        self.url = url


def test_resume_helpers_only_match_chat_posts():
    assert _is_chat_post(_Req("POST", "https://192.168.1.10:18080/v1/chat/completions"))
    assert not _is_chat_post(_Req("GET", "https://192.168.1.10:18080/v1/models"))
    request = httpx.Request("POST", "https://192.168.1.10:18080/v1/chat/completions")
    assert _resume_url(request, "job-1", False) == "https://192.168.1.10:18080/v1/chat/completions/job-1"
    assert _resume_url(request, "job-1", True).endswith("/job-1?stream=true")


def test_timeout_retries_the_same_idempotency_key():
    calls = []

    class _Inner:
        def handle_request(self, request):
            calls.append(request.headers.get("idempotency-key"))
            if len(calls) == 1:
                raise httpx.ConnectError("dropped")
            return httpx.Response(200, request=request, json={"ok": True})

    request = httpx.Request(
        "POST",
        "https://192.168.1.10:18080/v1/chat/completions",
        content=b'{"model":"auto","messages":[]}',
    )
    response = _ResumeTransport(_Inner()).handle_request(request)
    assert response.status_code == 200
    assert calls[0] and calls[0] == calls[1]
