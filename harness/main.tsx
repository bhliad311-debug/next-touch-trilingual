import { QueryClient } from '@tanstack/react-query';
import { RouterProvider, createRouter } from '@tanstack/react-router';
import { createRoot } from 'react-dom/client';
import { routeTree } from '../src/routeTree.gen';
import '../src/styles.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
const router = createRouter({ routeTree, context: { queryClient }, scrollRestoration: true });
createRoot(document.getElementById('root') as HTMLElement).render(<RouterProvider router={router} />);
