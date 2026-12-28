import { groupsByCount } from "./court-planner";
import { logisticsSchema, newBlock, type CourtBlock, type Logistics } from "./court-model";
import { quickCopy } from "./quick-court-copy";

export type QuickInput = {
  minutes: number;
  participants: number;
  logistics: Logistics;
  level: "start" | "mixed" | "challenge";
  net: boolean;
  locale: keyof typeof quickCopy;
};

// Local template for the staff editor, never a reviewed catalog version.
export function quickCourt({
  minutes,
  participants: n,
  logistics,
  level,
  net,
  locale,
}: QuickInput) {
  const t = quickCopy[locale];
  if (!Number.isInteger(minutes) || minutes < 30 || minutes > 90) return { error: t.time } as const;
  if (!Number.isInteger(n) || n < 4 || n > 16) return { error: t.count } as const;
  if (!logisticsSchema.safeParse(logistics).success || !logistics.staff || !logistics.courts)
    return { error: t.space } as const;
  const minimum = Math.ceil(n / 4);
  if (logistics.balls < minimum) return { error: t.short + " " + minimum } as const;
  const groups = groupsByCount(n, Math.min(logistics.balls, Math.floor(n / 2)));
  const teams = groupsByCount(n, 2);
  const onCourt = Math.min(...teams, 6);
  const warm = Math.round(minutes * 0.15);
  const close = minutes >= 45 ? 4 : 2;
  const water = minutes < 60 ? 2 : 3;
  const transition = minutes < 45 ? 1 : 2;
  const free = minutes - warm - close - 2 * water - 2 * transition;
  const control = Math.round(free * 0.3);
  const connect = Math.round(free * 0.32);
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
  let start = 0;
  return {
    groups,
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
