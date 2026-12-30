import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { scoreRow, historySchema, confirms } from "./training-history";
const subject = z.object({ athlete: z.string().uuid() }).strict();
type Client = {
  rpc: (
    name: string,
    params: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { code?: string } | null }>;
};
async function call(db: unknown, name: string, params: Record<string, unknown>) {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control", "private, no-store");
  return (db as Client).rpc(name, params);
}
export const loadHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(subject)
  .handler(async ({ context, data }) => {
    const r = await call(context.supabase, "nt_training_read", { _athlete: data.athlete });
    if (r.error?.code === "PGRST202") return null;
    if (r.error) throw new Error("History unavailable");
    return historySchema.parse(r.data);
  });
export const saveHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator(subject.extend({ row: scoreRow }))
  .handler(async ({ context, data: { athlete, row } }) => {
    const [a, b, c] = row.scores;
    const r = await call(context.supabase, "nt_training_save", {
      _athlete: athlete,
      _week: row.week,
      _skill: row.skill,
      _revision: row.revision,
      _baseline: a,
      _practice: b,
      _retest: c,
    });
    if (r.error) throw new Error("Save unconfirmed");
    const result = historySchema.parse(r.data);
    if (!confirms(result, row)) throw new Error("Result mismatch");
    return result;
  });
