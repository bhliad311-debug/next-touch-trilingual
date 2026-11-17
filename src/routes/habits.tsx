import { createFileRoute } from '@tanstack/react-router';
import { PageHeading } from '@/components/next-touch/app-shell';
import { HabitsWorkspace } from '@/components/next-touch/habits-workspace';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/habits')({ head: () => pageHead('הרגלים והתאוששות', 'הרגלי שינה, שתייה, הכנה והתאוששות פרטיים ולימוד תזונה ב־NEXT TOUCH.'), component: Habits });
function Habits() { return <><PageHeading title="habits" /><HabitsWorkspace /></>; }
