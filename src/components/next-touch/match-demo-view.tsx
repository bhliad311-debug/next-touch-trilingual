import { useEffect, useMemo, useState } from 'react';
import { ArrowUpRight, Volleyball } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createMatchEngine, demoMatchData, DEMO_TEAM, type DemoData } from '@/lib/next-touch/match-demo';
import type { MatchPort } from '@/lib/next-touch/match-center-model';
import type { Locale } from '@/lib/next-touch/locales';
import { MATCH_COPY } from '@/lib/next-touch/match-center-locales';
import { MatchCenter } from './match-center';

/** A user-controlled synthetic demo, usable without an account. Never calls a server, never reads a real roster. */
export function MatchDemo({ locale }: { locale: Locale }) {
  const [started, start] = useState(false); const [generation, reset] = useState(0); const c = MATCH_COPY[locale];
  return <section className="mc-demo-launch"><div className="mc-demo-intro"><Volleyball /><span>{c.demo}</span><h2>{c.title}</h2><p>{c.demoNote}</p>{!started ? <Button className="mc-primary" onClick={() => start(true)}>{c.startDemo}<ArrowUpRight /></Button> : <Button variant="outline" onClick={() => { reset(n => n + 1); }}>{c.demoReset}</Button>}</div>{started && <DemoRun key={generation} locale={locale} />}</section>;
}
function DemoRun({ locale }: { locale: Locale }) {
  const [data, setData] = useState<DemoData | null>(null); const [failed, fail] = useState(false); const c = MATCH_COPY[locale];
  useEffect(() => { let live = true; void demoMatchData().then(d => { if (live) setData(d); }).catch(() => { if (live) fail(true); }); return () => { live = false; }; }, []);
  return data ? <DemoCenter key={data.teamId} data={data} locale={locale} /> : <p role={failed ? 'alert' : 'status'}>{failed ? c.unavailable : c.loading}</p>;
}
function DemoCenter({ data, locale }: { data: DemoData; locale: Locale }) {
  const runtime = useMemo(() => {
    const engine = createMatchEngine(data); let fail = false;
    // A failed request and retry exercise the same UI path and the same operation id. No request actually leaves the page.
    const decorate = <K extends keyof MatchPort>(key: K) => (...args: Parameters<MatchPort[K]>) => {
      if (fail && !['workspace', 'match', 'statistics'].includes(key)) { fail = false; return Promise.reject(new Error('Synthetic save failed')); }
      return (engine[key] as (...a: Parameters<MatchPort[K]>) => ReturnType<MatchPort[K]>)(...args);
    };
    const port = Object.fromEntries((Object.keys(engine) as (keyof MatchPort)[]).map(k => [k, decorate(k)])) as unknown as MatchPort;
    return { port, fault: () => { fail = true; } };
  }, [data]);
  return <MatchCenter port={runtime.port} scope="synthetic-demo" teamId={DEMO_TEAM} teamName={MATCH_COPY[locale].demoTeam} c={MATCH_COPY[locale]} locale={locale} synthetic fault={runtime.fault} />;
}
