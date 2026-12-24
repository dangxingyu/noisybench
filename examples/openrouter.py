"""Optional, billable, one-request image adapter. No external dependencies or fallbacks."""

from __future__ import annotations

import base64
import json
import os
import urllib.error
import urllib.request

API = "https://openrouter.ai/api/v1/chat/completions"


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):
        return None


def body(model, instructions, prompt, pngs, provider=None):
    parts = [{"type": "text", "text": prompt}]
    for data in pngs:
        url = "data:image/png;base64," + base64.b64encode(data).decode("ascii")
        parts.append({"type": "image_url", "image_url": {"url": url}})
    route = {"allow_fallbacks": False, "data_collection": "deny"}
    if provider:
        route["only"] = [provider]
    return {
        "model": model,
        "messages": [{"role": "system", "content": instructions}, {"role": "user", "content": parts}],
        "provider": route,
        "tool_choice": "none",
        "reasoning": {"effort": "high", "exclude": True},
        "max_tokens": 8192,
        "stream": False,
        "transforms": [],
        "plugins": [],
    }


def predict(instructions, prompt, pngs):
    if os.getenv("NOISYBENCH_BILLABLE") != "yes":
        raise RuntimeError("Set NOISYBENCH_BILLABLE=yes explicitly for billable inference")
    model = os.getenv("NOISYBENCH_MODEL")
    key = os.getenv("OPENROUTER_API_KEY")
    if not model or not key:
        raise RuntimeError("Set NOISYBENCH_MODEL and OPENROUTER_API_KEY in the local environment")
    payload = body(model, instructions, prompt, pngs, os.getenv("NOISYBENCH_PROVIDER"))
    req = urllib.request.Request(
        API,
        method="POST",
        data=json.dumps(payload).encode("utf-8"),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
    )
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=420) as response:
            result = json.load(response)
    except urllib.error.HTTPError as error:
        raise RuntimeError(f"Provider HTTP {error.code}. No retry was made.") from None
    choices = result.get("choices", [])
    if result.get("error") or len(choices) != 1:
        raise RuntimeError("Expected a single successful completion")
    choice = choices[0]
    msg = choice["message"]
    if choice.get("finish_reason") != "stop" or msg.get("tool_calls") or msg.get("function_call"):
        raise RuntimeError("Non-final or tool-based output")
    if not isinstance(msg.get("content"), str):
        raise RuntimeError("Expected a text prediction")
    return msg["content"]
