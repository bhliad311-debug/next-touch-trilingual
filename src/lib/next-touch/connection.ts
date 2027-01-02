import type { TeamAction } from "./team-validation";
import type { Mark } from "./session-flow";

type Attendance = Extract<TeamAction, { kind: "attendance" }>;
type Snapshot = {
  teamId: string;
  staff: boolean;
  denied: boolean;
  sessions: readonly { id: string; team_id: string; cancelled_at: string | null }[];
  athletes: readonly { id: string; active: boolean }[];
  attendance: readonly { session_id: string; athlete_id: string; state: string }[];
};
export function recorded(c: Snapshot | undefined, a: Attendance): Mark | null {
  if (
    !c ||
    c.denied ||
    !c.staff ||
    c.teamId !== a.teamId ||
    !c.sessions.some(
      (s) => s.id === a.sessionId && s.team_id === a.teamId && s.cancelled_at === null,
    ) ||
    !c.athletes.some((p) => p.id === a.athleteId && p.active)
  )
    return null;
  const row = c.attendance.find(
    (r) => r.session_id === a.sessionId && r.athlete_id === a.athleteId,
  );
  if (!row) return "not_marked";
  return row.state === "attended" || row.state === "absent" || row.state === "not_marked"
    ? row.state
    : null;
}
export type MarkIssue = "unconfirmed" | "changed" | "offline";
export async function bounded<T>(task: (signal: AbortSignal) => Promise<T>, ms = 12000) {
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout> | undefined;
  const limit = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      controller.abort();
      reject(new Error("timeout"));
    }, ms);
  });
  try {
    return await Promise.race([task(controller.signal), limit]);
  } finally {
    clearTimeout(timer);
  }
}
// Never enqueue or replay writes on a connection change. A retry is a new user action.
export async function submitAttendance(
  a: Attendance,
  expected: Mark,
  retry: boolean,
  io: {
    active: () => boolean;
    online: () => boolean;
    read: () => Promise<Snapshot | undefined>;
    write: () => Promise<unknown>;
  },
): Promise<true | MarkIssue | "correctionReasonNeeded" | "participationNeeded"> {
  const check = async () => {
    try {
      return recorded(await io.read(), a);
    } catch {
      return null;
    }
  };
  if (!io.active()) return "changed";
  if (!io.online()) return "offline";
  if (retry) {
    const actual = await check();
    if (!io.active()) return "changed";
    if (actual === null) return "unconfirmed";
    if (actual === a.state) return true;
    if (actual !== expected) return "changed";
  }
  if (!io.online()) return "offline";
  try {
    await io.write();
  } catch (e) {
    if (e instanceof Error && e.message === "reason") return "correctionReasonNeeded";
    if (e instanceof Error && e.message === "participation") return "participationNeeded";
    // The server may have committed before the response was lost. Confirm by reading.
  }
  if (!io.active() || !io.online()) return "unconfirmed";
  const actual = await check();
  if (actual === a.state && io.active()) return true;
  return actual !== null && actual !== expected ? "changed" : "unconfirmed";
}

export async function checkSite(signal: AbortSignal) {
  const r = await fetch("/manifest.webmanifest", {
    signal,
    cache: "no-store",
    credentials: "omit",
    redirect: "error",
  });
  if (!r.ok) return null;
  const doc = await r.json();
  if (doc?.short_name !== "NEXT TOUCH") return null;
  const version = doc.next_touch_version;
  return {
    version: typeof version === "string" && /^\d{1,3}\.\d{1,3}(?:\.\d{1,3})?$/.test(version)
      ? version : null,
  };
}
