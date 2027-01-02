import { beforeEach, afterEach, it, expect, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { useRef } from "react";
import { FilmLab } from "@/components/next-touch/film-lab";
import { angle, timeLabel, canCompare } from "@/lib/next-touch/film-lab";
import { loadClip } from "@/lib/next-touch/media-playback";
vi.mock("@/lib/next-touch/media-playback", () => ({ loadClip: vi.fn() }));
vi.mock("@/components/next-touch/locale-provider", () => ({ useLocale: () => ({ locale: "en" }) }));
const options = [
  { id: "clip-2", title: "Serve B" },
  { id: "clip-3", title: "Serve C" },
];
function Lab({ items = options }: { items?: typeof options }) {
  const ref = useRef<HTMLVideoElement>(null);
  return <FilmLab url="blob:first" player={ref} onError={vi.fn()} options={items} />;
}
beforeEach(() => {
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.resetAllMocks();
  vi.unstubAllGlobals();
});
it("measures in the actual image plane and refuses a zero length arm", () => {
  const p = [
    { x: 0, y: 0 },
    { x: 0.5, y: 0.5 },
    { x: 1, y: 0 },
  ];
  expect(angle(p, 1)).toBe(90);
  expect(angle(p, 2)).toBe(127);
  expect(angle(p, 0.5)).toBe(53);
  expect(
    angle(
      [
        { x: 0, y: 0 },
        { x: 0, y: 0 },
        { x: 1, y: 1 },
      ],
      2,
    ),
  ).toBeNull();
  expect(angle([], 1)).toBeNull();
  expect(timeLabel(59.9999)).toBe("1:00.000");
});
it("only compares available distinct clips within one team or the private library", () => {
  const a = { id: "1", context: "team", team_id: "t", status: "available", deleted_at: null },
    b = { ...a, id: "2" };
  expect(canCompare(a, b)).toBe(true);
  for (const item of [
    a,
    { ...b, team_id: "u" },
    { ...b, deleted_at: "today" },
    { ...b, status: "rejected" },
    { ...b, context: "adult_private" },
  ])
    expect(canCompare(a, item)).toBe(false);
  const x = { ...b, context: "adult_private", team_id: null };
  expect(canCompare(x, { ...x, id: "3" })).toBe(true);
});
it("requests the second clip only on demand and keeps A if B is refused", async () => {
  vi.mocked(loadClip).mockRejectedValueOnce(new Error("denied"));
  render(<Lab />);
  expect(loadClip).not.toHaveBeenCalled();
  fireEvent.change(screen.getByRole("combobox"), { target: { value: "clip-2" } });
  expect(await screen.findByRole("alert")).toHaveTextContent("Cannot play");
  expect(loadClip).toHaveBeenCalledWith("clip-2");
  expect(document.querySelectorAll("video")).toHaveLength(1);
  expect(document.querySelector("video")).toHaveAttribute("src", "blob:first");
});
it("releases stale results and unmounts a video that loses eligibility", async () => {
  const drop = vi.fn();
  vi.stubGlobal("URL", { revokeObjectURL: drop });
  let finish!: (s: string) => void;
  vi.mocked(loadClip)
    .mockImplementationOnce(
      () =>
        new Promise<string>((resolve) => {
          finish = resolve;
        }),
    )
    .mockResolvedValueOnce("blob:third");
  const { rerender } = render(<Lab />);
  const pick = screen.getByRole("combobox");
  fireEvent.change(pick, { target: { value: "clip-2" } });
  fireEvent.change(pick, { target: { value: "clip-3" } });
  await waitFor(() =>
    expect(screen.getByTestId("lab-B").querySelector("video")).toHaveAttribute("src", "blob:third"),
  );
  await act(async () => finish("blob:stale"));
  expect(drop).toHaveBeenCalledWith("blob:stale");
  expect(screen.getByTestId("lab-B").querySelector("video")).toHaveAttribute("src", "blob:third");
  rerender(<Lab items={[]} />);
  expect(screen.queryByTestId("lab-B")).toBeNull();
  expect(drop).toHaveBeenCalledWith("blob:third");
  rerender(<Lab />);
  expect(loadClip).toHaveBeenCalledTimes(2);
});
