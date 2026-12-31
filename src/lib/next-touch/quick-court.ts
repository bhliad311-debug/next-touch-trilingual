import { groupsByCount } from "./court-planner";
import { logisticsSchema, newBlock, type CourtBlock, type Logistics } from "./court-model";
import { focusCopy, coachWords as words, type Goal, type Balance } from "./session-focus";
import type { quickCopy } from "./quick-court-copy";

export type QuickInput = {
  goal?: Goal;
  balance?: Balance;
  minutes: number;
  participants: number;
  logistics: Logistics;
  level: "start" | "mixed" | "challenge";
  net: boolean;
  locale: keyof typeof quickCopy;
};

// Local template for the staff editor, never a reviewed catalog version.
export function quickCourt({
  goal = "rally",
  balance = "balanced",
  minutes,
  participants: n,
  logistics,
  level,
  net,
  locale,
}: QuickInput) {
  const t = focusCopy(goal, locale);
  if (!Number.isInteger(minutes) || minutes < 30 || minutes > 90) return { error: t.time } as const;
  if (!Number.isInteger(n) || n < 4 || n > 16) return { error: t.count } as const;
  if (!logisticsSchema.safeParse(logistics).success || !logistics.staff || !logistics.courts)
    return { error: t.space } as const;
  const minimum = Math.ceil(n / 4);
  if (logistics.balls < minimum) return { error: t.short + " " + minimum } as const;
  const groups = groupsByCount(n, Math.min(logistics.balls, Math.max(2, Math.round(n / 3)), 4));
  const teams = groupsByCount(n, 2);
  const onCourt = Math.min(...teams, 6);
  const warm = Math.round(minutes * 0.15);
  const close = minutes >= 45 ? 4 : 2;
  const water = minutes < 60 ? 2 : 3;
  const transition = minutes < 45 ? 1 : 2;
  const free = minutes - warm - close - 2 * water - 2 * transition;
  const share = { technique: [0.43, 0.32], balanced: [0.3, 0.32], play: [0.24, 0.24] } as const;
  const control = Math.round(free * share[balance][0]);
  const connect = Math.round(free * share[balance][1]);
  const play = free - control - connect;
  function drill(
    name: string,
    duration: number,
    group: number[],
    task: string,
    cue: string,
    easy: string,
    hard: string,
  ) {
    const variant = level === "start" ? easy : level === "challenge" ? hard : t.mixedTip;
    return {
      kind: "exercise" as const,
      minutes: duration,
      groups: group,
      name,
      setup:
        t.group +
        " " +
        group.join(" + ") +
        ". " +
        (name === t.warm ? t.noBall : group === groups ? t.ball : t.side),
      instructions: task + " " + variant,
      cue,
      easier: easy,
      harder: hard,
    };
  }
  const row = (kind: "transition" | "closing" | "water", name: string, minutes: number) => ({
    kind,
    name,
    minutes,
  });
  const game = net
    ? drill(
        t.game,
        play,
        teams,
        onCourt + " × " + onCourt + ". " + t.gameTask + " " + (n > onCourt * 2 ? t.rotate : ""),
        t.gameCue,
        t.gameEasy,
        t.gameHard,
      )
    : drill(t.noNet, play, groups, t.noTask, t.gameCue, t.noEasy, t.noHard);
  const blocks = [
    drill(t.warm, warm, groups, t.warmTask, t.warmCue, t.warmEasy, t.warmHard),
    row("transition", t.change, transition),
    drill(t.control, control, groups, t.controlTask, t.controlCue, t.controlEasy, t.controlHard),
    row("water", t.drink, water),
    drill(t.link, connect, groups, t.linkTask, t.linkCue, t.linkEasy, t.linkHard),
    row("water", t.drink, water),
    row("transition", t.change, transition),
    game,
    row("closing", t.close, close),
  ];
  // Numbered groups are local to the drill, never roster identifiers.
  const staff = Math.min(logistics.staff, groups.length);
  const waves = Math.ceil(groups.length / staff);
  const startOfLink = warm + transition + control + water;
  const windows = Array.from({ length: waves }, (_, wave) => ({
    from: startOfLink + Math.floor((wave * connect) / waves),
    to: startOfLink + Math.floor(((wave + 1) * connect) / waves),
    assignments: groups
      .slice(wave * staff, (wave + 1) * staff)
      .map((_, coach) => ({ coach: coach + 1, group: wave * staff + coach + 1 })),
  }));
  const observation = words.observe[locale] + " · " + t.metric;
  const schedule = windows
    .map(
      (w) =>
        w.from +
        "–" +
        w.to +
        " · " +
        w.assignments
          .map(
            (a) =>
              words.coach[locale] + " " + a.coach + " → " + words.group[locale] + " " + a.group,
          )
          .join(", "),
    )
    .join("\n");
  const linkBlock = blocks[4]!;
  if ("instructions" in linkBlock) {
    linkBlock.setup += " " + words.switch[locale] + "\n" + words.key[locale] + "\n" + schedule;
    linkBlock.cue += " " + observation;
  }
  let start = 0;
  return {
    groups,
    windows,
    observation,
    control,
    connect,
    play,
    staff,
    blocks,
    timeline: blocks.map((b) => {
      const from = start;
      start += b.minutes;
      return { ...b, from, to: start };
    }),
  } as const;
}
export function editableBlocks(result: ReturnType<typeof quickCourt>): CourtBlock[] {
  if (!result.blocks) return [];
  return result.blocks.map((b) => ({ ...newBlock(b.kind), ...b }));
}
