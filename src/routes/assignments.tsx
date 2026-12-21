import { createFileRoute } from '@tanstack/react-router';
import { PageHeading } from '@/components/next-touch/app-shell';
import { WorkoutsPage } from '@/components/next-touch/assignment-workspace';
import { SignInGate } from '@/components/next-touch/sign-in-gate';
import { pageHead } from '@/lib/next-touch/metadata';

const CTX = /^(staff|trainee|guardian):[0-9a-f-]{36}$|^adult$/;
export const Route = createFileRoute('/assignments')({
  validateSearch: (search: Record<string, unknown>): { ctx?: string } => { const ctx = search['ctx']; return typeof ctx === 'string' && CTX.test(ctx) ? { ctx } : {}; },
  head: () => ({ ...pageHead('אימונים מוקצים', 'אימונים שהמאמן הקצה: בחירת זמן, ביצוע ומעקב ב־NEXT TOUCH.') }),
  component: Assignments,
});
function Assignments() { const { ctx } = Route.useSearch(); return <><PageHeading title="training" /><SignInGate from="training"><WorkoutsPage ctx={ctx} /></SignInGate></>; }
