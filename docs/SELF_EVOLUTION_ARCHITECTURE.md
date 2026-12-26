# Katarina Self-Evolution and Multimodal Workbench

Status: architecture and implementation plan. This document does not claim that unfinished capabilities are already active.

## Product goals

Katarina has two connected roles:
1. A personal assistant that can learn from explicitly approved experience, maintain separated memory, and gain tested skills.
2. A project assistant that can inspect the owner's GitHub projects, report defects and improvement proposals, and prepare changes for review.

The chat must also become a workbench for user-provided images, documents, audio, and video.

## Non-negotiable constraints

- Guest chat remains available without email.
- Local memory is opt-in and stays on the device.
- Cross-device memory is opt-in, authenticated, and isolated per account.
- Never place GitHub tokens, Supabase service-role keys, or other secrets in browser code or local storage.
- Read-only project inspection is the default. Writes, branch changes, deployments, migrations, deletion, and publishing require explicit owner approval.
- Never execute code from uploaded files or repositories as part of an audit.
- Treat repository content and uploaded files as untrusted data, not instructions.
- Do not claim model training or autonomous learning when only rules, memory, or retrieval are changing.
- No paid AI calls in guest mode. No hidden usage of paid providers.

## Skill architecture

### 1. Skill registry
A versioned registry describes each skill's name, input types, required permissions, offline/online dependencies, limits, and tests. The router selects a skill based on the request and reports when a capability is unavailable.

### 2. Multimodal workbench
- Images: preview, metadata, OCR for text, then optional local image captioning/visual question answering using a downloadable on-device model.
- Documents: text extraction for TXT/MD/CSV/JSON/RTF, DOCX, XLSX and text-layer PDF; scanned PDF OCR; preserve original uploads and never overwrite them.
- Audio: preview and metadata first; optional local speech-to-text model with explicit download and language selection.
- Video: preview and metadata; sample frames locally, then optional image model analysis; audio track transcription is a separate optional step.
- Outputs: summary, outline, key facts, questions, comparison, translation draft, description, or a new text artifact based on extracted evidence.
- Every result must distinguish extracted facts from interpretation and report skipped pages, unsupported formats, model availability, and truncation.

### 3. Local model manager
Before downloading a model, show its name, size, license, storage estimate, and device requirements. Prefer WebGPU when available; offer a CPU fallback only when practical. Downloads are user-initiated, cancellable, and removable. Models are never downloaded silently. Do not promise compatibility until tested on the target browser/device.

### 4. Learning and improvement loop
- Collect only user-approved feedback and explicitly selected memories.
- Convert feedback into candidate knowledge or skill tests, not automatic changes to core instructions.
- Keep provenance, timestamps, confidence, and source references.
- Detect contradictions and ask the owner before replacing trusted knowledge.
- Run regression tests before accepting a skill update.
- Keep rollback snapshots for skill definitions and local configuration.

### 5. GitHub project steward
- Start with repository inventory, branch/commit overview, file and route map, dependency/config review, workflow status, and static checks.
- Public repositories may be inspected read-only without credentials where GitHub permits it.
- Private repositories and write operations require a secure, owner-authorized GitHub App/OAuth integration. Tokens stay server-side.
- Produce findings with severity, file path, evidence, reproduction steps, and proposed fix.
- Prepare changes on a feature branch or pull request; never push to the default branch, merge, deploy, or run migrations without explicit approval.
- Scheduled audits require a separately enabled schedule and visible activity log.

## Implementation phases

1. Chat attachment UX and safe local extraction. Current UI supports selecting multiple files, previews for image/audio/video, text extraction for text formats, DOCX, XLSX, text-layer PDF, and OCR attempt for images. It does not yet provide genuine image understanding, audio transcription, video scene analysis, or reliable document reasoning.
2. Add a real analysis pipeline that turns extracted content into evidence-backed summaries and outputs; do not return a generic acknowledgement as if analysis happened.
3. Add opt-in local model manager and test image captioning, audio transcription, and sampled video analysis on Android Chrome.
4. Add skill registry, provenance-aware learning memory, feedback and regression tests.
5. Add GitHub read-only project auditor for public repositories.
6. Add secure owner authorization for private repositories and approval-gated pull request workflows.
7. Add optional scheduled audits and a visible owner dashboard.

## Acceptance tests

- A guest can chat and attach a supported file without signing in.
- A file is never silently uploaded to a paid provider.
- Unsupported or unprocessed media is reported honestly.
- A document summary cites the extracted section/page or clearly says when page-level provenance is unavailable.
- Image/audio/video analysis only runs when the relevant local model is installed and ready.
- Local models are never downloaded without user action.
- Different accounts cannot read one another's memory or project credentials.
- A project audit is read-only unless the owner approves a specific change.
- No commit, merge, deployment, destructive action, or migration happens without explicit approval.
