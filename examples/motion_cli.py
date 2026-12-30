"""Opt-in v50 CLI transport. Never infer a credential source from what is installed."""

import os

from .onepass.cli import measure


def predict(instructions, prompt, pngs):
    client, model = os.getenv("NOISYBENCH_CLIENT"), os.getenv("NOISYBENCH_MODEL")
    if not client or not model:
        raise ValueError("Set NOISYBENCH_CLIENT and NOISYBENCH_MODEL")
    login = os.getenv("NOISYBENCH_LOGIN", "token")
    if login not in ("chatgpt", "token") or login == "chatgpt" and client != "codex":
        raise ValueError("Use token, or explicitly select chatgpt for Codex")
    result = measure(
        client,
        model,
        instructions,
        prompt,
        pngs,
        local_login=login == "chatgpt",
        allow_warning=client == "claude",
    )
    return result["answer"]
