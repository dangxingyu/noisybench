# Astra on Skeleton

[Interactive comparison](https://dangxingyu.github.io/noisybench/?part=skeleton#results) · [Scores](summary.csv) · [Paired answers](items.csv) · [Video read records](reads.jsonl)

The same 60 inputs form 30 groups. Each group contributes one vote. The 40 detailed-scene inputs form ten groups of four, so a correct answer on one variant earns one quarter of the credit of a correct single-input group.

| Set | Groups | Inputs | 64 ordered frames | Native video | Difference in points |
| --- | ---: | ---: | ---: | ---: | ---: |
| Skeleton | 30 | 60 | 39.17 | 46.67 | +7.50 |
| Basic | 10 | 10 | 80.00 | 90.00 | +10.00 |
| Cartoon | 10 | 10 | 20.00 | 20.00 | 0.00 |
| Detailed | 10 | 40 | 17.50 | 30.00 | +12.50 |

Without group weights the counts are 17 and 23 correct. Both paths solved 13 inputs. The video path alone solved 10, and the fixed-frame path alone solved 4. Both missed 33. Native video scored higher on 4 groups, tied on 26 and scored lower on none. Some ties contain different errors.

## What changed

The baseline uses the first primary pass of GPT 6.3 Astra in [the main run](../answers.jsonl). Each Codex request supplies the 64 chronological PNGs selected by the released packet and disables tools.

The separate OpenAI Responses API run used `gpt-6.3-astra` with high reasoning effort, an output limit of 4,096 tokens and one inference request per input. It supplied a silent `input_video_reference` and the question text, removing only the trailing instruction ` No tools.` to permit the read. The exact instructions for each item appear in the read records. The single B28 pilot counts once. No answers were replaced.

- The only allowed tool was the server's `video_read`. The request disabled parallel calls and limited tools to one call in total. Each successful record contains exactly one video read. No optical flow, frame differences, additional views or previous trials were provided.
- All 53 dynamic clips came from the released full-rate noise streams. We exported grayscale H.264 with lossless QP 0, full range and 60 fps. Every decoded luma frame matched the source bytes. The seven point-light clips used the released MP4s directly.
- The requested interval covered each entire clip, 3.0 to 8.7 seconds, at a target rate of 64 divided by the duration. All responses reported video compression 0 and disabled image context compression. There were 37 reads of 64 samples and 23 of 65 samples, totaling 3,863 timestamps.
- A timestamp close to the clip end can add a sample. Rounding each time to the nearest source frame and clipping at the final frame gives an **estimate** of the sampled indices. No sequence exactly matched the fixed 64-frame positions. Server-side pixel buffers are unavailable.

The scores compare two complete input paths. The harness, instructions, sampling grid and output budget can all affect the outcome. This one pass does not isolate the video encoder or measure run-to-run variation. The comparison has no effect on Overall.

## Where the difference came from

The net gain came from Q003 (plate thickness), Q061 (train doors), Q111 (library cart) and Q176 (jump shot). The other 26 groups tied. In particular, the two routes each solved all 7 point-light tasks. For the 23 dynamic-noise groups, the scores were 20.65 and 30.43.

In five detailed groups (Q136, Q161, Q168, Q176 and Q193), the native path chose the same option across all four variants. Options keep their order within a group and each option is correct once. A fixed response therefore earns 25% on these groups. Check these patterns alongside aggregate accuracy when assessing motion sensitivity.

## Recreate a model input

The [offline exporter](../../../examples/motion_video.py) reads the task and its primary video source. It can run without the answer key, read records or API credentials. Try the bundled point-light clip from the root of a fresh checkout.

```sh
python -m examples.motion_video B28 runs/video-b28
```

The new directory contains a neutral `clip.mp4` and `request.json`. The JSON is a Responses request template with `FILE_ID` standing in for a fresh upload ID. The exporter makes no inference requests. Use a new directory for each export.

For dynamic noise, first fetch the Skeleton sources. Install FFmpeg with libx264 and the `extractplanes` filter, or set `FFMPEG` to the path of an existing executable. The exporter verifies the decoded brightness bytes for every frame before exposing the new directory. Different encoders can produce different container hashes for the same pixels.

```sh
python motion.py fetch --split skeleton
python -m examples.motion_video Q061 runs/video-q061
```

For a hosted replication, upload only the clip, then build the request with `examples.motion_video.payload(label, file_id)`. The prompt asks for uncompressed frames. Validate the returned compression and read count before scoring. Model access and hosted video support depend on the account. The original pilot and the other 59 inputs use the exact instructions in [the read records](reads.jsonl).

## Recompute offline

Run from the repository root with the repository dependencies. The scorer rechecks timing, read counts, compression, question hashes, answer validity, and group weights from the saved data. It makes no API calls. The records retain timings and final text and omit account identifiers, remote file handles and hidden reasoning.

```sh
python native_skeleton.py > /tmp/noisybench-video-summary.csv
python native_skeleton.py --items > /tmp/noisybench-video-items.csv
diff -u scores/v50/native/summary.csv /tmp/noisybench-video-summary.csv
diff -u scores/v50/native/items.csv /tmp/noisybench-video-items.csv
```
