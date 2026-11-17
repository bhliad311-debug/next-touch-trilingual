Build NEXT TOUCH using this self-contained v1.2 specification. No attachments or previous chat context are required.

FIRST: inspect the existing project. Preserve working code, design, backend, users and data. Extend rather than restart. If empty, establish the application. Merge compatible earlier requirements; v1.2 adds three languages and clarifies the current build order.

PRODUCT
A mobile-first volleyball development PWA connecting court coaching, individual technique, strength/gym training, per-set working-load tracking, goals, progress, nutrition/recovery habits, parent/team coordination and real AI assistance. Volleyball remains central.

Liad is the application owner, a 21-year-old developing player and beginner-class instructor. The initial class has roughly twelve participants spanning grades 6–11, with variable attendance/ability, a sixty-minute Sunday session and approximately seventy-five minutes with another coach on Tuesday.

THREE LANGUAGES FROM THE FOUNDATION
Support Hebrew (he, RTL), Russian (ru, LTR) and English (en, LTR). Hebrew is the initial default. Show a language selector before login and in settings, using עברית / Русский / English. Persist each user's choice independently.

Use shared translation keys and locale resources, correct document lang/dir and logical CSS; do not duplicate the app or its records per language. Translate core UI, validation/errors, exercise instructions and notification templates. Format numbers/dates appropriately without changing stored units, values or timestamps. Keep content IDs, versions and court coordinates stable. Handle mixed-script text and Russian text expansion.

AI responds in the selected language. New translations of coaching/nutrition instructions retain a review state; missing or unreviewed material must not silently appear professionally approved. Preserve original user notes; optional translations are labeled. Test all core flows in all three languages, not only the home page.

ACCOUNTS AND APPROVAL
Support owner, assigned coaches, adult players, trainees and verified parents. One adult can be coach and player in separate private contexts.

Every ordinary new account is PENDING until Liad approves it and assigns role/team scope. Enforce pending/approved/rejected/suspended states in backend/database access, not only navigation. Account approval does not grant every team or child's data.

Establish Liad through an explicitly confirmed authenticated user ID in trusted server/admin setup. Never first-signup-wins or a client-supplied admin flag. Preserve legitimate existing users; do not silently promote or suspend them. Guardian linking, parental permissions, account approval and professional content review are separate gates. Pilot minors may have adult-managed participant profiles without independent logins.

VOLLEYBALL
Build a technique/drill library with readiness/equipment filters, immutable content versions, review metadata, clear diagrams, setup, roles, steps, rotation timing, one cue, success criteria and easier/harder variants. Newly seeded or AI-created material remains draft until appropriately reviewed.

Create individual/team planning based on time, attendance, equipment, space and supervision. Count setup, transitions, water and closing within the total. Every participant must have a feasible role; odd counts need a supported grouping.

Courtside mode shows the current drill, concise steps, diagram, timestamp-based timer, pause/resume, next/back, adaptations and quick observations. Preserve planned versus actual activity. Include staff handoff summaries.

STRENGTH/GYM IS CORE
Build reviewed programs, ordered exercises, planned sets/reps/rest, actual per-set repetitions and working load in kg, completion states, history and corrections. Explicitly distinguish external load, bodyweight, assisted and unknown. Zero differs from unknown. Record per-hand versus total-load convention and equipment; do not guess or merge incompatible records.

Youth programs and material load changes need suitably qualified review. Neither owner status nor AI alone satisfies this. No automatic child load progression. Keep adult private logs/body goals separate from team views.

PROGRESS
Include personal goals, assignments, skill milestones, gym history, private journaling and known match notes. Distinguish measurement, coach observation and self-report. Unknown is not zero; show successes/attempts and protocol conditions; compare compatible tests only. Gym completion does not automatically raise volleyball skill. No invented talent scores or public youth/body rankings. Each user sees today's activity, one focus and a practical next step.

REAL AI
Use a protected server-side provider with permission checks, minimized input, quotas and clear failures. AI drafts court sessions and combined weeks using reviewed templates, explains techniques, proposes adaptations, summarizes permitted observations, explains comparable history and proposes next steps. It can create unreviewed drill drafts and structured diagram data for review.

Validate catalog IDs, durations, equipment/capacity and structured output in code. Human review precedes new youth assignments or material program changes. Render diagram JSON safely, not arbitrary model markup. No diagnoses, injury predictions, medical clearance or individualized child weight-loss diets. No names, guardian contacts, medical text or youth videos sent by default. Never label canned responses as live AI. Keep manual workflows usable if AI is unavailable.

TEAM, HABITS AND VIDEO
Add calendar, attendance (attended/absent/not marked), announcements, verified guardian links and purpose-specific participation/data/media permissions. Parents see only linked children; no secret or disappearing adult-minor messaging.

Use age-appropriate reviewed nutrition/recovery education and optional private adult/professional plans. Start video with permission-scoped private clips and timestamped human annotations linked to drills/goals. Full automated game/biomechanical analysis is a later separately validated capability.

DESIGN AND RELIABILITY
Use polished graphite/lime styling, readable light/dark modes, accessible typography, 44px touch targets and responsive layouts. Main destinations: Today, Training, Progress, Team, More, translated per locale. Training contains Court and Strength. Owner administration lives in the account menu; AI actions appear in relevant workflows.

Use real persistence, migrations, record-level authorization, same-organization relationships and private media. Keep secrets server-side and fictional fixtures isolated. Offline scope is selected minimized plans and reviewed content; show pending/synced/failed/conflict honestly. Deduplicate queued writes and recheck account approval/access before syncing. Do not silently overwrite another coach's changes or claim disconnected cached data can be instantly revoked.

ORDERED BUILD
Save this spec in docs/next-touch-spec.md and create docs/next-touch-build-status.md. Execute:
1. Inspect/preserve the project; establish multilingual mobile shell.
2. Authentication, Liad approval and backend permissions.
3. Teams, parent links, calendar, attendance and permissions.
4. Volleyball library, session planner and courtside runner.
5. Strength programs and actual per-set load logging.
6. Progress, goals, assignments and staff summaries.
7. Real AI assistance with validation and human review.
8. Reviewed habits and private manual video feedback.
9. PWA, narrow offline support and three-language mobile polish.
10. Complete workflow/security/localization testing and material fixes.

START IMPLEMENTING STAGE 1 NOW, rather than returning another generic vision. Continue sequentially only when prerequisites/checks pass. Record completed/partial/blocked state, evidence and the exact next stage. If this run must stop, persist progress for continuation.

Pause for genuine missing setup, such as backend connection, verified founder ID or AI credentials, and explain the exact action required. Do not bypass gates, invent review approval or disguise a mock as a live feature. Do not publish or invite real participants during the build.

Test pending -> owner approval -> scoped access -> suspension; court plan -> execution -> observation -> next step; strength plan -> actual sets/load -> history; parent A denied child B; private player context; AI error/fallback; exactly-once sync; and complete he/ru/en flows without data loss, untranslated core controls or incorrect direction.