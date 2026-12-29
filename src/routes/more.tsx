import { createFileRoute } from "@tanstack/react-router";
import {
  UserRound,
  Languages,
  Palette,
  HeartPulse,
  BookOpen,
  Video,
  ChevronRight,
  ShieldCheck,
} from "lucide-react";
import { PageHeading, LanguageSelector } from "@/components/next-touch/app-shell";
import { useLocale } from "@/components/next-touch/locale-provider";
import { Button } from "@/components/ui/button";
import { pageHead } from "@/lib/next-touch/metadata";
import { Link } from "@tanstack/react-router";
import { useAuth } from "@/components/next-touch/auth-provider";
import {
  NotificationCenter,
  OrganizationSettings,
} from "@/components/next-touch/notification-center";
import { OwnerEntry } from "@/components/next-touch/owner-center";
import { AppearanceSettings } from "@/components/next-touch/appearance-settings";
import { InstallHelp } from "@/components/next-touch/legal-view";
export const Route = createFileRoute("/more")({
  head: () => pageHead("הגדרות", "בחירת שפה, תצוגה ומצב החשבון ב־NEXT TOUCH."),
  component: More,
});
function More() {
  const { t, preferenceState, form, setForm, locale } = useLocale();
  const { user } = useAuth();
  return (
    <>
      <PageHeading title="settings" />
      <div className="settings-list">
        <Link className="nt-profile" to="/auth">
          <span className="nt-profile-icon">
            <UserRound aria-hidden />
          </span>
          <span>
            <small dir="ltr">NEXT TOUCH</small>
            <strong>{t(user ? "account" : "signIn")}</strong>
          </span>
          <span aria-hidden>{locale === "he" ? "←" : "→"}</span>
        </Link>
        {user && <OwnerEntry />}
        <NotificationCenter />
        <section className="setting-row field-language">
          <Languages aria-hidden />
          <div>
            <h2>{t("language")}</h2>
            <p>{t("languageHint")}</p>
          </div>
          <LanguageSelector />
        </section>
        {locale === "he" && setForm && (
          <section className="setting-row">
            <div>
              <h2>לשון פנייה</h2>
              <p>להפעלה הנוכחית בלבד, עד לרענון או להחלפת חשבון</p>
            </div>
            <div className="flex flex-wrap gap-1">
              {(["neutral", "male", "female"] as const).map((v, i) => (
                <Button
                  key={v}
                  variant={form === v ? "default" : "outline"}
                  aria-pressed={v === form}
                  onClick={() => setForm(v)}
                >
                  {["ניטרלית", "זכר", "נקבה"][i]}
                </Button>
              ))}
            </div>
          </section>
        )}
        <details className="nt-settings-panel">
          <summary className="field-appearance">
            <Palette aria-hidden />
            {t("appearance")}
            <span className="field-swatch" aria-hidden>
              <i />
              <i />
              <i />
            </span>
            <ChevronRight aria-hidden />
          </summary>
          <AppearanceSettings />
        </details>
        <InstallHelp />
        <p className="notice">
          {t(user ? "privatePreferences" : "preferencesNote")}
          {user && <span role="status"> · {t(preferenceState)}</span>}
        </p>
        <div className="field-links">
          {(
            [
              [HeartPulse, "/habits", "habits", "habitsPrivate", "habitsOpen"],
              [BookOpen, "/training", "learn", "learnHint", "openLearn"],
              [Video, "/clips", "clips", "clipsHint", "clipsOpen"],
              [ShieldCheck, "/legal", "legalTitle", "legalHint", "legalOpen"],
            ] as const
          ).map(([Icon, to, title, hint, name]) => (
            <Link
              key={to}
              className="field-link field-panel"
              to={to}
              search={to === "/training" ? { mode: "learn" } : {}}
              aria-label={t(name)}
            >
              <span className="field-badge">
                <Icon aria-hidden />
              </span>
              <span>
                <strong>{t(title)}</strong>
                <small>{t(hint)}</small>
              </span>
              <ChevronRight aria-hidden />
            </Link>
          ))}
        </div>
        {user && <OrganizationSettings />}
        <section className="setting-row">
          <div>
            <h2 dir="ltr">{t("about")}</h2>
            <p>{t("aboutHint")}</p>
          </div>
        </section>
      </div>
    </>
  );
}
