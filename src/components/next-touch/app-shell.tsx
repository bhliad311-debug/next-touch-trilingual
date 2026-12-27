import { FeatureJump } from './update-center';
import {FeedbackEntry} from './feedback-center';
import { EntryGate } from './entry-gate';
import { Link, useRouterState } from '@tanstack/react-router';
import { BookOpen, CalendarDays, Dumbbell, TrendingUp, Users, Grid2X2, UserRound } from 'lucide-react';
import { useEffect, useState, type ReactNode } from 'react';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { isLocale, localeNames, type TranslationKey } from '@/lib/next-touch/locales';
import { themeColor } from '@/lib/next-touch/appearance';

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
  const { t, palette, dark, locale } = useLocale();
  const path = useRouterState({ select: state => state.location.pathname });
  const { user } = useAuth();
  // The guide keeps the context chosen on Today, so its links open the same team or child.
  const ctx = useRouterState({ select: state => { const v = (state.location.search as Record<string, unknown>)['ctx']; return typeof v === 'string' ? v : undefined; } });
  // Today opens with the court-coloured top area, so the bar above it and the browser chrome take the same colour.
  const stage = path === '/';
  const [keyboard,setKeyboard]=useState(false);
  useEffect(()=>{
    const v=window.visualViewport;
    if(!v)return;
    const check=()=>{
      const field=document.activeElement;
      const editing=field instanceof HTMLElement&&(field.isContentEditable||field.matches('textarea,input:not([type=checkbox]):not([type=radio]):not([type=button]):not([type=submit])'));
      setKeyboard(!!editing&&v.scale===1&&window.innerHeight-v.height>150);
    };
    v.addEventListener('resize',check);document.addEventListener('focusin',check);document.addEventListener('focusout',check);
    return()=>{v.removeEventListener('resize',check);document.removeEventListener('focusin',check);document.removeEventListener('focusout',check);};
  },[]);
  const labels={he:{nav:'ניווט ראשי',skip:'דילוג לתוכן'},en:{nav:'Main navigation',skip:'Skip to content'},ru:{nav:'Основная навигация',skip:'К содержанию'}}[locale];

  useEffect(() => { document.querySelector('meta[name="theme-color"]')?.setAttribute('content', themeColor(palette, dark, stage)); }, [palette, dark, stage]);
  const nav = () => destinations.map(item => <Link key={item.path} to={item.path} className="nav-item" data-active={path === item.path} aria-current={path === item.path ? 'page' : undefined}><item.icon /><span>{t(item.key)}</span></Link>);
  return <EntryGate path={path} language={<LanguageSelector />} outlet={children}><div className="app-shell" data-stage={stage} data-keyboard={keyboard}>
    <FeatureJump /><a className="nt-skip" href="#nt-main">{labels.skip}</a>
    <header className="topbar">
      <Link to="/" className="wordmark" dir="ltr" aria-label="NEXT TOUCH"><span>NEXT TOUCH<i className="wordmark-dot">.</i></span></Link>
      <nav className="desktop-nav" aria-label={labels.nav}>{nav()}</nav>
      <div className="top-controls"><FeedbackEntry path={path}/><Link to="/guide" search={ctx ? { ctx } : {}} className="guide-button" title={t('guideOpen')} aria-current={path === '/guide' ? 'page' : undefined}><BookOpen aria-hidden /><span>{t('guide')}</span></Link><LanguageSelector /><Link to="/auth" className="guide-button" data-signed={!!user} aria-label={t('account')} title={t('account')}><UserRound aria-hidden /></Link></div>
    </header>
    <main id="nt-main" tabIndex={-1} className="main-content">{children}<footer className="shell-footer"><span>{t('footer')}</span><span>{t('privacy')}</span></footer></main>
    <nav className="mobile-nav" aria-label={labels.nav}>{nav()}</nav>
  </div></EntryGate>;
}
export function PageHeading({ title, subtitle }: { title: TranslationKey; subtitle?: TranslationKey }) {
  const { t } = useLocale();
  const { user } = useAuth();
  return <div className="page-heading"><div>{subtitle && <p className="eyebrow">{t(subtitle)}</p>}<h1>{t(title)}</h1></div>{!user && <span className="build-label"><span className="status-dot" />{t('preview')}</span>}</div>;
}