import { QueryClient } from '@tanstack/react-query';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import { createRoot } from 'react-dom/client';
import { routeTree } from '../src/routeTree.gen';
import '../src/styles.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const router = createRouter({ routeTree, context: { queryClient }, scrollRestoration: true });
// Harness only: lets the browser script move between routes without a reload (a reload resets the synthetic account).
(window as unknown as { __go: (to: string) => unknown }).__go = to => router.navigate({ to } as never);
createRoot(document.getElementById('root') as HTMLElement).render(<RouterProvider router={router} />);
