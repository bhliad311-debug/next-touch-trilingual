import { ProgressWorkspace } from '@/components/next-touch/progress-workspace';
import { DevelopmentWorkspace } from '@/components/next-touch/development-workspace';
import { createFileRoute } from '@tanstack/react-router';
import { PageHeading } from '@/components/next-touch/app-shell';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/progress')({ validateSearch: (search: Record<string, unknown>) => ({ goal: search['goal'] === true }), head: () => pageHead('התקדמות', 'מטרות, תצפיות והיסטוריית אימונים אישית ב־NEXT TOUCH.'), component: Progress });
function Progress() { const {goal}=Route.useSearch(); return <><PageHeading title="progress" /><ProgressWorkspace key={goal?'goal':'browse'} goal={goal} /><DevelopmentWorkspace /></>; }
