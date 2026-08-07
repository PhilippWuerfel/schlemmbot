# Plan: Voice input and self-hosted transcription

**Status:** Proposed - benchmark and owner decision required before implementation

**Date:** 2026-08-07

**Goal:** let users dictate an inventory item or a recipe-generation request while keeping
the existing text inputs, validation, authentication, ownership checks, and persistence paths
unchanged.

## Context

Schlemmbot currently accepts free text in two relevant places:

- Inventory: `SmartIngredientInput` parses input such as `500 g tomatoes`, resolves the
  ingredient, and submits through the existing owner-scoped inventory command.
- Cook: the optional prompt is validated and sent to the authenticated streaming recipe
  generation endpoint.

Voice input should be an alternative way to fill these text fields, not a separate domain
flow:

```txt
Microphone
  -> speech-to-text
  -> editable transcript
  -> existing parser/schema/server boundary
  -> existing inventory or recipe flow
```

The transcript never writes inventory or starts recipe generation automatically. The user
reviews it and explicitly submits the existing form or action.

## Scope

### In scope

- Push-to-talk input for one inventory item.
- Push-to-talk input for the Cook free-text prompt.
- English and German transcription, using the active locale as a language hint.
- Text input as a permanent fallback.
- A deterministic no-network transcription mock for agent mode.
- A production feasibility benchmark on the existing VPS.

### Out of scope

- A continuous listening assistant or wake word.
- Automatically executing commands based on speech.
- Parsing several inventory items from one utterance.
- Persisting recordings or transcripts.
- Voice cloning, speaker identification, or speaker diarization.
- Spoken cooking instructions/text-to-speech. Browser `speechSynthesis`, Piper, and Kokoro
  can be evaluated separately after speech input proves useful.

## Options considered

| Option | Processing location | Direct usage fee | Strength | Main risk |
|---|---|---:|---|---|
| Browser Web Speech API | Device or browser-vendor service | Usually none to us | Smallest implementation | Uneven support and unclear vendor processing |
| Browser-local open-source model | User device | None | Best privacy; can work offline | Model download, mobile latency, battery use |
| Self-hosted open-source model | Our infrastructure | Infrastructure only | Controlled processing and consistent API | We operate capacity and updates |
| Commercial speech API | Third-party infrastructure | Per usage | Easiest scaling and usually strong accuracy | Cost, privacy, and vendor dependency |

### Browser Web Speech API

This is suitable as an experiment or progressive enhancement, but not as the only path.
Recognition behavior differs by browser. Default recognition may send audio to a browser
vendor, while newer on-device language-pack support is not yet dependable across the target
browser set.

Reference: [MDN Web Speech API](https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API/Using_the_Web_Speech_API).

### Browser-local open source

Possible runtimes include Transformers.js/WebGPU, `whisper.cpp` WebAssembly, `sherpa-onnx`,
and Vosk. Audio remains on the device, but the browser must download and run the model.
Whisper model sizes range from about 75 MiB for `tiny` to hundreds of MiB for stronger
models. The smallest multilingual models may not be accurate enough for German ingredient
names, quantities, fractions, and kitchen noise.

This option remains valuable, but it needs real-device measurements on an average Android
phone and an iPhone before becoming the default.

References:

