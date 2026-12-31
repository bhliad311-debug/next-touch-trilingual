import { useEffect, useRef, useState } from "react";
import { BookOpen, Plus } from "lucide-react";
import {
  clearFacets,
  copy,
  focuses,
  matches,
  choices,
  preview,
  insertDrill,
  type DraftContext,
  type Facets,
} from "@/lib/next-touch/drill-shelf";
import { buildEntries, groupings, levels, equipmentTags } from "@/lib/next-touch/exercise-model";
import type { CourtBlock } from "@/lib/next-touch/court-model";
import type { CatalogData } from "@/lib/next-touch/catalog.functions";
import { useLocale } from "./locale-provider";
import { DrillArt, ExerciseDiagram } from "./exercise-diagram";
import { blockFromVersion, ConflictLine } from "./court-advanced";
import { useCatalog } from "./catalog-workspace";
import "./drill-shelf.css";
export function DrillFilters({
  value,
  onChange,
}: {
  value: Facets;
  onChange: (value: Facets) => void;
}) {
  const { t, locale: l } = useLocale();
  return (
    <div className="nt33-filters">
      <label>
        {t("exObjective")}
        <select
          className="admin-select"
          value={value.goal}
          onChange={(e) => onChange({ ...value, goal: e.target.value as Facets["goal"] })}
        >
          <option value="all">{t("allFilter")}</option>
          {focuses.map((k) => (
            <option key={k} value={k}>
              {copy[k][l]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("exEquipment")}
        <select
          className="admin-select"
          value={value.kit}
          onChange={(e) => onChange({ ...value, kit: e.target.value as Facets["kit"] })}
        >
          <option value="all">{t("allFilter")}</option>
          {equipmentTags.map((k) => (
            <option key={k} value={k}>
              {copy[k][l]}
            </option>
          ))}
        </select>
      </label>
      <label>
        {t("catalogGrouping")}
        <select
          className="admin-select"
          value={value.group}
          onChange={(e) => onChange({ ...value, group: e.target.value as Facets["group"] })}
        >
          <option value="all">{t("allFilter")}</option>
          {groupings.map((k) => (
            <option key={k} value={k}>
              {t(k)}
            </option>
          ))}
        </select>
      </label>
    </div>
  );
}
type Props = DraftContext & {
  preferred?: string | undefined;
  apply: (blocks: CourtBlock[]) => void;
};
export function DrillShelf(props: Props) {
  const { t, locale: l } = useLocale();
  const q = useCatalog();
  if (q.isError)
    return (
      <p role="alert">
        {t("catalogLoadFailed")}{" "}
        <button type="button" onClick={() => void q.refetch()}>
          {t("catalogRetry")}
        </button>
      </p>
    );
  if (!q.data?.access)
    return props.preferred ? (
      <p role="status">{t(q.isPending ? "loading" : "catalogNoAccess")}</p>
    ) : null;
  return (
    <details className="nt33-shelf" id="nt-drillShelf" open={props.preferred ? true : undefined}>
      <summary>
        <BookOpen aria-hidden size={20} />
        {copy.label[l]}
      </summary>
      <DraftLibrary {...props} data={q.data} key={l + (props.preferred ?? "")} />
    </details>
  );
}
export function DraftLibrary({ data, preferred, apply, ...ctx }: Props & { data: CatalogData }) {
  const { t, locale: l } = useLocale();
  const anchor = useRef<HTMLDivElement>(null);
  const [facets, change] = useState(clearFacets);
  const [level, setLevel] = useState("all");
  const [focus, setFocus] = useState(preferred);
  useEffect(() => {
    if (focus) anchor.current?.scrollIntoView?.({ block: "start" });
  }, [focus]);
  const [fav, setFav] = useState(false);
  const [reviewed, setReviewed] = useState(false);
  const [last, setLast] = useState("");
  const list = choices(buildEntries(data.exercises, data.versions), l, data.reviews, focus);
  const shown = list.filter(
    ({ v, state }) =>
      matches(v, facets) &&
      (level === "all" || level === v.attributes.level) &&
      (!fav || data.favorites.includes(v.exercise_id)) &&
      (!reviewed || state === "approved"),
  );
  const reset = () => {
    change(clearFacets);
    setLevel("all");
    setFav(false);
    setReviewed(false);
    setFocus(undefined);
  };
  const selected = shown.find((x) => x.v.id === focus);
  const added = ctx.blocks.find((b) => b.id === last);
  return (
    <div ref={anchor} className="nt33-picker" style={{ scrollMarginTop: "6rem" }}>
      {added && (
        <p role="status" className="nt33-saved">
          ✓ {copy.added[l]} · {added.name}
        </p>
      )}
      {!focus ? (
        <>
          <DrillFilters value={facets} onChange={change} />
          <div className="nt33-options">
            <label>
              {t("catalogLevel")}
              <select
                className="admin-select"
                value={level}
                onChange={(e) => setLevel(e.target.value)}
              >
                <option value="all">{t("allFilter")}</option>
                {levels.map((k) => (
                  <option key={k} value={k}>
                    {t(k)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              <input type="checkbox" checked={fav} onChange={(e) => setFav(e.target.checked)} />{" "}
              {t("favoritesOnly")}
            </label>
            <label>
              <input
                type="checkbox"
                checked={reviewed}
                onChange={(e) => setReviewed(e.target.checked)}
              />{" "}
              {t("reviewedOnly")}
            </label>
            <button type="button" onClick={reset}>
              {t("clearFilters")}
            </button>
          </div>
          <p>
            {shown.length} {t("catalogCount")}
          </p>
          {!shown.length && (
            <p className="notice">{t(list.length ? "catalogNoMatch" : "catalogEmpty")}</p>
          )}
          <div className="nt33-grid">
            {shown.map(({ v, text, state }) => (
              <button className="nt33-card" key={v.id} type="button" onClick={() => setFocus(v.id)}>
                {v.diagram ? (
                  <DrillArt language={l} diagram={v.diagram} title={text.title} />
                ) : (
                  <BookOpen aria-hidden />
                )}
                <span>
                  <strong>{text.title}</strong>
                  <small>
                    {v.attributes.minutes} {t("exMinutes")} · {t(v.attributes.grouping)}
                  </small>
                  <small>
                    {t(v.attributes.level)} · {t(state === "approved" ? "rs_approved" : "rs_draft")}
                  </small>
                </span>
              </button>
            ))}
          </div>
        </>
      ) : (
        <>
          <button type="button" className="nt33-back" onClick={() => setFocus(undefined)}>
            {copy.more[l]}
          </button>
          {!selected ? (
            <p role="status">{copy.unavailable[l]}</p>
          ) : (
            (() => {
              const { v, state, text } = selected;
              const p = preview(v, ctx);
              const approved = state === "approved";
              return (
                <article className="nt33-preview">
                  <header>
                    <h3>{text.title}</h3>
                    <p>
                      {v.attributes.minutes} {t("exMinutes")} · {t(v.attributes.level)} ·{" "}
                      {t(v.attributes.grouping)} · v{v.version} ·{" "}
                      {t(approved ? "rs_approved" : "rs_draft")}
                    </p>
                  </header>
                  {v.diagram ? <ExerciseDiagram diagram={v.diagram} /> : <p>{t("noDiagram")}</p>}
                  <div className="nt33-copy">
                    <b>{text.objective}</b>
                    <p>{text.equipment}</p>
                    <p>{text.setup}</p>
                    <ol>
                      {text.steps.map((s, i) => (
                        <li key={i}>{s}</li>
                      ))}
                    </ol>
                    <p>{text.rotation}</p>
                    <p className="nt33-cue">{text.cue}</p>
                    <details>
                      <summary>
                        {t("exEasier")} · {t("exHarder")}
                      </summary>
                      <p>{text.easier}</p>
                      <p>{text.harder}</p>
                    </details>
                    <p>
                      {t("exSuccess")} · {text.success}
                    </p>
                    {!approved && (
                      <p role="note" className="notice">
                        {t("draftNotice")}
                      </p>
                    )}
                    {"error" in p ? (
                      <p role="alert">{copy[p.error][l]}</p>
                    ) : (
                      <>
                        <p>
                          {t("groupsLabel")} ·{" "}
                          <bdi dir="ltr">
                            {p.groups.join(" + ")} = {ctx.participants}
                          </bdi>
                        </p>
                        <p>
                          {copy.after[l]} ·{" "}
                          <bdi dir="ltr">
                            {p.total} / {ctx.minutes}
                          </bdi>{" "}
                          {t("exMinutes")}
                        </p>
                        {p.total > ctx.minutes && (
                          <p className="nt33-over">
                            {copy.over[l]} · {p.total - ctx.minutes} {t("exMinutes")}
                          </p>
                        )}
                        {p.conflicts.map((c) => (
                          <p key={c.kind} role="alert">
                            <ConflictLine c={c} titles={[text.title]} />
                          </p>
                        ))}
                        <button
                          className="nt33-add"
                          type="button"
                          disabled={!!p.conflicts.length}
                          onClick={() => {
                            const block = blockFromVersion(
                              v,
                              text,
                              approved,
                              l,
                              v.attributes.minutes,
                              p.groups,
                            );
                            const next = insertDrill(ctx.blocks, block);
                            apply(next);
                            setLast(next.find((b, i) => b !== ctx.blocks[i])!.id);
                            anchor.current?.scrollIntoView?.({ block: "start" });
                            setFocus(undefined);
                          }}
                        >
                          <Plus size={18} aria-hidden />
                          {copy.add[l]}
                        </button>
                      </>
                    )}
                  </div>
                </article>
              );
            })()
          )}
        </>
      )}
    </div>
  );
}
