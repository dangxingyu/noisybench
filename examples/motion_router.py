"""A single opt-in OpenRouter request per v50 trial, with an explicit route and output ceiling."""

import json
import math
import os
from pathlib import Path
import urllib.error
import urllib.request

from .openrouter import API, NoRedirect, body

ROUTES = json.loads((Path(__file__).resolve().parents[1] / "protocol/v50/routes.json").read_text())


def request(model, instructions, prompt, pngs):
    route = ROUTES[model]
    payload = body(model, instructions, prompt, pngs, route["only"])
    costs = {k: route[k] for k in ("prompt", "completion")}
    payload["provider"]["max_price"] = dict(costs, request=0, image=0)
    payload.update(max_tokens=32768, usage={"include": True})
    return payload


def parse(reply, model):
    """Transport/protocol failures raise. A delivered empty answer is an invalid submission."""
    if (
        reply.get("model") != model
        or str(reply.get("provider")).strip().casefold() != ROUTES[model]["name"].casefold()
    ):
        raise ValueError("Different model or provider reported")
    choices = reply.get("choices") or []
    if reply.get("error") or len(choices) != 1 or reply.get("tool_calls"):
        raise ValueError("Expected one completion")
    usage = reply.get("usage") or {}
    cost = usage.get("cost")
    if any((usage.get("server_tool_use") or {}).values()):
        raise ValueError("Unexpected tool use")
    if (
        not usage.get("prompt_tokens")
        or type(cost) not in (float, int)
        or not math.isfinite(cost)
        or cost < 0
    ):
        raise ValueError("Missing accounting")
    message = choices[0].get("message") or {}
    if message.get("role") != "assistant" or any(
        message.get(k) for k in ("tool_calls", "function_call", "audio", "images", "annotations")
    ):
        raise ValueError("Unexpected response type")
    answer = message.get("content")
    finish = choices[0].get("finish_reason")
    if finish not in ("stop", "end_turn", "length") or answer is not None and type(answer) is not str:
        raise ValueError("Unexpected final answer")
    return dict(answer=answer or "", truncated=finish == "length")


def predict(instructions, prompt, pngs):
    if os.getenv("NOISYBENCH_BILLABLE") != "yes":
        raise RuntimeError("Opt in with NOISYBENCH_BILLABLE=yes only after setting a spending limit")
    key, model = os.getenv("OPENROUTER_API_KEY"), os.getenv("NOISYBENCH_MODEL")
    if not key or model not in ROUTES:
        raise ValueError("Check OPENROUTER_API_KEY and NOISYBENCH_MODEL against protocol/v50/routes.json")
    payload = request(model, instructions, prompt, pngs)
    req = urllib.request.Request(
        API,
        method="POST",
        data=json.dumps(payload, separators=(",", ":")).encode(),
        headers={"Content-Type": "application/json", "Authorization": f"Bearer {key}"},
    )
    try:
        with urllib.request.build_opener(NoRedirect).open(req, timeout=720) as response:
            reply = json.load(response)
    except urllib.error.HTTPError as exc:
        raise RuntimeError(f"Provider HTTP {exc.code}. No automatic retry.") from None
    return parse(reply, model)
