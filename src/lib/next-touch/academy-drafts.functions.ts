import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import type { Json } from "@/integrations/supabase/types";
import { learnTextsSchema } from "./learn-model";

// Draft texts and quiz answers are loaded only on the server and remain behind the existing author RPC.
export const saveAcademyDraft = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      slug: z.enum([
        "first_rally",
        "rotation_basics",
        "serve_receive",
        "roles",
        "attack_foundations",
      ]),
    }),
  )
  .handler(async ({ data, context }) => {
    const source = await (async () => {
      switch (data.slug) {
        case "first_rally":
          return (await import("../../../docs/academy/first_rally.json")).default;
        case "rotation_basics":
          return (await import("../../../docs/academy/rotation_basics.json")).default;
        case "serve_receive":
          return (await import("../../../docs/academy/serve_receive.json")).default;
        case "roles":
          return (await import("../../../docs/academy/roles.json")).default;
        case "attack_foundations":
          return (await import("../../../docs/academy/attack_foundations.json")).default;
      }
    })();
    const texts = learnTextsSchema.parse(source);
    const result = await context.supabase.rpc("create_learn_version", {
      _item_id: null as unknown as string,
      _slug: data.slug,
      _kind: "lesson",
      _topic: "foundation",
      _expected_version: 0,
      _texts: texts as Json,
      _diagram: null as unknown as Json,
      _links: [],
      _sources:
        "FIVB Official Volleyball Rules 2025–2028, https://www.fivb.com/wp-content/uploads/2025/01/FIVB-Volleyball_Rules2025_2028-EN-v05.pdf; coaching examples",
      _related: [],
    });
    if (result.error || !result.data) throw new Error("Draft save denied");
    return { id: result.data };
  });
