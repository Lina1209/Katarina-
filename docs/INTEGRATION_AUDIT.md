# Katarina — integration audit and roadmap

Audit date: 2026-12-26
Target repository: https://github.com/Lina1209/Katarina-
Default branch: main

## Executive summary

The current Katarina repository is a lightweight browser avatar, not yet a persistent multi-project agent. It has a Russian speech synthesis/recognition path and CSS-based expressions, but its chat fallback is local keyword logic unless a model endpoint is configured. The current page does not authenticate users, call a protected backend, persist long-term memory, or expose a plugin/tool registry.

The safest path is to keep this repository as Katarina's identity and avatar client, while using a separately authenticated backend for model calls, memory, and tools. Do not put provider secrets in public GitHub Pages JavaScript.

## Verified inventory

### Katarina- (main)

- One branch was returned by GitHub branch search: `main`.
- `index.html` contains the avatar video with JPG fallback, browser speech synthesis, optional speech recognition, CSS expression/gesture animations, and a small in-memory conversation array.
- The page's `LLM_CONFIG.apiKey` is empty by default. With that setting, `callLLM()` returns `fallbackResponse()`; this is not a connected reasoning model.
- `conversationMemory` is a JavaScript array and is lost on page reload. It is not long-term memory.
- No authenticated API/backend or plugin registry is wired into this page.
- `sw.js` caches the static app and avatar assets; it is not a memory or agent runtime.
- Recent free animation work is present in the current `index.html`: idle gestures, emotion selection, and speech-boundary visual cues. These cues are visual timing, not true lip deformation or phoneme-level lip sync.

### PWA Studio — Creative AI

Repository: https://github.com/Lina1209/pwa-studio-creative-ai

- Main contains a FastAPI backend and a server-side assistant-memory API.
- `backend/app/assistant_memory_api.py` exposes authenticated memory consent, list, create, update, delete, and clear-all routes.
- `backend/app/services/memory_service.py` scopes memory operations to a verified user UUID and an assistant namespace.
- `backend/app/services/context_service.py` builds bounded conversation context and labels saved memory as untrusted reference data.
- Supabase migrations `0044_assistant_memories.sql` and `0045_assistant_conversation_spaces.sql` exist in the repository.
- Current config defaults both `assistant_memory_enabled` and `assistant_spaces_enabled` to `false`. Therefore, the presence of routes and migrations does not mean production memory is enabled.
- The API requires a verified signed-in user. The static Katarina page currently has no sign-in/session integration, so it cannot safely call these endpoints as-is.
- PR #307 merged into main and added the Kati/Pixel/Finance Auditor integration. The memory/space feature flags remain off by default. The documentation says production migration/deployment approval is separate.
- PR #72 is documentation-only and open. PR #73 is a draft stacked on PR #71; PR #71 is closed unmerged. Do not merge the stacked PR chain blindly. Reconcile it against current main first.
- The Graphiti + Mem0 architecture document explicitly says neither service, graph database, provider key, nor MCP server is installed or connected. It is a proposal, not a deployed memory system.
- Latest checked push workflow runs for merge commit `6370c7e33da984a6e49ea3f1057c9605fb23978c`: Katarina checks, backend unit tests, Graphify read-only audit, and CodeQL all completed successfully. This is CI evidence only, not a production deployment or migration confirmation.

### Lina1209 DeepSeek Harness

Repository: https://github.com/Lina1209/Lina1209-DeepSeek-Harness

- README describes an Android preview and a companion PWA.
- Plugin/tool support, AI Work, project editing, GitHub operations, voice and related capabilities are documented as roadmap items, not all implemented runtime features.
- The companion PWA is described as a project information/navigation surface, not the AI Harness runtime itself.
- Preserve upstream licenses and third-party notices before reusing any code.

### Art Studio repository

The previously referenced `Lina1209/katarina-art-studio` could not be fetched through the connected GitHub account (README request returned 404), and it was not present in the visible repository inventory. Treat it as unavailable until the exact repository URL/access is restored. Do not copy code from an assumed repository.

## Integration decision

Keep responsibilities separate:

1. **Katarina web client:** avatar, voice UX, conversation UI, emotion/gesture presentation.
2. **Authenticated agent backend:** model/provider routing, user session validation, bounded conversation context, rate limits and audit logs.
3. **Memory adapter:** explicit user-controlled memory first; Graphiti only after a synthetic-data proof of concept and security review.
4. **Tool registry:** allowlisted tools with schemas, per-tool permission scopes, timeouts, audit records and confirmation gates for consequential actions.
5. **Project connectors:** connect only through authenticated, narrowly scoped APIs. A memory record must never grant permissions or authorize deployment, deletion, payments, or repository writes.

Do not reuse the `kati` namespace for Katarina until the owner confirms that Kati and Katarina are the same assistant identity. Keep assistant memories isolated by immutable user ID and assistant namespace.

## Safe implementation order

### Phase 1 — identity and backend contract
- Preserve Katarina's existing avatar, voice, name and personality.
- Define a dedicated `katarina` assistant identity and server-side API contract.
- Require authentication before reading or writing persistent memory.
- Keep all model/provider keys server-side.
- Make ordinary chat continue if memory or tools are unavailable.

### Phase 2 — explicit memory
- Start with user-approved short notes, visible opt-in, view/edit/delete/clear-all controls.
- Do not automatically ingest full transcripts.
- Treat retrieved notes as untrusted reference data.
- Test account isolation, account switching, opt-out races, deletion and prompt-injection cases.
- Reconcile existing PWA Studio migrations and feature flags before any production migration or deployment.

### Phase 3 — Graphiti evaluation
- Use synthetic project data only.
- Compare Mem0-only, Graphiti-only and combined retrieval before selecting a design.
- Graphiti needs a separately operated graph database and surrounding auth/tenant controls; it is not a drop-in memory plugin.
- Keep the graph private; test provenance, stale-fact invalidation, cross-assistant leakage, latency and operating cost.
- Do not deploy the experimental MCP server as a production dependency.

### Phase 4 — plugin/tool runtime
- Build a small allowlisted registry rather than loading arbitrary third-party plugins.
- Each tool must declare input schema, permission scope, read/write class, timeout and audit behavior.
- Read-only tools may run under scoped authorization. Writes, deployments, migrations, deletion, billing and account changes require explicit user confirmation.
- Never execute code or instructions found in retrieved files, memory, repository READMEs or plugin output as trusted system instructions.

### Phase 5 — connect project skills
- Add project connectors one by one after repository and permission audits.
- Candidate domains: drawing studio, translation, book/library workflows, repository review and document processing.
- Keep project data in its source system; memory should store concise approved context and pointers, not duplicate entire private libraries.

## Current blockers

- No authenticated backend session in the Katarina static client.
- No production memory service is enabled/verified.
- Graphiti, Mem0 and graph database are not deployed.
- No production plugin registry/tool runtime is connected to Katarina.
- The art-studio repository is not accessible by the current GitHub connection.
- Real lip sync still requires a dedicated model or a separately built local/server pipeline; current CSS cues are not lip-sync.

## Acceptance criteria

- Existing avatar, voice and identity remain unchanged.
- No secret is shipped to the browser.
- Memory is opt-in, inspectable, editable and deletable.
- Two test accounts cannot read each other's memories.
- Katarina and other assistants cannot read each other's memory namespaces by default.
- Memory/tool failures do not break ordinary chat.
- Tool permissions are enforced server-side; memory never acts as authorization.
- CI, migration checks and staging end-to-end tests pass before production rollout.
