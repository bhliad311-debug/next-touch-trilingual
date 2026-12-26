import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const subject = z
  .object({ team: z.string().uuid(), athlete: z.string().uuid().nullable() })
  .strict();
const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const mark = z.object({
  personal: z.boolean(),
  together: z.boolean(),
  revision: z.number().int().nonnegative(),
});
const snapshot = z
  .object({
    week: day,
    target: z.number().int().min(0).max(3),
    count: z.number().int().min(0).max(3),
    own: mark.extend({ prior: z.boolean() }).strict().nullable(),
  })
  .strict();
type Client = {
  rpc: (
    name: string,
    args: Record<string, unknown>,
  ) => PromiseLike<{ data: unknown; error: { code?: string } | null }>;
};
async function request(db: unknown, name: string, args: Record<string, unknown>) {
  const { setResponseHeader } = await import("@tanstack/react-start/server");
  setResponseHeader("Cache-Control", "no-store");
  return (db as Client).rpc(name, args);
}
export const getWeeklyMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(subject)
  .handler(async ({ data, context }) => {
    const r = await request(context.supabase, "nt_weekly_read", {
      _team: data.team,
      _athlete: data.athlete,
    });
    if (r.error?.code === "PGRST202") return null;
    if (r.error) throw new Error("Weekly mission unavailable");
    return snapshot.parse(r.data);
  });
export const setWeeklyMission = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(subject.extend({ ...mark.shape, athlete: z.string().uuid(), week: day }))
  .handler(async ({ data: d, context }) => {
    const r = await request(context.supabase, "nt_weekly_mark", {
      _team: d.team,
      _athlete: d.athlete,
      _week: d.week,
      _revision: d.revision,
      _personal: d.personal,
      _together: d.together,
    });
    if (r.error) throw new Error("Unable to confirm");
    return snapshot.parse(r.data);
  });
