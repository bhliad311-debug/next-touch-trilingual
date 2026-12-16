import { createFileRoute } from '@tanstack/react-router';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useAuth } from '@/components/next-touch/auth-provider';
import { useLocale } from '@/components/next-touch/locale-provider';
import { OwnerCenter } from '@/components/next-touch/owner-center';
import { pageHead } from '@/lib/next-touch/metadata';
import { ActivationStatus } from '@/components/next-touch/legal-view';
export const Route = createFileRoute('/owner')({ head: () => ({ ...pageHead('מרכז בעלים', 'ניהול בקשות הצטרפות ושיוך מאמנים ב־NEXT TOUCH.'), }), component: Owner });
function Owner() { const { ready } = useAuth(); const { t } = useLocale(); return <><PageHeading title="settings" />{ready ? <><OwnerCenter /><ActivationStatus /></> : <p role="status">{t('loading')}</p>}</>; }
