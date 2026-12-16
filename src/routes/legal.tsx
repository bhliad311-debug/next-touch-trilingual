import { createFileRoute } from '@tanstack/react-router';
import { PageHeading } from '@/components/next-touch/app-shell';
import { LegalPage } from '@/components/next-touch/legal-view';
import { LEGAL_DOCS, type LegalDoc } from '@/lib/next-touch/legal-drafts';
import { pageHead } from '@/lib/next-touch/metadata';

export const Route = createFileRoute('/legal')({
  validateSearch: (search: Record<string, unknown>): { doc?: LegalDoc } => { const doc = search['doc']; return typeof doc === 'string' && (LEGAL_DOCS as string[]).includes(doc) ? { doc: doc as LegalDoc } : {}; },
  head: () => pageHead('תנאים ופרטיות (טיוטה)', 'טיוטות לעיון של תנאי השימוש והודעת הפרטיות של NEXT TOUCH. אינן מחייבות.'),
  component: Legal,
});
function Legal() { const { doc } = Route.useSearch(); const navigate = Route.useNavigate(); return <><PageHeading title="legalTitle" /><LegalPage doc={doc ?? 'terms'} onDoc={next => void navigate({ to: '.', search: { doc: next }, replace: true, resetScroll: false })} /></>; }