- [`whisper.cpp`](https://github.com/ggml-org/whisper.cpp)
- [Transformers.js WebGPU](https://huggingface.co/docs/transformers.js/en/guides/webgpu)
- [`sherpa-onnx`](https://github.com/k2-fsa/sherpa-onnx)
- [Vosk](https://github.com/alphacep/vosk-api)

### Self-hosted open source

The leading MVP candidate is [Speaches](https://github.com/speaches-ai/speaches), an
OpenAI-compatible Docker service backed by
[`faster-whisper`](https://github.com/SYSTRAN/faster-whisper). It supports CPU and GPU
inference and keeps the transcription API replaceable.

`whisper.cpp` is the lighter alternative and also exposes an HTTP server. It is attractive
if Speaches consumes too much memory or introduces more operational surface than needed.

Open-source software removes the per-minute license fee, not the infrastructure cost. We
still pay for CPU/RAM, deployment, monitoring, model storage, and capacity during peaks.

## Proposed MVP direction

Benchmark self-hosted Speaches with multilingual Whisper `small`, `int8`, and one persistent
worker on the current production VPS. Adopt it only if the benchmark meets the acceptance
criteria below. Do not add a GPU for the MVP.

This is a recommendation, not yet a locked architecture decision. Adding a transcription
runtime changes production and agent profile behavior and therefore requires owner approval
and an ADR before implementation.

## Existing VPS feasibility

Current production machine:

| Resource | Capacity |
|---|---:|
| Machine | VPS 6-8-240 |
| CPU | 6 vCore |
| RAM | 8 GB |
| Storage | 240 GB NVMe SSD |

### Expected transcription footprint

Initial limits for a Speaches sidecar:

| Resource | Initial budget |
|---|---:|
| Model | Multilingual Whisper `small`, `int8` |
| Model storage | Approximately 0.5-1 GB |
| Runtime RAM | Approximately 1.5-2.5 GB |
| Container RAM limit | 3 GB |
| CPU limit | 4 vCore |
| Workers | 1, model kept loaded |
| Recording duration | Maximum 15-30 seconds |

Indicative whole-machine memory budget:

| Workload | Approximate RAM |
|---|---:|
| SvelteKit application | 0.3-1 GB |
| PostgreSQL and database clients | 1-2 GB |
| Speaches plus Whisper `small` | 1.5-2.5 GB |
| OS, monitoring, filesystem cache | 1-2 GB |
| Remaining margin | 1.5-3 GB |

These are planning estimates, not guarantees. VPS CPU generation, noisy-neighbor contention,
PostgreSQL configuration, and actual model build can materially change them. `medium`,
`large-v3`, and `large-v3-turbo` are not proposed for this shared 8 GB machine.

### MVP load estimate

Planning assumption:

```txt
50 active users
x 5 voice commands per user per day
x 15 seconds per command
= 62.5 audio minutes per day
```

Average daily compute is small. Even at real-time processing speed this is about one hour of
worker occupancy distributed over a day. At 2-5 times real-time speed it is approximately
12-31 minutes of worker occupancy per day.

Peak concurrency is the real constraint. One worker should queue simultaneous requests rather
than load several model copies. If five 15-second recordings arrive together, later requests
may wait tens of seconds depending on measured VPS performance. That is acceptable only if
the UI communicates the queued/transcribing state and the measured p95 remains within the
acceptance threshold.

### Cost expectation

- Existing VPS with sufficient headroom: no additional monthly infrastructure charge and no
  per-minute API fee.
- Separate CPU worker if the application or database is affected: expect the cost of another
  small 4-8 vCore, 8-16 GB VPS; verify an actual provider quote rather than locking a generic
  estimate into the architecture.
- GPU: not justified for 50 MVP users with short recordings. Reconsider only for sustained
  concurrency, longer recordings, a larger model, or a strict near-real-time target.

## Proposed architecture

```txt
Browser MediaRecorder
  -> POST multipart audio to /voice/transcribe
  -> require authenticated server session
  -> validate MIME, bytes, duration, locale, and rate limit
  -> provider-neutral transcription service
  -> private Speaches sidecar on the Docker network
  -> validate and return bounded transcript
  -> insert transcript into the existing editable text input
```

### Server boundary

- Use a dedicated `+server.ts` endpoint because audio is binary input; do not use a remote
  function for the upload.
- Resolve the Better Auth session before invoking transcription.
- Keep the provider-neutral client under `src/lib/server/ai/`, consistent with existing model
  boundaries. Only provider configuration may name Speaches or a future hosted provider.
- Configure the internal base URL and model through environment variables.
- Keep Speaches private; browsers must never call it directly.
- Return only a Zod-validated, length-limited transcript.

### Audio and privacy controls

- Obtain microphone access only after an explicit user gesture; production must use HTTPS.
- Use `MediaRecorder.isTypeSupported()` and submit the actual selected MIME type.
- Allow only explicitly tested audio MIME types and enforce byte and duration limits.
- Hold audio in memory for the model call; never write it to disk or the database.
- Never attach audio, transcripts, prompts, or user-identifying data to Sentry reports.
- Stop every `MediaStreamTrack` when recording ends or the component is destroyed.
- Apply a per-user transcription cooldown and a bounded server queue.
- Update the bilingual privacy disclosure before production release.

### Agent mode

Core development must not require a model download or a running transcription container.
Without a configured transcription service, the endpoint returns a deterministic mock
transcript flagged with `mock: true`. Live self-hosted transcription is an explicit local or
production opt-in.

## User experience

- Add a reusable microphone control beside the inventory and Cook text inputs.
- Keep the control at least 44 by 44 px and keyboard operable.
- States: idle, requesting permission, recording, queued/transcribing, success, and error.
- Let the user stop recording explicitly; also enforce the duration limit automatically.
- Put the transcript into the existing field and preserve normal editing.
- Keep the existing Add/Generate button as the only commit action.
- Show text input normally when voice APIs are unavailable or permission is denied.
- Add paired English and German strings for labels, status, permission failure, timeout, and
  transcription failure.

For the inventory MVP, one recording represents one item. A transcript such as `500 g
tomatoes` enters the existing parser. Multi-item dictation requires a separate reviewed batch
flow and is deferred.

## Delivery phases

### Phase 0: benchmark and decision gate

1. Run Speaches plus multilingual Whisper `small`/`int8` on the production-class VPS with
   fixed CPU and memory limits.
2. Build a versioned fixture set of short recordings covering English and German ingredient
   names, numbers, decimal quantities, fractions, units, accents, and background kitchen
   noise. Do not use real user recordings.
3. Measure cold start, warm p50/p95 latency, peak RSS, CPU, queue behavior, and impact on
   normal application/database response times.
4. Compare accuracy and latency against one browser-local candidate and, optionally, one
   commercial API to understand the quality ceiling.
5. Record the selected runtime/profile behavior in an ADR and update architecture and privacy
   documentation. Stop if no option meets the acceptance criteria.

Acceptance criteria:

- At least 90% of fixture utterances preserve the correct ingredient, quantity, and unit
  after transcription and the existing parser.
- Warm p95 transcription latency is at most 5 seconds for a 15-second recording under the
  expected single-request load.
- A burst of five requests remains bounded and recovers without process failure; the queue
  rejects excess work cleanly rather than exhausting RAM.
- Peak transcription memory stays within the 3 GB container limit.
- Normal authenticated page and inventory operations remain responsive while transcribing.

### Phase 1: protected transcription service

- Add provider-neutral transcription configuration and a deterministic agent-mode mock.
- Add the authenticated multipart endpoint with MIME, size, duration, transcript, throttle,
  timeout, and queue limits.
- Add tests for authenticated success, unauthenticated rejection, invalid MIME, oversized or
  overlong audio, throttling, provider failure, and mock behavior.
- Add the Speaches sidecar to production deployment with health checks and explicit resource
  limits. Do not expose its port publicly.

### Phase 2: reusable recording UI

- Add a reusable Svelte 5 recording control using `getUserMedia` and `MediaRecorder`.
- Integrate it first with `SmartIngredientInput` so a confirmed transcript follows the
  existing parse/autocomplete/add path.
- Add localized states and accessible controls.
- Test cleanup, permission denial, unsupported browsers, upload failure, and successful text
  insertion.
- Verify at approximately 375 px and 1280 px with touch and keyboard interaction.

### Phase 3: Cook integration and production validation

- Add the same recording control to the Cook prompt and keep the existing 500-character
  validation boundary.
- Verify that voice input only edits the prompt and never starts generation automatically.
- Run the fixture benchmark on the deployed configuration and compare it with Phase 0.
- Update privacy/legal copy, operational runbooks, AI rules, ADR links, and environment
  examples.

## Verification

1. `bun run check`
2. Targeted unit and endpoint tests for transcription and both integrations
3. Browser verification with the `playwright-cli` skill at mobile and desktop widths
4. Manual real-device microphone checks in current Chrome, Firefox, and Safari where
   supported
5. Production-class benchmark with results attached to the implementation decision
6. `bun run docs:check` after every documentation, ADR, skill, or agent-entrypoint change

## Decision points before implementation

The owner must explicitly approve:

- Self-hosted Speaches/faster-whisper versus browser-local or commercial transcription.
- Runtime behavior for production, dev, and agent profiles.
- Whether the existing VPS may host the sidecar or transcription must use a separate machine.
- The benchmark fixture and accuracy/latency thresholds.
- The privacy disclosure for transient server-side voice processing.
