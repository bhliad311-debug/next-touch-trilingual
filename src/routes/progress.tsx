import { createFileRoute } from '@tanstack/react-router';
import { TrendingUp } from 'lucide-react';
import { PageHeading } from '@/components/next-touch/app-shell';
import { useLocale } from '@/components/next-touch/locale-provider';
import { pageHead } from '@/lib/next-touch/metadata';
export const Route = createFileRoute('/progress')({ head: () => pageHead('התקדמות', 'מטרות, תצפיות והיסטוריית אימונים אישית ב־NEXT TOUCH.'), component: Progress });
function Progress() { const { t } = useLocale(); return <><PageHeading title="progress" /><section className="quiet-panel"><span className="tile-icon"><TrendingUp /></span><h2>{t('progressEmpty')}</h2><p>{t('progressHint')}</p></section></>; }