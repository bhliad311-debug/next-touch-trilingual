import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DEFAULT_PALETTE, themeColor } from '@/lib/next-touch/appearance';
import {
  Outlet,
  Link,
  createRootRouteWithContext,
  useRouter,
  HeadContent,
  Scripts,
  ClientOnly,
  type ErrorComponentProps,
} from "@tanstack/react-router";
import { useEffect, type ReactNode } from "react";

import appCss from "../styles.css?url";
import { reportLovableError } from "../lib/lovable-error-reporting";
import { LocaleProvider, usePageLocale } from '@/components/next-touch/locale-provider';
import { localeDirection, messages } from '@/lib/next-touch/locales';
import { AppShell } from '@/components/next-touch/app-shell';
import { AuthProvider } from '@/components/next-touch/auth-provider';

function NotFoundComponent() {
  const locale = usePageLocale(); const m = messages[locale];
  return (
    <div className="flex min-h-[60vh] items-center justify-center px-4" dir={localeDirection(locale)} lang={locale}>
      <div className="max-w-md text-center">
        <p className="text-7xl font-bold text-foreground" dir="ltr" aria-hidden="true">404</p>
        <h1 className="mt-4 text-xl font-semibold text-foreground">{m.notFoundTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{m.notFoundText}</p>
        <div className="mt-6">
          <Link to="/" className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90">{m.goHome}</Link>
        </div>
      </div>
    </div>
  );
}

function ErrorComponent({ error, reset }: ErrorComponentProps) {
  console.error(error);
  const router = useRouter();
  const locale = usePageLocale(); const m = messages[locale];
  useEffect(() => {
    reportLovableError(error, { boundary: "tanstack_root_error_component" });
  }, [error]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background px-4" dir={localeDirection(locale)} lang={locale} role="alert">
      <div className="max-w-md text-center">
        <h1 className="text-xl font-semibold tracking-tight text-foreground">{m.errorTitle}</h1>
        <p className="mt-2 text-sm text-muted-foreground">{m.errorText}</p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <button
            onClick={() => {
              router.invalidate();
              reset();
            }}
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground transition-colors hover:bg-primary/90"
          >
            {m.retry}
          </button>
          <a href="/" className="inline-flex min-h-11 items-center justify-center rounded-md border border-input bg-background px-4 py-2 text-sm font-medium text-foreground transition-colors hover:bg-accent">{m.goHome}</a>
        </div>
      </div>
    </div>
  );
}

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  head: () => ({
    // Replace these placeholders with the app's name and description when first building the app.
    // Each content route, / included, must still set its own head(). Never add og:image or
    // twitter:image here: every page without its own would inherit the root's preview image.
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1, viewport-fit=cover" },
      { title: "NEXT TOUCH" },
      { name: "description", content: "כדורעף, כוח והתפתחות אישית — NEXT TOUCH" },
      { property: "og:title", content: "NEXT TOUCH" },
      { property: "og:description", content: "כדורעף, כוח והתפתחות אישית — NEXT TOUCH" },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
      // Home-screen metadata only: no service worker, no offline cache. The start URL carries no personal identifier.
      { name: "theme-color", content: themeColor(DEFAULT_PALETTE, true, true) },
      { name: "mobile-web-app-capable", content: "yes" },
      { name: "apple-mobile-web-app-title", content: "NEXT TOUCH" },
      { name: "apple-mobile-web-app-status-bar-style", content: "default" },
    ],
    links: [
      {
        rel: "stylesheet",
        href: appCss,
      },
      { rel: "icon", href: "/favicon.svg", type: "image/svg+xml" },
      { rel: "icon", href: "/icon-192.png", type: "image/png", sizes: "192x192" },
      { rel: "apple-touch-icon", href: "/apple-touch-icon.png", sizes: "180x180" },
      { rel: "manifest", href: "/manifest.webmanifest" },
      { rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;600;700;800;900&display=swap" },
    ],
  }),
  shellComponent: RootShell,
  component: RootComponent,
  notFoundComponent: NotFoundComponent,
  errorComponent: ErrorComponent,
});

function RootShell({ children }: { children: ReactNode }) {
  return (
    <html lang="he" dir="rtl" className="dark" suppressHydrationWarning>
      <head>
        <HeadContent />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}

function RootComponent() {
  const { queryClient } = Route.useRouteContext();

  return (
    <QueryClientProvider client={queryClient}>
      {/* Required: nested routes render here. Removing <Outlet /> breaks all child routes. */}
      <ClientOnly fallback={<div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background text-foreground"><span className="wordmark" dir="ltr">NEXT TOUCH<i className="wordmark-dot">.</i></span><p role="status" className="text-sm text-muted-foreground">טוען…</p></div>}>
        <AuthProvider><LocaleProvider><AppShell><Outlet /></AppShell></LocaleProvider></AuthProvider>
      </ClientOnly>
    </QueryClientProvider>
  );
}
