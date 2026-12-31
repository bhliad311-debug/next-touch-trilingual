import { it, expect, afterEach, vi } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { AcademyJourney } from "@/components/next-touch/academy-journey";
import { course, companion, roles, coordinate } from "@/lib/next-touch/academy-journey";
import { zonesFor } from "@/lib/next-touch/development-hub";
afterEach(cleanup);
const solutions = {
  outside: [4, 4, 5],
  opposite: [2, 2, 5],
  middle: [2, 3, 3],
  libero: [5, 3, 6],
  setter: [5, 4, 3],
};
for (const locale of ["he", "en", "ru"] as const)
  for (const role of roles) {
    it(
      locale + " " + role + " keeps both court orientations, retries and connects all stages",
      () => {
        const { container } = render(<AcademyJourney locale={locale} steps={[]} open={vi.fn()} />);
        const el = (selector: string) => container.querySelector(selector)!;
        fireEvent.change(el("select"), { target: { value: role } });
        expect(course(role, 2, locale).map((c) => c.target)).toEqual(solutions[role]);
        for (const stage of [0, 1, 2, 3] as const) {
          const list = course(role, stage, locale);
          for (const [n, cue] of list.entries()) {
            expect(el("h3").textContent).toBe(cue.question);
            expect(el(".aj-board").getAttribute("dir")).toBe("ltr");
            expect(
              Array.from(container.querySelectorAll("[data-zone]"), (x) => Number(x.textContent)),
            ).toEqual(cue.side === "own" ? [4, 3, 2, 5, 6, 1] : [1, 6, 5, 2, 3, 4]);
            expect(coordinate(cue).y < 132).toBe(cue.side === "far");
            const wrong = zonesFor(cue.side).find((z) => z !== cue.target)!;
            const press = (z: number) => fireEvent.click(el('[data-zone="' + z + '"]'));
            press(wrong);
            expect(el("[data-result=no]")).toBeTruthy();
            expect(el(".aj-actions button")).toBeNull();
            press(cue.target);
            press(wrong);
            expect(el("[data-result=yes]").textContent).toBe(String(cue.target));
            expect(!!el(".aj-trace")).toBe(stage >= 2);
            if (stage === 3) expect(el("[data-explanation]").textContent).toBe(cue.reason);
            if (stage === 3 && n === list.length - 1) expect(el(".aj-actions button")).toBeTruthy();
            fireEvent.click(el(".aj-actions button"));
          }
        }
        expect(el("h3").textContent).toBe(course(role, 3, locale)[0]!.question);
        expect(el(".aj-lesson")).toBeNull();
      },
    );
  }
it("resets when changing role and uses only related approved visible lessons", () => {
  const make = (slug: string, state: string) => ({
    row: { item: { slug }, state, text: { title: slug } },
    review: false,
    done: false,
  });
  const steps = [
    make("first_rally", "draft"),
    make("roles", "approved"),
    make("attack_foundations", "approved"),
  ];
  const open = vi.fn();
  const { container } = render(<AcademyJourney locale="en" steps={steps} open={open} />);
  fireEvent.click(container.querySelector('[data-zone="4"]')!);
  fireEvent.change(container.querySelector("select")!, { target: { value: "middle" } });
  expect(container.querySelector("[data-result]")).toBeNull();
  fireEvent.click(container.querySelector(".aj-lesson")!);
  expect(open).toHaveBeenCalledWith("roles");
  expect(companion(steps, "outside", 2)).toBe(steps[2]);
  expect(companion(steps.slice(0, 1), "outside", 0)).toBeUndefined();
});
