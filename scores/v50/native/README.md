# GPT 6.3 Astra on NoisyBench v50

[Leaderboard](https://dangxingyu.github.io/noisybench/#results) · [Compare answers](https://dangxingyu.github.io/noisybench/?compare=video#results) · [Scores](full.csv) · [Paired inputs](full-items.csv) · [Media alignment](alignment.csv)

Both rows cover all 285 primary inputs. The score is the mean across 255 groups, on a 0–100 scale. Ten groups each have four versions, averaged before aggregation. Numeric tasks can earn partial credit. On the full set, native video scored higher on 39 groups and lower on 36. The remaining 180 tied.

| Set | Groups | Inputs | 64 frames | Native video | Δ points |
| --- | ---: | ---: | ---: | ---: | ---: |
| Overall | 255 | 285 | 38.51 | 39.06 | +0.55 |
| Basic | 92 | 92 | 59.78 | 65.22 | +5.43 |
| Cartoon | 40 | 40 | 30.00 | 17.50 | -12.50 |
| Detailed | 123 | 153 | 25.36 | 26.50 | +1.14 |
| Skeleton | 30 | 60 | 39.17 | 46.67 | +7.50 |
| Outside Skeleton | 225 | 225 | 38.42 | 38.04 | -0.38 |
| Point lights | 44 | 44 | 100.00 | 100.00 | 0.00 |
| Dynamic noise | 211 | 241 | 25.68 | 26.35 | +0.66 |
| Camera paths | 26 | 26 | 30.77 | 38.46 | +7.69 |
| Box tracking | 28 | 28 | 12.81 | 12.32 | -0.49 |

Only the three difficulty tiers partition the rows directly below Overall. Skeleton and its complement partition the same 255 groups, as do point lights and dynamic noise. Camera and tracking are subsets. The leaderboard keeps RGB controls, fixed backgrounds, Open QA and 3D reconstruction separate.

## Inputs and verification

**64 frames.** The baseline is Astra's first primary Codex pass in [the fixed-frame records](../answers.jsonl). Each request contains the question and 64 chronological PNG images. All tools are disabled.

**Native video.** The OpenAI Responses API receives one silent `input_video_reference` and the question. The model is `gpt-6.3-astra` with high reasoning effort and a 4,096-token output limit. Each retained record is a fresh request with one hosted `video_read`, no other calls, no parallel reads and no saved conversation. The request sets `image.context_compression` to `disabled`. All 285 receipts report that setting and numeric video compression `0`. No optical flow, difference images or external recognition inputs enter the request.

- [Skeleton reads](reads.jsonl) supply 60 inputs, including the original B28 pilot. [Additional reads](additional.jsonl) supply the other 225. The same 60 records contribute to the full set and the subset. There is one scored observation per input.
- Each clip covers the original inclusive source window at 60 fps. The 44 point-light clips use the published files. For the other 241 inputs the exporter uses lossless H.264 at QP 0. It preserves the noise channel or, for the 26 camera questions, the composite with four synchronized candidate paths in RGB.
- The [alignment audit](alignment.csv) identifies the uploaded MP4 and the reference packet by SHA-256. All 18,240 local frame comparisons at the fixed indices matched pixel for pixel. This check addresses the input files. The server does not expose its decoded pixel buffers.
- We requested the full duration at 64 divided by the clip length in seconds. 183 requests returned 64 samples and 102 returned 65, for 18,342 timestamps. An end sample can fall just inside a clip. [The scorer](../../../native_records.py) checks the interval, frequency, order and sample grid. The closest source indices are estimates obtained by rounding the returned times at 60 fps.
- Tracking illustrates the timing difference. The fixed packets contain all 224 query frames across 28 tasks. The native timestamps round to 56 of those frames, and the largest estimated distance to a query is 2 source frames. The [paired export](full-items.csv) reports this per tracking task.
- The 60 earlier requests retain their published text, including 16 descriptions of a reference grid and 4 references to 32 images per half. For new requests the [adapter](../../../examples/motion_video.py) refers to time or clip halves in place of fixed sample counts. Both paths use the same question intent, choices and evaluation targets. The native path removes the final instruction that forbids all tools.

**Missing and invalid responses.** On Q019 and Q067 an early return in the recorder left the required read and compression checks incomplete. Both original trials were blank. We excluded those receipts, corrected the recorder, and repeated only these two unverified requests with the same settings. Both verified replacements were also blank and score zero. Across the full run, 12 invalid native answers score zero, including 12 empty replies at the output limit. No verified answers were retried for correctness.

These results compare two end-to-end delivery paths. The harness, wording, sampled positions and output budget can affect the score. A single paired pass cannot isolate the encoder or estimate run-to-run variability.

## Skeleton

[Subset scores](summary.csv) · [60 paired answers](items.csv) · [Interactive comparison](https://dangxingyu.github.io/noisybench/?part=skeleton&compare=video#results)

Without weighting by group, there were 17 fixed-frame and 23 native-video successes out of 60. Both paths solved 13 inputs. Video alone solved 10, and the frame input alone solved 4. Both missed 33. Native video improved on 4 groups and tied on the other 26.

The net gain came from Q003 (plate thickness), Q061 (train doors), Q111 (library cart) and Q176 (jump shot). The other 26 groups tied. In particular, the two routes each solved all 7 point-light tasks. For the 23 dynamic-noise groups, the scores were 20.65 and 30.43.

In five detailed groups (Q136, Q161, Q168, Q176 and Q193), the native path chose the same option across all four variants. Options keep their order within a group and each option is correct once. A fixed response therefore earns 25% on these groups. Check these patterns alongside aggregate accuracy when assessing motion sensitivity.

## Recreate an input

Run these commands at the repository root. The bundled B28 clip works offline. The exporter reads the question and its primary source, writes `clip.mp4` and `request.json` into a new directory, and makes no inference requests. The JSON uses `FILE_ID` as a stand-in for a fresh upload ID.

```sh
python -m examples.motion_video B28 runs/video-b28
```

For a dynamic scene or a camera question, install FFmpeg with `libx264`, `libx264rgb` and `extractplanes`. Optionally point `FFMPEG` at the executable. The exporter compares decoded pixels with the source for every frame. Containers produced by different encoders may have different hashes.

```sh
python motion.py fetch --id Q069 --condition primary
python -m examples.motion_video Q069 runs/video-q069
python motion.py fetch --id CAM-060 --condition primary
python -m examples.motion_video CAM-060 runs/video-cam-060
```

To replicate a hosted trial, upload only the neutral clip and build the request with `examples.motion_video.payload(label, file_id)`. Check actual model access, read evidence and compression before scoring. No authentication details, provider file IDs, or internal reasoning appear in the release.

## Recompute offline

These commands need the repository dependencies. They do not download videos or make model calls. The full run checks media fingerprints in the audit against the two input manifests, validates the read receipts and recomputes credit with the same scorer as the leaderboard.

```sh
python native_skeleton.py --full | diff -u scores/v50/native/full.csv -
python native_skeleton.py --full --items | diff -u scores/v50/native/full-items.csv -
python native_skeleton.py | diff -u scores/v50/native/summary.csv -
python native_skeleton.py --items | diff -u scores/v50/native/items.csv -
python motion_board.py | diff -u scores/v50/results.csv -
```
