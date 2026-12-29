import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { historyInput, historySchema, saveInput, shareInput } from "./court-history";
import { COURT_HISTORY_READY } from "./court-history-ready";
type Db = {
  rpc: (
    name: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: unknown }>;
};
async function request(client: unknown, fn: string, args: Record<string, unknown>) {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control", "no-store");
  if (!COURT_HISTORY_READY) throw new Error("History disabled");
  const result = await (client as Db).rpc(fn, args);
  if (result.error) throw new Error("History unavailable");
  return historySchema.parse(result.data);
}
export const getCourtHistory = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(historyInput)
  .handler(({ context, data }) =>
    request(context.supabase, "nt_court_history", { _athlete: data.athlete }),
  );
export const saveCourtRead = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(saveInput)
  .handler(({ context, data: d }) =>
    request(context.supabase, "nt_court_save", {
      _athlete: d.athlete,
      _track: d.track,
      _week: d.week,
      _answers: d.answers,
    }),
  );
export const setCourtSharing = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(shareInput)
  .handler(({ context, data: d }) =>
    request(context.supabase, "nt_court_share", {
      _athlete: d.athlete,
      _track: d.track,
      _week: d.week,
      _revision: d.revision,
      _shared: d.shared,
    }),
  );
