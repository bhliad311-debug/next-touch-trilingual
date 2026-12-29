import { describe, it, expect } from "vitest";
import { render, within } from "@testing-library/react";
import { CompareRow, RallyRun } from "@/components/next-touch/arena";

const point = (n: number) => ({
  id: String(n),
  sequence: n,
  kind: "rally",
  set_id: "one",
  winner_side: n % 2,
  voided_at: null,
});
describe("match displays use saved events", () => {
  it("uses the latest ten in sequence, excluding voided, other sets and non-scoring events", () => {
    const events = [
      ...Array.from({ length: 11 }, (_, i) => point(i)),
      { ...point(11), kind: "timeout" },
      { ...point(12), set_id: "two" },
      { ...point(13), voided_at: "now" },
      { ...point(14), winner_side: null },
    ].reverse();
    const { container } = render(<RallyRun locale="he" setId="one" events={events} />);
    expect(
      within(container)
        .getAllByRole("listitem")
        .map((e) => e.textContent)
        .join(""),
    ).toBe("BABABABABA");
    expect(events[0]?.sequence).toBe(14);
  });
  it("represents an empty set without invented points", () => {
    const { container } = render(<RallyRun locale="en" setId="two" events={[point(0)]} />);
    expect(within(container).queryByRole("list")).toBeNull();
    expect(container.textContent).toContain("first point");
  });
  it("preserves the A and B order and scales a pair without division by zero", () => {
    const { container, rerender } = render(<CompareRow name="אס" a={0} b={0} />);
    const widths = () => Array.from(container.querySelectorAll("i"), (el) => el.style.width);
    expect(widths()).toEqual(["0%", "0%"]);
    rerender(<CompareRow name="אס" a={2} b={4} />);
    expect(within(container).getByRole("row").dir).toBe("ltr");
    expect(widths()).toEqual(["50%", "100%"]);
    rerender(<CompareRow name="אס" a={2} b={4} scale={8} />);
    expect(widths()).toEqual(["25%", "50%"]);
  });
});
