// Replaces src/routes/__root.tsx in the harness only: same providers and shell, no server rendering.
import { QueryClientProvider, type QueryClient } from '@tanstack/react-query';
import { Outlet, createRootRouteWithContext } from '@tanstack/react-router';
import { AppShell } from '@/components/next-touch/app-shell';
import { AuthProvider } from '@/components/next-touch/auth-provider';
import { LocaleProvider } from '@/components/next-touch/locale-provider';

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({ component: Root });
function Root() { const { queryClient } = Route.useRouteContext(); return <QueryClientProvider client={queryClient}><AuthProvider><LocaleProvider><AppShell><Outlet /></AppShell></LocaleProvider></AuthProvider></QueryClientProvider>; }
