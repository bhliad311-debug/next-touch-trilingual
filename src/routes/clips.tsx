import { createFileRoute } from '@tanstack/react-router';
import { PageHeading } from '@/components/next-touch/app-shell';
import { MediaWorkspace } from '@/components/next-touch/media-workspace';
import { SignInGate } from '@/components/next-touch/sign-in-gate';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/clips')({ head: () => pageHead('סרטונים פרטיים', 'קטעי וידאו פרטיים קצרים ומשוב אנושי עם חותמת זמן ב־NEXT TOUCH.'), component: Clips });
function Clips() { return <><PageHeading title="clips" /><SignInGate from="clips"><MediaWorkspace /></SignInGate></>; }
