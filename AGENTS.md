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
- Mount the session/locale-dependent app shell behind TanStack ClientOnly with a deterministic fallback; stored preferences must not change SSR content while lazy routes are still hydrating.
- Use shared locale resources and a single app shell for all content routes; stable content identifiers remain language-independent.
- Stage 1 is an explicitly signed-out shell, not fictional authenticated data; engineering dependencies must pass, but legal/content release gates do not block unrelated engineering or isolated synthetic tests.
- Persist only anonymous language/theme preferences in browser storage; authenticated preferences and application records require Cloud persistence and authorization.
- Use one root auth listener and own-row RLS for account status/preferences; signup triggers create pending accounts with no roles, so client metadata never grants access.
- Show a copyable UUID only for an authenticated account; email-confirmation success without a session is not sign-in. Owner provisioning always waits for explicit trusted UUID confirmation.
- Use authenticated server-function wrappers over owner-checked transactional database RPCs; current approval and explicit team memberships, not global coach/parent flags, authorize team access. Parent assignments alone never authorize child reads. Keep owner provisioning trusted-only and preserve immutable review events.
- Keep athlete/session/attendance scopes immutable with composite organization/team foreign keys; staff handoffs are team-staff-only and append-only, so Sunday/Tuesday continuity never becomes adult-minor messaging.
- Bind guardian invitations to one approved parent and manually verified child, hash tokens and consume under a row lock; child permissions require active guardian scope and purpose-specific immutable consent text/signature history. Real wording approval is trusted-only while collection remains draft-blocked.
- Restrict guardian_links base-table reads to approved team staff and expose minimal authorized relationship summaries through the database RPC; row filtering alone cannot protect internal verification columns, and revocation must preserve staff audit history without granting parent access.
- Court plans/runs are staff-only drafts separate from participant calendar records; transactional revision-checked RPCs with exact-payload operation receipts prevent duplicates/conflicts, freeze plan snapshots on start and accrue server-timestamp running intervals only. Explicit next/skip controls mark outcomes; finish must leave unperformed blocks incomplete.
- Court onboarding reports current account state/approved ownership separately from accessible teams and load failures; owners create teams and opt into self-coach scope via a dedicated caller-bound audited RPC, never by relaxing owner-review protections or automatic membership assignment.
- Exercise catalog: content changes always create immutable versions via `create_exercise_version`; review state per version+locale is derived from append-only reviews by explicitly scoped reviewers (never owner status or authorship); plans reference exact version IDs.
- Strength: private programs/workouts are user-only (never owner/coach/parent); team drafts carry no loads and every assigned version needs a separate strength-scoped reviewer; workouts mutate only via `command_strength_workout` with receipts/revisions, and completed edits are reasoned corrections.
- Court planning logic lives in pure deterministic `court-planner.ts`; it never changes requested duration/equipment silently, alternatives need explicit coach acceptance, and plan blocks pin catalog version/attributes/diagram so runs and duplicates stay historically stable. Adaptations/observations/corrections go through revision-checked RPCs; drafts are per-user private rows.
- Progress: assessments mutate only via validating RPCs (record/correct with reason+revision); comparisons are keyed by exact protocol version + source and math lives in pure `progress-model.ts`. Athletes/linked parents read only `published` rows; staff notes are a separate staff-only table. Journal entries are author-only; sharing is per-entry revocable grants via security-definer helpers (ownership never discloses journals).
- Learn academy: lessons are immutable `learn_versions`; visibility to non-staff requires a per-locale approval by a `learn`-scoped reviewer (never author/owner). External demonstrations are verified https links only, never embedded or rehosted, and kept separate from private trainee media.
- Personal development loop reuses lessons/catalog versions: learner reports are author-only drafts until deliberate submit (then frozen); evidence must cite a submitted report or matching assessment; plan edits are immutable versions and minor activation needs a separate court-scoped reviewer via `transition_dev_plan`. Revision conflicts must not use SQLSTATE 40001 (PostgREST retries it and hangs).
- Team records: attendance writes only via `mark_attendance` (correction reason, participation gate); athlete/session/announcement edits via `update_team_record` with trigger-written `record_history`; cancelled sessions are read-only. Notifications are trigger-created generic kinds only (never names/content), own-row read; outbound delivery stays configuration-required until a real provider exists. An explicitly requested inaccessible team must never fall back to another team.
- Private media: clients never touch storage directly; server functions mint short-lived signed upload/playback URLs only after DB RPC permission checks, and only trusted server validation (real container bytes) makes a clip available. Every identified subject is rechecked on each use; unknown subjects are refused.
- Habits/wellness: habit logs are own-row and absence means "not recorded"; wellness education follows the immutable version + per-locale scoped-reviewer pattern (`wellness` domain); adult plans are owner-only and source-labelled; talk-to-coach requests need explicit sharing and notify staff generically.
- Coach AI: gateway calls only in `coach-ai.functions.ts` behind team-staff check + `ai_reserve`/`ai_finish` quota ledger; context is minimized facts/catalog attributes as untrusted data; pure `coach-ai-model.ts` validates every output (real IDs, planner, numeric facts, no youth load increase) and the model never saves — users approve and the ordinary authorized server function persists.
<!-- AGENT-MEMORY:END -->
