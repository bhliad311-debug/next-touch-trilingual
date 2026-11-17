import { Link, useRouterState } from '@tanstack/react-router';
import { CalendarDays, Dumbbell, TrendingUp, Users, Grid2X2, UserRound, Zap } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/dialog';
import { useLocale } from './locale-provider';
import { isLocale, localeNames, type TranslationKey } from '@/lib/next-touch/locales';

const destinations = [
  { path: '/', key: 'today', icon: CalendarDays },
  { path: '/training', key: 'training', icon: Dumbbell },
  { path: '/progress', key: 'progress', icon: TrendingUp },
  { path: '/team', key: 'team', icon: Users },
  { path: '/more', key: 'more', icon: Grid2X2 },
] as const;
export function LanguageSelector() {
  const { locale, setLocale, t } = useLocale();
  return <select className="locale-select" aria-label={t('language')} value={locale} onChange={event => { if (isLocale(event.target.value)) setLocale(event.target.value); }}>{Object.entries(localeNames).map(([key, label]) => <option key={key} value={key}>{label}</option>)}</select>;
}
export function AppShell({ children }: { children: ReactNode }) {
  const { t } = useLocale();
  const path = useRouterState({ select: state => state.location.pathname });
  const [accountOpen, setAccountOpen] = useState(false);
  const nav = () => destinations.map(item => <Link key={item.path} to={item.path} className="nav-item" data-active={path === item.path} aria-current={path === item.path ? 'page' : undefined}><item.icon /><span>{t(item.key)}</span></Link>);
  return <div className="app-shell">
    <header className="topbar">
      <Link to="/" className="wordmark" dir="ltr" aria-label="NEXT TOUCH"><span className="brand-symbol"><Zap size={21} fill="currentColor" /></span><span>NEXT TOUCH<span className="text-primary">.</span></span></Link>
      <nav className="desktop-nav" aria-label={t('training')}>{nav()}</nav>
      <div className="top-controls"><LanguageSelector /><Button variant="ghost" size="icon" aria-label={t('account')} title={t('account')} onClick={() => setAccountOpen(true)}><UserRound /></Button></div>
    </header>
    <main className="main-content">{children}<footer className="shell-footer"><span>{t('footer')}</span><span>{t('privacy')}</span></footer></main>
    <nav className="mobile-nav" aria-label={t('training')}>{nav()}</nav>
    <Dialog open={accountOpen} onOpenChange={setAccountOpen}><DialogContent showCloseButton={false}><DialogHeader><DialogTitle>{t('accountTitle')}</DialogTitle><DialogDescription className="leading-7">{t('accountHint')}</DialogDescription></DialogHeader><p className="notice">{t('approvalNote')}</p><Button variant="outline" onClick={() => setAccountOpen(false)}>{t('close')}</Button></DialogContent></Dialog>
  </div>;
}
export function PageHeading({ title, subtitle }: { title: TranslationKey; subtitle?: TranslationKey }) {
  const { t } = useLocale();
  return <div className="page-heading"><div>{subtitle && <p className="eyebrow">{t(subtitle)}</p>}<h1>{t(title)}</h1></div><span className="build-label"><span className="status-dot" />{t('preview')}</span></div>;
}