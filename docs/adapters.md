# Running your own model

`study.py run` loads a **trusted host function**. The arguments contain the common instruction, the question text and an immutable tuple of PNG byte strings in presentation order. The function returns a string or a JSON-compatible answer. This interface does not sandbox arbitrary Python. A blind agent must run separately without filesystem, web, shell, helper models, tools, memory or access to the scorer.

```python
def predict(instructions: str, prompt: str, pngs: tuple[bytes, ...]):
    # Create a fresh conversation and send all images in a single request.
    return "A"
```

Save this function in `my_adapter.py` at the repository root. The trivial version above always picks A. It gives 21.67% question macro, 23.33% input micro, 57 valid answers and zero complete quartets on Skeleton. This is a reproducibility check.

```bash
python study.py run --subset demo --out runs/local --series constant-A --adapter my_adapter:predict --max-calls 1
python study.py score --subset demo runs/local/predictions.jsonl
```

`run.json` identifies the assigned trials. `packets.jsonl` records the input fingerprints. `predictions.jsonl` contains strict submissions and `matched.jsonl` contains the [answer match](protocol.md#answer-match) variant. Both come from the same model reply. Keep these on the host. Output directories must be fresh. If an adapter fails, execution stops without a retry. The packet log records attempted dispatches, including the failed one. A logged adapter call alone does not prove how many requests the adapter made.

## Optional OpenRouter client

The [example client](../examples/openrouter.py) is opt-in and billable. Set `OPENROUTER_API_KEY` securely outside the checkout, `NOISYBENCH_MODEL` to a supported native-image model ID and optionally `NOISYBENCH_PROVIDER` to an exact provider slug. Verify the model accepts 64 images and the requested reasoning configuration. Configure an account spending limit before any live experiment.

```bash
NOISYBENCH_BILLABLE=yes python study.py run --subset demo --arm ordered --rep 1 \
  --adapter examples.openrouter:predict --max-calls 1 --series my-run --out runs/live-b28
python study.py score --subset demo runs/live-b28/predictions.jsonl
```

`--max-calls` must match the assignment exactly. It bounds host adapter invocations, not dollars or provider-internal requests. The example sends one HTTPS POST, disables provider fallback, rejects tool responses and makes no client retry. No service is required for packet preparation, scoring or tests. See the [provider routing reference](https://openrouter.ai/docs/guides/routing/provider-selection) for route controls.

## Comparing conditions

Run each of `ordered`, `shuffle`, `still` and `text` with `--rep 1`, `2` and `3`. A complete model run therefore has 720 Skeleton or 3,420 full-bank invocations. Preserve each output separately. Annotate the model version, transport, image count and resolution, sample fingerprints, inference settings, parser, exclusions and completion rate. Only compare runs on matching inputs. A score drop on shuffled frames alone cannot establish a specific mechanism inside the model.

Use a distinct public `--series` label for each model, provider, transport and settings combination. Here is a **fully offline** example using B28. Use a new parent directory when rerunning.

```bash
for arm in ordered shuffle still text; do
  for rep in 1 2 3; do
    python study.py run --subset demo --arm "$arm" --rep "$rep" \
      --series constant-A --adapter examples.constant:predict --max-calls 1 \
      --out "runs/constant-A/$arm-$rep" || exit 1
  done
done
python report.py --complete runs/constant-A/* > runs/constant-A.json
```

To run Skeleton, fetch it first and set `--subset skeleton --max-calls 60` in the loop. Full uses `--subset full --max-calls 285`. Changing the adapter to a paid model can incur a charge on every invocation.

The report checks the assigned labels, packet hashes and frame counts against the release. It rejects missing submissions, duplicate cells and mismatched bank, series, adapter, mode or subset. An explicit abstention remains a submission with zero credit. Use `--complete` to require all twelve runs. For a partial comparison, omit it and supply completed directories. The ordered minus shuffled gap is computed only for identical repetition sets and uses exact question macro in percentage points. The two grading modes share the same model responses.

The series label and logs are host declarations. They cannot authenticate a model or show what a remote provider did internally. Keep separate provider usage records for a one-pass claim.
