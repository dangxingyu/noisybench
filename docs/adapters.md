# Running your own model

> Archived protocol. For the current inputs, results and examples, use the [v50 guide](../docs/motion.md).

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

## Optional CLI clients

The [fixed-frame example](../examples/onepass/cli.py) expects Codex CLI `0.179.0` with `CODEX_ACCESS_TOKEN`, or Claude Code `2.1.356` with `CLAUDE_CODE_OAUTH_TOKEN`. Supply only the appropriate credential through a protected process environment. Keep payment limits on the account. An invocation can cost credits even if its result is rejected. Use a trusted CLI installation and a private host with working loopback networking. No subscription or token is required for the ordinary offline commands.

Set `NOISYBENCH_CLIENT` to `codex` or `claude` and `NOISYBENCH_MODEL` to the exact model ID in your account. The following command opts into a live one-trial run.

```bash
NOISYBENCH_RUN_CLI=yes python study.py run --subset demo --arm ordered --rep 1 \
  --adapter examples.onepass.cli:predict --max-calls 1 --series cli-demo --out runs/cli-demo
```

Each trial starts a new process with an empty home, no previous conversation and the high effort setting. Codex gets numbered images in a temporary working directory. Claude Code gets the same PNGs over stdin. The adapters restrict tools and reject unexpected actions. A private loopback receiver checks the client's request telemetry, including retries. These checks cover observed client events. They do not prove provider internals, guarantee zero billable retries, or isolate arbitrary third-party code. Use an OS sandbox for untrusted clients.

Claude Code must report an allowed status and explicitly report no extra usage on every rate event. The name of the limit window alone does not determine this status. These events arrive after submission. Use provider-side controls for a hard spending limit.

For a resumable experiment, the [batch example](../examples/onepass/batch.py) checks two 64-image controls before the first scored trial. With the opt-in and credential set, run the following from the repository root.

```bash
NOISYBENCH_RUN_CLI=yes python -m examples.onepass.batch --client "$NOISYBENCH_CLIENT" \
  --model "$NOISYBENCH_MODEL" --subset demo --max-calls 2 --out runs/calibration
```

This first command runs just the two unscored controls. Reusing the same directory resumes the assignment. The cap is on **new** invocations per launch. The demo has 14 invocations including controls. Skeleton has 722 and the full bank has 3,422. Pending or excluded requests stop the run for inspection. Create `STOP` in the output directory to stop scheduling new work. Keep the directory private. It contains the final replies, input fingerprints and normalized request receipts. Never mount it inside a model's workspace.

### Scoring CLI batches offline

Run `python -m examples.onepass.score runs/calibration` after all twelve conditions and repetitions are complete. The scorer checks both controls, observation fingerprints, session uniqueness and final-answer hashes. It uses the same `strict` and `matched` grading functions as `study.py`. It reads only local files and uses no provider credentials. With `--partial` it includes only complete condition/repetition groups. A partial report is marked `complete_design: false` and should be kept separate from final results.

For a balanced comparison use `python -m examples.onepass.score runs/calibration --rounds 2`. This requires all inputs and all four conditions in rounds 1 and 2, and ignores any part of round 3. An unfinished condition in either selected round fails the check. `--rounds` also works with `--credits` and `--account-exclusions`. A two-round table covers the question bank but remains a subset of the three planned runs.

### Compare individual trials

Add `--credits runs/credits.csv` to either scoring command. The CSV is created only after the input checks pass. Choose a new path for each run.

```bash
python report.py --complete --credits runs/b28.csv runs/constant-A/*
python -m examples.onepass.score runs/calibration --credits runs/cli.csv
```

Each row identifies an input, condition, repetition, scoring rule and metric. Only bounded metrics appear. Invalid responses and abstentions earn zero. The file contains no model text, session IDs, paths or credentials.

To reproduce the main accuracy, select one rule, filter to `metric=exact`, then average credits by condition, repetition and `question`. This gives each four-take question the same weight as any other question. Average those question scores within each condition. Pair `ordered` and `shuffle` on the same repetitions. For structured outputs, group by both `format` and `metric`. For example, the camera and object pose tasks share a metric name but measure different estimates.

### Accounting for rejected trials

The default CLI scorer stops at the first excluded trial. If some settled requests fail the one-pass checks, use `--account-exclusions` to report the fixed-denominator result separately. Only answer-free exclusion records with the expected packet, label, model and image count qualify. Each such record contributes zero, remains in the assigned denominator and is marked `excluded` in the CSV. The report counts verified trials and excluded trials separately. No rejected answer is recovered or replaced.

With exclusions, `complete_design` stays false even if `all_assigned` is true. A missing, unfinished or malformed receipt still fails validation. Neither flag can waive a calibration failure.
