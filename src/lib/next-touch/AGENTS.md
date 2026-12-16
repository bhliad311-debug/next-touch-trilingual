# src/lib/next-touch
- Scalar measurements: math lives in pure `measure-model.ts`; a jump comes only from a same-session reach and is never zero-filled; entries stay an in-memory draft until storage with tested write rules exists — untested write rules must not reach the live backend.
