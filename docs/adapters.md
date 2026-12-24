# Running your own model

`study.py run` loads a **trusted host function**. The arguments contain the common instruction, the question text and an immutable tuple of PNG byte strings in presentation order. The function returns a string or a JSON-compatible answer. This interface does not sandbox arbitrary Python. A blind agent must run separately without filesystem, web, shell, helper models, tools, memory or access to the scorer.

```python
def predict(instructions: str, prompt: str, pngs: tuple[bytes, ...]):
    # Create a fresh conversation and send all images in a single request.
    return "A"
```

Save this function in `my_adapter.py` at the repository root. The trivial version above always picks A. It gives 21.67% question macro, 23.33% input micro, 57 valid answers and zero complete quartets on Skeleton. This is a reproducibility check.

```bash
python study.py run --subset demo --out runs/local --adapter my_adapter:predict --max-calls 1
python study.py score --subset demo runs/local/predictions.jsonl
```

`run.json` identifies the assigned trials. `packets.jsonl` records the input fingerprints. `predictions.jsonl` contains parsed submissions. Keep these on the host. Output directories must be fresh. If an adapter fails, execution stops without a retry. The packet log records attempted dispatches, including the failed one. A logged adapter call alone does not prove how many requests the adapter made.

## Optional OpenRouter client

The [example client](../examples/openrouter.py) is opt-in and billable. Set `OPENROUTER_API_KEY` securely outside the checkout, `NOISYBENCH_MODEL` to a supported native-image model ID and optionally `NOISYBENCH_PROVIDER` to an exact provider slug. Verify the model accepts 64 images and the requested reasoning configuration. Configure an account spending limit before any live experiment.

```bash
NOISYBENCH_BILLABLE=yes python study.py run --subset demo --arm ordered --rep 1 \
  --adapter examples.openrouter:predict --max-calls 1 --out runs/live-b28
python study.py score --subset demo runs/live-b28/predictions.jsonl
```

`--max-calls` must match the assignment exactly. It bounds host adapter invocations, not dollars or provider-internal requests. The example sends one HTTPS POST, disables provider fallback, rejects tool responses and makes no client retry. No service is required for packet preparation, scoring or tests. See the [provider routing reference](https://openrouter.ai/docs/guides/routing/provider-selection) for route controls.

## Comparing conditions

Run each of `ordered`, `shuffle`, `still` and `text` with `--rep 1`, `2` and `3`. A complete model run therefore has 720 Skeleton or 3,420 full-bank invocations. Preserve each output separately. Annotate the model version, transport, image count and resolution, sample fingerprints, inference settings, parser, exclusions and completion rate. Only compare runs on matching inputs. A score drop on shuffled frames alone cannot establish a specific mechanism inside the model.
