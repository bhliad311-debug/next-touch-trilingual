import { ProgressWorkspace } from '@/components/next-touch/progress-workspace';
import { DevelopmentWorkspace } from '@/components/next-touch/development-workspace';
import { createFileRoute } from '@tanstack/react-router';
import { PageHeading } from '@/components/next-touch/app-shell';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/progress')({ head: () => pageHead('התקדמות', 'מטרות, תצפיות והיסטוריית אימונים אישית ב־NEXT TOUCH.'), component: Progress });
function Progress() { return <><PageHeading title="progress" /><ProgressWorkspace /><DevelopmentWorkspace /></>; }
