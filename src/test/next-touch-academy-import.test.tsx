import { it, expect, vi, afterEach } from "vitest";
import { cleanup, render, screen, fireEvent, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
const h = vi.hoisted(() => ({ save: vi.fn() }));
vi.mock("@tanstack/react-start", () => ({ useServerFn: (f: unknown) => f }));
vi.mock("@/components/next-touch/locale-provider", () => ({ useLocale: () => ({ locale: "he" }) }));
vi.mock("@/components/next-touch/auth-provider", () => ({
  useAuth: () => ({ user: { id: "author" } }),
}));
vi.mock("@/lib/next-touch/academy-drafts.functions", () => ({ saveAcademyDraft: h.save }));
import { AcademyDraftImport } from "@/components/next-touch/academy-draft-import";
afterEach(cleanup);
it("only offers absent drafts, sends the slug, and blocks duplicate clicks", async () => {
  let finish: () => void = () => {};
  h.save.mockReturnValue(
    new Promise((resolve) => {
      finish = () => resolve({ id: "synthetic" });
    }),
  );
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AcademyDraftImport existing={["first_rally"]} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("הוספת טיוטות יסוד"));
  expect((screen.getByRole("button", { name: "כבר קיים" }) as HTMLButtonElement).disabled).toBe(
    true,
  );
  const buttons = screen.getAllByRole("button", { name: "שמירת טיוטה" });
  fireEvent.click(buttons[0]!);
  fireEvent.click(buttons[0]!);
  expect(h.save).toHaveBeenCalledTimes(1);
  expect(h.save).toHaveBeenCalledWith({ data: { slug: "rotation_basics" } });
  finish();
  await waitFor(() => expect(screen.getByRole("status").textContent).toContain("נשמרה"));
});
it("stops on failure, resumes only missing lessons and does not submit completed ones again", async () => {
  h.save
    .mockReset()
    .mockResolvedValue({ id: "saved" })
    .mockResolvedValueOnce({ id: "first" })
    .mockRejectedValueOnce(new Error("offline"));
  render(
    <QueryClientProvider client={new QueryClient()}>
      <AcademyDraftImport existing={["roles"]} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("הוספת טיוטות יסוד"));
  const batch = screen.getByTestId("academy-save-all") as HTMLButtonElement;
  fireEvent.click(batch);
  fireEvent.click(batch);
  await screen.findByRole("alert");
  expect(h.save.mock.calls.map(([v]) => v.data.slug)).toEqual(["first_rally", "rotation_basics"]);
  fireEvent.click(batch);
  await waitFor(() => expect(screen.getAllByText("כבר קיים")).toHaveLength(5));
  expect(h.save.mock.calls.map(([v]) => v.data.slug)).toEqual([
    "first_rally",
    "rotation_basics",
    "rotation_basics",
    "serve_receive",
    "attack_foundations",
  ]);
  expect(batch.disabled).toBe(true);
});
it("does not continue a batch after leaving the account", async () => {
  let finish: () => void = () => {};
  h.save.mockReset().mockReturnValue(
    new Promise((resolve) => {
      finish = () => resolve({ id: "synthetic" });
    }),
  );
  const view = render(
    <QueryClientProvider client={new QueryClient()}>
      <AcademyDraftImport existing={[]} />
    </QueryClientProvider>,
  );
  fireEvent.click(screen.getByText("הוספת טיוטות יסוד"));
  fireEvent.click(screen.getByTestId("academy-save-all"));
  view.unmount();
  finish();
  await new Promise((resolve) => setTimeout(resolve, 0));
  expect(h.save).toHaveBeenCalledTimes(1);
});
