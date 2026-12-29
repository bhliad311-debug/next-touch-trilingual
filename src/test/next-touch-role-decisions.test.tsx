import { it, expect, afterEach } from "vitest";
import { render, fireEvent, cleanup } from "@testing-library/react";
import { RoleDecisions } from "@/components/next-touch/role-decisions";
afterEach(cleanup);
const cases = { outside: 0, opposite: 1, setter: 1, middle: 0, libero: 0 } as const;
for (const locale of ["he", "en", "ru"] as const) {
  for (const track of Object.keys(cases) as (keyof typeof cases)[]) {
    it(
      locale + " " + track + " contrasts two reads, protects first choice and switches sides",
      () => {
        const { container } = render(<RoleDecisions locale={locale} track={track} />);
        const click = (s: string) => fireEvent.click(container.querySelector(s)!);
        click("summary");
        const pick = (i: number) => click('[data-option="' + i + '"]');
        const next = () => click("button:not([data-option])");
        const right = cases[track];
        const clue = () => container.querySelector<SVGSVGElement>("svg[role=img]")?.getAttribute("aria-label");
        const start = clue();
        expect(start).toBeTruthy();
        expect(container.querySelector<SVGSVGElement>("svg[role=img]")?.style.direction).toBe("ltr");
        pick(1 - right);
        expect(container.querySelector('[data-option="0"]')).toBeDisabled();
        next();
        expect(clue()).toBe(start);
        pick(right);
        next();
        expect(clue()).not.toBe(start);
        pick(1 - right);
        expect(container.querySelector("[aria-live]")).toHaveTextContent("1 / 2");
        next();
        expect(clue()).not.toBe(start);
        pick(1 - right);
        next();
        pick(right);
        expect(container.querySelector("[aria-live]")).toHaveTextContent("2 / 2");
      },
    );
  }
}
