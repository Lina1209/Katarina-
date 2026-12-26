# Katarina integration status — 2026-12-26

This is a feature-branch implementation record. It does not claim that Cloudflare or Supabase production settings have been changed.

## Implemented in this branch

- Protected Worker routes: `POST /github/branches`, `/github/tree`, `/github/file`, and `/github/commit`.
- Exact Origin check, owner Access JWT verification, repository allowlist, fixed `katarina/` branch prefix, sensitive-path rejection, stale base/file SHA checks, and explicit per-file approval.
- Browser client uses credentialed requests to the Worker. Public repository reading remains available as a fallback.
- GitHub write UI requires a fresh diff, approval of every changed file, and a separate final write confirmation. It writes only a new `katarina/` branch; no merge, PR or deployment.
- Local CI runs `node --check` and Node's built-in test runner.
- Cross-device conversation history code is opt-in and stores only text prompts and assistant replies. Attachments are not copied. The database schema is proposed separately in PWA Studio migration 0049.
- The avatar selector embeds the canonical Kati SVG from PWA Studio and preserves the original face, hair, eyes and freckles while changing only clothing layers. Outfit choice is currently local to this browser.

## Verification

- Main app inline JavaScript, memory module and Worker syntax were checked.
- Worker routing tests passed in the local mock harness.
- GitHub Actions Worker check passed on the initial branch commit; later Worker-only changes are queued for the same check.
- Connected Supabase project is active and healthy; migration 0048 (Katarina memory namespace) is recorded as applied.
- Live schema still restricts `assistant_conversations.assistant_id` to `kati` and `pixel`; migration 0049 and its sync-settings table are not yet applied. Cross-device history cannot be considered live until migration 0049 is reviewed and applied.
- The updated Worker has not been deployed to Cloudflare, so browser-to-Worker integration is not yet production-tested.

## Required release steps

1. Wait for the latest Worker CI run to finish successfully.
2. Review and apply PWA Studio migration 0049 in the intended Supabase project.
3. Deploy the Worker feature-branch code to the existing Cloudflare Worker and test owner Access from the Pages origin.
4. Test history consent, save, restore and account isolation on two devices.
5. Test all avatar outfit choices on Android Chrome and desktop.
6. Only after explicit owner approval, open a PR or publish the Pages build. Main branches remain unchanged.
