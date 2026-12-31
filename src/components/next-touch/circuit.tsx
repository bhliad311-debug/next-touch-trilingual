import { useState } from "react";
import { Repeat2, CheckCircle2, ChevronDown } from "lucide-react";
import type { CourtBlock } from "@/lib/next-touch/court-model";
import { circuit, incompatible } from "@/lib/next-touch/circuit";
import { useLocale } from "./locale-provider";
import "./circuit.css";

const words = {
  he: [
    "סבב תחנות",
    "בחרו 2–4 תרגילים מהמערך. המספרים מייצגים מקומות בקבוצה, ללא שמות.",
    "דקות בתחנה",
    "דקות מעבר",
    "סבב",
    "הבא",
    "הקודם",
    "בדקו שטח, ציוד וצוות לכל התחנות במקביל. הלוח זמני ואינו משנה את זמני המערך או את שעון האימון.",
    "נדרשת התאמה למספר המשתתפים בתחנה.",
    "סך הכול כולל מעברים",
    "משך הסבב הכולל חורג מזמן האימון",
    "נדרש לפחות משתתף אחד לכל תחנה.",
    "סיום",
    "מהתחלה",
    "הוסיפו שני תרגילים עם שם מהספרייה או מהעורך כדי לתכנן מעבר בין תחנות.",
  ],
  en: [
    "Station rotation",
    "Pick 2–4 drills from the plan. Numbers are anonymous group slots.",
    "Minutes at station",
    "Transfer minutes",
    "Round",
    "Next",
    "Back",
    "Check space, equipment and staff for all stations running together. This temporary board does not change the plan or clock.",
    "Adjust the number of players at this station.",
    "Total with transfers",
    "Circuit exceeds practice time",
    "At least one player per station required.",
    "Finish",
    "Restart",
    "Add two named drills from the library or editor to plan a circuit.",
  ],
  ru: [
    "Работа по станциям",
    "Выберите 2–4 упражнения из плана. Номера обозначают места в группах без имён.",
    "Минуты на станции",
    "Минуты перехода",
    "Раунд",
    "Далее",
    "Назад",
    "Проверьте место, инвентарь и тренеров для одновременной работы. Временная схема не меняет план и таймер.",
    "Измените число игроков на станции.",
    "Всего с переходами",
    "Тренировка короче этого цикла",
    "На каждой станции нужен хотя бы один игрок.",
    "Завершить",
    "Заново",
    "Добавьте два упражнения с названием из библиотеки или редактора.",
  ],
};
export function Circuit({
  blocks,
  participants,
  minutes,
}: {
  blocks: CourtBlock[];
  participants: number;
  minutes: number;
}) {
  const options = blocks.filter((b) => b.kind === "exercise" && b.name.trim());
  return (
    <Stations
      key={JSON.stringify([participants, options.map((o) => o.id)])}
      options={options}
      count={participants}
      minutes={minutes}
    />
  );
}
function Stations({
  options,
  count,
  minutes,
}: {
  options: CourtBlock[];
  count: number;
  minutes: number;
}) {
  const { locale: l } = useLocale(),
    w = words[l];
  const [ids, select] = useState<string[]>([]),
    [work, setWork] = useState(4),
    [transfer, setTransfer] = useState(1),
    [r, step] = useState(0);
  const chosen = options.filter((b) => ids.includes(b.id));
  const result = circuit(count, chosen.length, work, transfer);
  const round = result?.rounds[r];
  return (
    <details className="nt341 nt341-stations">
      <summary>
        <Repeat2 aria-hidden />
        {w[0]}
        <ChevronDown aria-hidden />
      </summary>
      <div className="nt341-content">
        <p>{options.length < 2 ? w[14] : w[1]}</p>
        {options.length >= 2 && (
          <>
            <div className="nt341-options">
              {options.map((b, i) => (
                <button
                  type="button"
                  key={b.id}
                  aria-pressed={ids.includes(b.id)}
                  disabled={ids.length === 4 && !ids.includes(b.id)}
                  onClick={() => {
                    step(0);
                    select(ids.includes(b.id) ? ids.filter((id) => id !== b.id) : [...ids, b.id]);
                  }}
                >
                  {i + 1} · {b.name}
                </button>
              ))}
            </div>
            <div className="nt341-pair">
              {[work, transfer].map((v, i) => (
                <label key={i}>
                  {w[i + 2]}
                  <select
                    value={v}
                    onChange={(e) => {
                      step(0);
                      (i ? setTransfer : setWork)(Number(e.target.value));
                    }}
                  >
                    {Array.from({ length: i ? 6 : 30 }, (_, j) => (i ? j : j + 1)).map((n) => (
                      <option key={n} value={n}>
                        {n}′
                      </option>
                    ))}
                  </select>
                </label>
              ))}
            </div>
            {ids.length >= 2 && !result && <p role="alert">{w[11]}</p>}
            {result && (
              <>
                <div className="nt341-hero" aria-live="polite">
                  <div className="nt341-row">
                    <strong>
                      {round ? w[4] : w[12]}{" "}
                      <bdi>
                        {Math.min(r + 1, ids.length)} / {ids.length}
                      </bdi>
                    </strong>
                    <bdi dir="ltr">{round ? round.from + "′ – " + round.to + "′" : "✓"}</bdi>
                  </div>
                  {round?.slots.map((g, i) => (
                    <div key={i} className="nt341-slot">
                      <bdi data-group={g.letter}>{g.letter}</bdi>
                      <div>
                        <b>
                          {i + 1} · {chosen[i]!.name}
                        </b>
                        {incompatible(chosen[i]!, g.size) && <p role="alert">{w[8]}</p>}
                      </div>
                      <bdi dir="ltr">
                        #{g.from}
                        {g.to !== g.from ? "–" + g.to : ""}
                      </bdi>
                    </div>
                  ))}
                  {!round && <CheckCircle2 size={36} aria-label={w[12]} />}
                  <small>
                    {w[9]} · {result.total}′
                  </small>
                </div>
                {result.total > minutes && <p role="alert">{w[10]}</p>}
                <div className="nt341-pair">
                  <button type="button" disabled={!r} onClick={() => step(r - 1)}>
                    {w[6]}
                  </button>
                  <button
                    type="button"
                    className="nt341-go"
                    onClick={() => step(round ? r + 1 : 0)}
                  >
                    {!round ? w[13] : r + 1 === ids.length ? w[12] : w[5]}
                  </button>
                </div>
                <small>{w[7]}</small>
              </>
            )}
          </>
        )}
      </div>
    </details>
  );
}
