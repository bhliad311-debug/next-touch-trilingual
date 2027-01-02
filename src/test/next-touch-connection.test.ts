import { readFileSync } from "node:fs";
import { currentVersion } from "@/lib/next-touch/releases";
import { expect, it, vi } from "vitest";
import { bounded, checkSite, recorded, submitAttendance } from "@/lib/next-touch/connection";
const action = {
  kind: "attendance",
  teamId: "t",
  sessionId: "s",
  athleteId: "p",
  state: "attended",
  reason: "",
} as const;
const snapshot = (state: string) => ({
  teamId: "t",
  denied: false,
  staff: true,
  sessions: [{ id: "s", team_id: "t", cancelled_at: null }],
  athletes: [{ id: "p", active: true }],
  attendance: [{ session_id: "s", athlete_id: "p", state }],
});
const setup = () => ({
  active: vi.fn(() => true),
  online: vi.fn(() => true),
  read: vi.fn(async () => snapshot("attended")),
  write: vi.fn(async () => {}),
});
const save = (io: ReturnType<typeof setup>, retry = true) =>
  submitAttendance(action, "not_marked", retry, io);

it("does not queue or send an offline mark", async () => {
  const io = setup();
  io.online.mockReturnValue(false);
  expect(await save(io, false)).toBe("offline");
  io.online.mockReturnValue(true);
  expect(io.write).not.toHaveBeenCalled();
  expect(io.read).not.toHaveBeenCalled();
});
it("confirms a committed write even after the response is lost", async () => {
  const io = setup();
  io.write.mockRejectedValue(new Error("timeout"));
  expect(await save(io, false)).toBe(true);
  expect(io.write).toHaveBeenCalledTimes(1);
  expect(io.read).toHaveBeenCalledTimes(1);
});
it("never repeats a mark already visible on the server", async () => {
  const io = setup();
  expect(await save(io)).toBe(true);
  expect(io.write).not.toHaveBeenCalled();
});
it("stops if a colleague already recorded another result", async () => {
  const io = setup();
  io.read.mockResolvedValue(snapshot("absent"));
  expect(await save(io)).toBe("changed");
  expect(io.write).not.toHaveBeenCalled();
});
it("requires a current staff view with the correct active player and session", async () => {
  for (const patch of [
    { staff: false },
    { denied: true },
    { teamId: "other" },
    { sessions: [] },
    { sessions: [{ id: "s", team_id: "t", cancelled_at: "now" }] },
    { athletes: [{ id: "p", active: false }] },
    { athletes: [{ id: "other", active: true }] },
  ]) {
    const s = { ...snapshot("not_marked"), ...patch };
    expect(recorded(s, action)).toBeNull();
  }
  expect(recorded(snapshot("unknown"), action)).toBeNull();
  expect(recorded({ ...snapshot("attended"), attendance: [] }, action)).toBe("not_marked");
});
it("fails closed when the server cannot be checked", async () => {
  const io = setup();
  io.read.mockRejectedValue(new Error("timeout"));
  expect(await save(io)).toBe("unconfirmed");
  expect(io.write).not.toHaveBeenCalled();
  expect(await save(io, false)).toBe("unconfirmed");
  expect(io.write).toHaveBeenCalledTimes(1);
});
it("does not write after a context switch or disconnection during a read", async () => {
  for (const guard of ["active", "online"] as const) {
    const io = setup();
    io[guard].mockReturnValueOnce(true).mockReturnValue(false);
    io.read.mockResolvedValue(snapshot("not_marked"));
    expect(await save(io)).toBe(guard === "active" ? "changed" : "offline");
    expect(io.write).not.toHaveBeenCalled();
  }
});
it("checks before and after exactly one explicit retry", async () => {
  const io = setup();
  io.read.mockResolvedValueOnce(snapshot("not_marked"));
  expect(await save(io)).toBe(true);
  expect(io.write).toHaveBeenCalledTimes(1);
  expect(io.read).toHaveBeenCalledTimes(2);
  expect(io.read.mock.invocationCallOrder[0]).toBeLessThan(io.write.mock.invocationCallOrder[0]!);
  expect(io.read.mock.invocationCallOrder[1]).toBeGreaterThan(
    io.write.mock.invocationCallOrder[0]!,
  );
});
it("retains reason and participation requirements", async () => {
  for (const [reason, code] of [
    ["reason", "correctionReasonNeeded"],
    ["participation", "participationNeeded"],
  ] as const) {
    const io = setup();
    io.write.mockRejectedValue(new Error(reason));
    expect(await save(io, false)).toBe(code);
    expect(io.read).not.toHaveBeenCalled();
  }
});
it("aborts slow requests even if transport never settles", async () => {
  vi.useFakeTimers();
  try {
    const onAbort = vi.fn();
    const check = expect(
      bounded((signal) => {
        signal.addEventListener("abort", onAbort);
        return new Promise(() => {});
      }, 100),
    ).rejects.toThrow("timeout");
    await vi.advanceTimersByTimeAsync(100);
    await check;
    expect(onAbort).toHaveBeenCalledTimes(1);
  } finally {
    vi.useRealTimers();
  }
});

it("compares the app with its public version without user credentials", async () => {
  const doc = JSON.parse(readFileSync("public/manifest.webmanifest", "utf8"));
  const signal = new AbortController().signal;
  const get = vi.fn().mockResolvedValueOnce(Response.json(doc))
    .mockResolvedValueOnce(Response.json({ short_name: "NEXT TOUCH" }))
    .mockResolvedValueOnce(Response.json({ ...doc, next_touch_version: "x.y" }))
    .mockResolvedValueOnce(Response.json({ ...doc, next_touch_version: "3.10.1" }))
    .mockResolvedValueOnce(Response.json({ short_name: "Other" }))
    .mockResolvedValueOnce(new Response(null, { status: 404 }));
  vi.stubGlobal("fetch", get);
  try {
    expect(await checkSite(signal)).toEqual({ version: currentVersion });
    expect(get).toHaveBeenCalledWith("/manifest.webmanifest", {
      signal, credentials: "omit", cache: "no-store", redirect: "error",
    });
    expect(await checkSite(signal)).toEqual({ version: null });
    expect(await checkSite(signal)).toEqual({ version: null });
    expect(await checkSite(signal)).toEqual({ version: "3.10.1" });
    expect(await checkSite(signal)).toBeNull();
    expect(await checkSite(signal)).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});
