import { ProgressWorkspace } from '@/components/next-touch/progress-workspace';
import { DevelopmentWorkspace } from '@/components/next-touch/development-workspace';
import { createFileRoute } from '@tanstack/react-router';
import { PageHeading } from '@/components/next-touch/app-shell';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/progress')({ validateSearch: (search: Record<string, unknown>) => ({ goal: search['goal'] === true, ...(typeof search['athlete'] === 'string' && /^[0-9a-f-]{36}$/i.test(search['athlete']) ? { athlete: search['athlete'] } : {}) , ...(typeof search['profile']==='string'&&/^[0-9a-f-]{36}$/i.test(search['profile'])?{profile:search['profile']}: {}) } as { goal: boolean; athlete?: string; profile?: string }), head: () => pageHead('התקדמות', 'מטרות, תצפיות והיסטוריית אימונים אישית ב־NEXT TOUCH.'), component: Progress });
function Progress() { const {goal,athlete,profile}=Route.useSearch(); return <><PageHeading title="progress" /><ProgressWorkspace key={profile??(goal?'goal':athlete??'browse')} goal={goal} athlete={athlete} profile={profile} /><DevelopmentWorkspace /></>; }
