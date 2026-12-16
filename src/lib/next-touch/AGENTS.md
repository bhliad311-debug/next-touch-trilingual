# src/lib/next-touch
- Scalar measurements: math lives in pure `measure-model.ts`; a jump comes only from a same-session reach and is never zero-filled; entries stay an in-memory draft until storage with tested write rules exists — untested write rules must not reach the live backend.
- Session workflow: week/venue-time, session ↔ plan matching, next action and regrouping live in pure `session-flow.ts`; the session ↔ plan link is derived (same team, start inside the session window), never stored, until a tested schema link exists.
- Weekly load: math in pure `load-model.ts`; session effort (0–10, whole session) is separate from set effort; missing minutes/effort/jumps stay unknown and jumps are never inferred; the view reads only the caller's own workouts and journal.
