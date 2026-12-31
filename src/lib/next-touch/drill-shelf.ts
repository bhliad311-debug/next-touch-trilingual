import {
  reviewState,
  textFor,
  type CatalogEntry,
  type CatalogLocale,
  type VersionRow,
  type ReviewRow,
  type Attributes,
} from "./exercise-model";
import { checkExercise } from "./court-planner";
import { totalMinutes, logisticsSchema, type CourtBlock, type Logistics } from "./court-model";

export const focuses = ["receive", "set", "serve", "move", "play"] as const;
const tri = (he: string, en: string, ru: string) => ({ he, en, ru });
export const copy = {
  receive: tri("קבלה", "Reception", "Приём"),
  set: tri("מסירה עילית", "Setting", "Пас сверху"),
  serve: tri("הגשה", "Serving", "Подача"),
  move: tri("תנועה", "Footwork", "Перемещение"),
  play: tri("משחק קבוצתי", "Team play", "Командная игра"),
  ball: tri("כדור", "Ball", "Мяч"),
  net: tri("רשת", "Net", "Сетка"),
  cones: tri("קונוסים", "Cones", "Конусы"),
  targets: tri("מטרות", "Targets", "Мишени"),
  wall: tri("קיר", "Wall", "Стена"),
  mat: tri("מזרן", "Mat", "Мат"),
  bench: tri("ספסל", "Bench", "Скамья"),
  band: tri("גומייה", "Band", "Лента"),
  open: tri(
    "תכנון אימון עם התרגיל",
    "Plan a session with this drill",
    "Создать тренировку с упражнением",
  ),
  add: tri("הוספה לטיוטה", "Add to draft", "В черновик"),
  added: tri("נוסף לטיוטה", "Added to draft", "В черновике"),
  full: tri("אין מקום לתרגיל נוסף", "Block limit reached", "Достигнут лимит блоков"),
  invalid: tri(
    "יש לבדוק את מספר המשתתפים, משך האימון והציוד",
    "Check attendance, duration and equipment",
    "Проверьте число игроков, время и инвентарь",
  ),
  more: tri("כל התרגילים", "All drills", "Все упражнения"),
  after: tri("זמן מתוכנן אחרי הוספה", "Planned time after adding", "Время после добавления"),
  over: tri("חריגה מהזמן שתוכנן", "Over planned time", "Превышение времени"),
  label: tri(
    "הוספת תרגיל מהספרייה",
    "Add a drill from the library",
    "Добавить упражнение из библиотеки",
  ),
  unavailable: tri(
    "הגרסה אינה זמינה בשפה הנוכחית או שאין אליה גישה.",
    "This version is unavailable in this language or account.",
    "Версия недоступна на этом языке или для этой учётной записи.",
  ),
  sample: tri("דוגמה · קבלה בשלישייה", "Example · Receive in threes", "Пример · Приём в тройках"),
  sequence: tri("מסלול התרגיל", "Drill sequence", "Ход упражнения"),
  next: tri("שלב", "Step", "Этап"),
};
export type Facets = {
  goal: (typeof focuses)[number] | "all";
  kit: Attributes["equipmentTags"][number] | "all";
  group: Attributes["grouping"] | "all";
};
export const clearFacets: Facets = { goal: "all", kit: "all", group: "all" };
// Goals are discovery hints based on existing multilingual text, never stored as catalog metadata.
const hints = {
  receive: /קבל|אמה|אמות|שלי|при[её]м|мой|receiv|reception|forearm|calling .mine/i,
  set: /עילית|מעל המצח|верхн|над лбом|overhead|setting|forehead/i,
  serve: /הגשה|подач|serv(e|ing)/i,
  move: /לזוז|תנוע|מוכנות|смест|стойк|move|footwork|ready position/i,
  play: /נגד|מעגל|שיתופי|פנוי|игра|свободн|круг|cooperative|placement|[0-9] v [0-9]|team play/i,
};
export function matches(v: VersionRow, f: Facets) {
  const a = v.attributes;
  if (f.kit !== "all" && !a.equipmentTags.includes(f.kit)) return false;
  if (f.group !== "all" && a.grouping !== f.group) return false;
  return (
    f.goal === "all" ||
    Object.values(v.texts).some(
      (t) => t && hints[f.goal as keyof typeof hints].test(t.title + " " + t.objective),
    )
  );
}
export function choices(
  entries: CatalogEntry[],
  l: CatalogLocale,
  reviews: ReviewRow[],
  preferred?: string,
) {
  return entries
    .filter((e) => e.exercise.domain === "court")
    .flatMap((e) => {
      const local = e.versions.filter((v) => v.texts[l]);
      const v =
        local.find((v) => v.id === preferred) ??
        local.find((v) => reviewState(v, l, reviews) === "approved") ??
        local.find((v) => reviewState(v, l, reviews) === "draft");
      if (!v) return [];
      const state = reviewState(v, l, reviews);
      return state === "approved" || state === "draft" ? [{ v, state, text: textFor(v, l)! }] : [];
    });
}
export type DraftContext = {
  blocks: CourtBlock[];
  participants: number;
  minutes: number;
  logistics: Logistics;
};
function slot(blocks: CourtBlock[]) {
  // Only reuse the untouched default placeholder. Never overwrite edits.
  return blocks.findIndex(
    (b) =>
      b.kind === "exercise" &&
      b.minutes === 10 &&
      !b.catalogRef &&
      !b.exerciseVersionId &&
      !b.diagram &&
      !b.groups &&
      ![b.name, b.setup, b.instructions, b.cue, b.easier, b.harder].some(Boolean),
  );
}
export function insertDrill(blocks: CourtBlock[], block: CourtBlock) {
  const at = slot(blocks);
  if (at >= 0) return blocks.map((b, i) => (i === at ? { ...block, id: b.id } : b));
  if (blocks.length >= 40) return blocks;
  const target = blocks.reduce((last, b, i) => (b.kind === "exercise" ? i : last), -1);
  const i =
    target < 0
      ? blocks.at(-1)?.kind === "closing"
        ? blocks.length - 1
        : blocks.length
      : target + 1;
  return [...blocks.slice(0, i), block, ...blocks.slice(i)];
}
export function preview(v: VersionRow, ctx: DraftContext) {
  const { blocks, participants, minutes, logistics } = ctx;
  if (
    !Number.isInteger(participants) ||
    participants < 1 ||
    participants > 100 ||
    participants > v.attributes.groupMax ||
    !Number.isInteger(minutes) ||
    minutes < 1 ||
    minutes > 240 ||
    !logisticsSchema.safeParse(logistics).success
  )
    return { error: "invalid" } as const;
  const idx = slot(blocks);
  if (idx < 0 && blocks.length >= 40) return { error: "full" } as const;
  const plan = checkExercise(
    { key: v.id, title: "", attributes: v.attributes },
    0,
    participants,
    logistics,
  );
  return {
    ...plan,
    total: totalMinutes(blocks) - (idx < 0 ? 0 : 10) + v.attributes.minutes,
  } as const;
}
