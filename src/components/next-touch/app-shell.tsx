import { icons } from "./navigation-icons";
import "./role-navigation.css";
import { FeatureJump } from "./update-center";
import { FeedbackEntry } from "./feedback-center";
import { EntryGate } from "./entry-gate";
import { Link, useRouterState } from "@tanstack/react-router";
import { BookOpen, Grid2X2, UserRound, Settings, History } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
} from "@/components/ui/dropdown-menu";
import { useServerFn } from "@tanstack/react-start";
import { useQuery } from "@tanstack/react-query";
import { getToday } from "@/lib/next-touch/today.functions";
import { currentVersion } from "@/lib/next-touch/releases";
import {
  activeItem,
  destination,
  navContext,
  navItems,
  navText,
} from "@/lib/next-touch/role-navigation";
import { useEffect, useState, type ReactNode } from "react";
import { useAuth } from "./auth-provider";
import { useLocale } from "./locale-provider";
import { isLocale, localeNames, type TranslationKey } from "@/lib/next-touch/locales";
import { themeColor } from "@/lib/next-touch/appearance";

export function LanguageSelector() {
  const { locale, setLocale, t } = useLocale();
  return (
    <select
      className="locale-select"
      aria-label={t("language")}
      value={locale}
      onChange={(event) => {
        if (isLocale(event.target.value)) setLocale(event.target.value);
      }}
    >
      {Object.entries(localeNames).map(([key, label]) => (
        <option key={key} value={key}>
          {label}
        </option>
      ))}
    </select>
  );
}
export function AppShell({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const path = useRouterState({ select: (s) => s.location.pathname });
  return (
    <EntryGate path={path} language={<LanguageSelector />} outlet={children}>
      <Workspace key={user?.id ?? "guest"}>{children}</Workspace>
    </EntryGate>
  );
}
function Workspace({ children }: { children: ReactNode }) {
  const { t, palette, dark, locale } = useLocale();
  const path = useRouterState({ select: (state) => state.location.pathname });
  const { user } = useAuth();
  const search = useRouterState({ select: (s) => s.location.search }) as Record<string, unknown>;
  const [last, setLast] = useState<string>();
  const explicit =
    typeof search["ctx"] === "string" &&
    /^(?:(?:staff|trainee|guardian):[0-9a-f-]{36}|adult)$/i.test(search["ctx"])
      ? search["ctx"]
      : undefined;
  const root = path === "/" || path === "/guide";
  const requested = root ? explicit : last;
  const load = useServerFn(getToday);
  const today = useQuery({
    queryKey: ["today", user?.id, requested ?? "", locale],
    queryFn: () => load({ data: { locale, ...(requested ? { context: requested } : {}) } }),
    enabled: !!user,
    refetchOnWindowFocus: true,
  });
  const context = navContext(
    user && today.isSuccess ? today.data : undefined,
    requested,
    path === "/",
  );
  const ctx = context?.key;
  // Account-keyed memory only. Reset on denial, failure, or "all contexts".
  useEffect(() => {
    if (root || today.isError || today.data?.denied) setLast(ctx);
  }, [ctx, root, today.isError, today.data?.denied]);
  const role = context?.kind;
  const active = activeItem(role, path, search["mode"], search["tab"]);
  const home = ctx ? { ctx } : {};
  const moreLabel = { he: "עוד והגדרות", en: "More and settings", ru: "Ещё и настройки" }[locale];
  const newsLabel = { he: "גרסה ועדכונים", en: "Version and updates", ru: "Версия и обновления" }[
    locale
  ];
  // Today opens with the court-coloured top area, so the bar above it and the browser chrome take the same colour.
  const stage = path === "/";
  const [keyboard, setKeyboard] = useState(false);
  useEffect(() => {
    const v = window.visualViewport;
    if (!v) return;
    const check = () => {
      const field = document.activeElement;
      const editing =
        field instanceof HTMLElement &&
        (field.isContentEditable ||
          field.matches(
            "textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])",
          ));
      setKeyboard(!!editing && v.scale === 1 && window.innerHeight - v.height > 150);
    };
    v.addEventListener("resize", check);
    document.addEventListener("focusin", check);
    document.addEventListener("focusout", check);
    return () => {
      v.removeEventListener("resize", check);
      document.removeEventListener("focusin", check);
      document.removeEventListener("focusout", check);
    };
  }, []);
  const labels = {
    he: { nav: "ניווט ראשי", skip: "דילוג לתוכן" },
    en: { nav: "Main navigation", skip: "Skip to content" },
    ru: { nav: "Основная навигация", skip: "К содержанию" },
  }[locale];

  useEffect(() => {
    document
      .querySelector('meta[name="theme-color"]')
      ?.setAttribute("content", themeColor(palette, dark, stage));
  }, [palette, dark, stage]);
  const nav = () =>
    navItems(role).map((item) => {
      const Icon = icons[item];
      return (
        <Link
          key={item}
          {...destination(item, context)}
          activeOptions={{ exact: true }}
          className="nav-item"
          data-active={item === active}
          aria-current={item === active ? "page" : undefined}
        >
          <Icon aria-hidden />
          <span>{navText(item, locale)}</span>
        </Link>
      );
    });
  return (
    <div className="app-shell" data-stage={stage} data-keyboard={keyboard}>
      <FeatureJump />
      <a className="nt-skip" href="#nt-main">
        {labels.skip}
      </a>
      <header className="topbar">
        <Link to="/" search={home} className="wordmark" dir="ltr" aria-label="NEXT TOUCH">
          <span>
            <b className="nt-long">NEXT TOUCH</b>
            <b className="nt-compact">NT</b>
            <i className="wordmark-dot">.</i>
          </span>
          {role && <small dir="auto">{navText(role, locale)}</small>}
        </Link>
        <nav className="desktop-nav" aria-label={labels.nav}>
          {nav()}
        </nav>
        <div className="top-controls">
          <FeedbackEntry path={path} />
          <Link
            to="/guide"
            search={ctx ? { ctx } : {}}
            className="guide-button"
            title={t("guideOpen")}
            aria-current={path === "/guide" ? "page" : undefined}
          >
            <BookOpen aria-hidden />
            <span>{t("guide")}</span>
          </Link>
          <LanguageSelector />
          <DropdownMenu dir={locale === "he" ? "rtl" : "ltr"}>
            <DropdownMenuTrigger
              className="guide-button nt-menu-trigger"
              title={moreLabel}
              aria-label={moreLabel}
              data-selected={path === "/more" || path === "/auth"}
            >
              <Grid2X2 aria-hidden />
            </DropdownMenuTrigger>
            <DropdownMenuContent className="nt-app-menu" align="end" sideOffset={8}>
              <DropdownMenuItem asChild>
                <Link to="/auth">
                  <UserRound />
                  {t("account")}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuItem asChild>
                <Link to="/more">
                  <Settings />
                  {moreLabel}
                </Link>
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              {navItems()
                .slice(0, 4)
                .map((item) => {
                  const Icon = icons[item];
                  return (
                    <DropdownMenuItem key={item} asChild>
                      <Link {...destination(item, context)}>
                        <Icon />
                        {navText(item, locale)}
                      </Link>
                    </DropdownMenuItem>
                  );
                })}
              {user && today.data?.state === "approved" && !today.data.denied && (
                <>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem asChild>
                    <Link to="/guide" search={home} hash="nt-news">
                      <History />
                      {newsLabel} <bdi dir="ltr">v{currentVersion}</bdi>
                    </Link>
                  </DropdownMenuItem>
                </>
              )}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </header>
      <main id="nt-main" tabIndex={-1} className="main-content">
        {children}
        <footer className="shell-footer">
          <span>
            {t("footer")} <bdi dir="ltr">v{currentVersion}</bdi>
          </span>
          <span>{t("privacy")}</span>
        </footer>
      </main>
      <nav className="mobile-nav" aria-label={labels.nav}>
        {nav()}
      </nav>
    </div>
  );
}
export function PageHeading({
  title,
  subtitle,
}: {
  title: TranslationKey;
  subtitle?: TranslationKey;
}) {
  const { t } = useLocale();
  const { user } = useAuth();
  return (
    <div className="page-heading">
      <div>
        {subtitle && <p className="eyebrow">{t(subtitle)}</p>}
        <h1>{t(title)}</h1>
      </div>
      {!user && (
        <span className="build-label">
          <span className="status-dot" />
          {t("preview")}
        </span>
      )}
    </div>
  );
}
