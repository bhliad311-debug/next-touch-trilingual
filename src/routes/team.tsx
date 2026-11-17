import { createFileRoute } from '@tanstack/react-router';
import { Users } from 'lucide-react';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/team')({ head: () => pageHead('קבוצה', 'לוח אימונים, נוכחות ועדכונים לקבוצה שלך ב־NEXT TOUCH.'), component: Team });
function Team() { const { t } = useLocale(); return <><PageHeading title="team" /><section className="quiet-panel"><span className="tile-icon"><Users /></span><h2>{t('teamEmpty')}</h2><p>{t('teamHint')}</p></section></>; }