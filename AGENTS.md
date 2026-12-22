<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `add_connector` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->

<!-- AGENT-MEMORY:BEGIN -->
- Mount the session/locale-dependent app shell behind TanStack ClientOnly with a deterministic fallback; stored preferences must not change SSR content during hydration.
- Share locale resources/shell and stable IDs; serialize preference writes and drain before sign-out to prevent lost selections.
- Stage 1 is an explicitly signed-out shell, not fictional authenticated data; engineering dependencies must pass, but legal/content release gates do not block unrelated engineering or isolated synthetic tests.
- Browser storage: only anonymous language/theme/intro flag, per-account palette/device mode; the rest needs authorized Cloud storage.
- Use one root auth listener and own-row RLS for account status/preferences; signup triggers create pending accounts with no roles, so client metadata never grants access.
- Copyable UUID only for authenticated accounts; email confirmation without session is not sign-in. Owner provisioning always waits for explicit trusted UUID confirmation.
- Use authenticated server-function wrappers over owner-checked transactional database RPCs; current approval and explicit team memberships, not global coach/parent flags, authorize team access. Parent assignments alone never authorize child reads. Keep owner provisioning trusted-only and preserve immutable review events.
- Keep athlete/session/attendance scopes immutable with composite organization/team foreign keys; staff handoffs are team-staff-only and append-only, so Sunday/Tuesday continuity never becomes adult-minor messaging.
- Bind guardian invitations to one approved parent and manually verified child, hash tokens and consume under a row lock; child permissions require active guardian scope and purpose-specific immutable consent text/signature history. Real wording approval is trusted-only while collection remains draft-blocked.
- Restrict guardian_links base-table reads to approved team staff and expose minimal authorized relationship summaries through the database RPC; row filtering alone cannot protect internal verification columns, and revocation must preserve staff audit history without granting parent access.
- Court plans/runs are staff-only drafts separate from calendars; revision-checked RPCs with exact-payload receipts prevent duplicates/conflicts, freeze snapshots on start and accrue server-timestamp running intervals only. Next/skip mark outcomes; finish leaves unperformed blocks incomplete. Recover saved active runs via read-only shortcuts, never start commands.
- Court onboarding reports current account state/approved ownership separately from accessible teams and load failures; owners create teams and opt into self-coach scope via a dedicated caller-bound audited RPC, never by relaxing owner-review protections or automatic membership assignment.
- Exercise catalog: content changes always create immutable versions via `create_exercise_version`; review state per version+locale is derived from append-only reviews by explicitly scoped reviewers (never owner status or authorship); plans reference exact version IDs.
- Strength: private programs/workouts are user-only (never owner/coach/parent); team drafts carry no loads and every assigned version needs a separate strength-scoped reviewer; workouts mutate only via `command_strength_workout` with receipts/revisions, and completed edits are reasoned corrections.
- Court planning logic lives in pure deterministic `court-planner.ts`; it never changes requested duration/equipment silently, alternatives need explicit coach acceptance, and plan blocks pin catalog version/attributes/diagram so runs and duplicates stay historically stable. Adaptations/observations/corrections go through revision-checked RPCs; drafts are per-user private rows.
- Progress: assessments mutate only via validating RPCs (record/correct with reason+revision); comparisons are keyed by exact protocol version + source and math lives in pure `progress-model.ts`. Athletes/linked parents read only `published` rows; staff notes are a separate staff-only table. Journal entries are author-only; sharing is per-entry revocable grants via security-definer helpers (ownership never discloses journals).
- Learn academy: lessons are immutable `learn_versions`; visibility to non-staff requires a per-locale approval by a `learn`-scoped reviewer (never author/owner). External demonstrations are verified https links only, never embedded or rehosted, and kept separate from private trainee media.
- Personal development loop reuses lessons/catalog versions: learner reports are author-only drafts until deliberate submit (then frozen); evidence must cite a submitted report or matching assessment; plan edits are immutable versions and minor activation needs a separate court-scoped reviewer via `transition_dev_plan`. Never use SQLSTATE 40001 for conflicts (PostgREST hangs).
- Team records: attendance writes only via `mark_attendance` (correction reason, participation gate); athlete/session/announcement edits via `update_team_record` with trigger-written `record_history`; cancelled sessions are read-only. Notifications are trigger-created generic kinds only (never names/content), own-row read; outbound delivery stays configuration-required until a real provider exists. An explicitly requested inaccessible team must never fall back to another team.
- Private media: clients never touch storage directly; server functions mint short-lived signed upload/playback URLs only after DB RPC permission checks, and only trusted server validation (real container bytes) makes a clip available. Every identified subject is rechecked on each use; unknown subjects are refused.
- Habits/wellness: habit logs are own-row and absence means "not recorded"; wellness education follows the immutable version + per-locale scoped-reviewer pattern (`wellness` domain); adult plans are owner-only and source-labelled; talk-to-coach requests need explicit sharing and notify staff generically.
- Coach AI: gateway only via `coach-ai.functions.ts` (staff check, `ai_reserve` quotas); `coach-ai-model.ts` validates; model never saves.
<!-- AGENT-MEMORY:END -->

- Match screens share one `MatchPort`: the authenticated adapter calls the existing nine caller-scoped operations; the labelled synthetic adapter never calls a service. UI code never scores or persists a real roster, so rehearsal cannot impersonate production.

- 06A integration tooling stays under `scripts/next-touch-integration`: scratch HTTP and socket-only SQL evidence are separate, use only local synthetic callers, never alter canonical suites or release flags, and reverse drafts only on a throwaway target — release conclusions must keep failed and unrun cases visible.

- Installation bundle: `docs/install/stage-16b` is generated from the compatible drafts by `scripts/next-touch-integration/bundle.py` and never edited by hand; the migration tool applies to the connected database at once, so it is called only in an explicitly approved install step, one bundle file per call by source path, with the read-only preflight before and after each — a rehearsal on a throwaway database is never reported as full-stack evidence.

- After installation the first 32 journal entries are the originals and 0032–0042 are the bundle: `bundle.py` verifies both (byte-identical, in order), and rehearsal tools must rebuild from the first 32 entries only. A reviewed change after the bundle (0043 onward) is listed with its fingerprint in `bundle.py` `FOLLOW_UPS` and in the baseline test helper, and is proven by its own before/after script on synthetic data; the publication check replays only the first 43 entries. A release switch in the database changes only through a prepared file under `docs/install/stage-17a`, applied in an explicitly approved step — published wording, never a report, is what opens it.
