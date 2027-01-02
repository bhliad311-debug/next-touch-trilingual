import { lazy, Suspense } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useLocale } from "@/components/next-touch/locale-provider";
import { pageHead } from "@/lib/next-touch/metadata";

const HomePanels = lazy(() =>
  import("@/components/next-touch/home-panels").catch(() => ({ default: LoadError })),
);

function LoadError() {
  const { t } = useLocale();
  return (
    <section role="alert">
      <p>{t("todayErrorHint")}</p>
      <button className="cal-today" onClick={() => window.location.reload()}>
        {t("retry")}
      </button>
    </section>
  );
}

// The home route ships no og:image, so serve-time hosting can inject the
// project's social preview (explicit og:image or latest screenshot).
export const Route = createFileRoute("/")({
  validateSearch: (search: Record<string, unknown>): { ctx?: string; tour?: boolean } => {
    const ctx = search["ctx"];
    return {
      ...(typeof ctx === "string" && /^(staff|trainee|guardian):[0-9a-f-]{36}$|^adult$/.test(ctx)
        ? { ctx }
        : {}),
      ...(search["tour"] === true ? { tour: true } : {}),
    };
  },
  head: () => pageHead("היום", "המרחב האישי שלך לכדורעף, כוח והצעד הבא באימון."),
  component: Index,
});

function Index() {
  const { t } = useLocale();
  return (
    <Suspense fallback={<p role="status">{t("loading")}</p>}>
      <HomePanels />
    </Suspense>
  );
}
