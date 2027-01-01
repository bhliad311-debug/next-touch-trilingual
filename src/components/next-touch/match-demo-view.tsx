import {MatchCompare} from './match-compare';
import { CoachReports } from "./coach-reports";
import {SystemPicker} from './rally-court';
import type {System} from '@/lib/next-touch/guided-rally';
import { PerformanceProfile } from './performance-profile';
import { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, RotateCcw, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { createMatchEngine, demoMatchData, DEMO_LIBERO, DEMO_ORDER, DEMO_SIDES, DEMO_TEAM } from '@/lib/next-touch/match-demo';
import { eligible, toLineup, type LineupDraft, type MatchPort } from '@/lib/next-touch/match-center-model';
import type { Side } from '@/lib/next-touch/match-model';
import type { Locale } from '@/lib/next-touch/locales';
import { MATCH_COPY } from '@/lib/next-touch/match-center-locales';
import { MatchCenter } from './match-center';

/**
 * Quick rehearsal, synthetic engine only: the same three commands the manual setup sends (save, start, open the set)
 * with the invented sides and order, side B serving. It scores nothing itself and can never reach a real match.
 */
export async function prepareReadySet(port: MatchPort): Promise<string> {
  const id = crypto.randomUUID(); const op = () => crypto.randomUUID();
  const roster = eligible((await port.workspace(DEMO_TEAM)).roster); const active = new Set(roster.map(r => r.id));
  await port.save({ id, teamId: DEMO_TEAM, operationId: op(), revision: 0, match: { kind: 'internal', homeLabel: '', awayLabel: '', scheduledAt: null, participants: roster.map(r => ({ athleteId: r.id, side: DEMO_SIDES[r.jersey_number ?? 0] ?? 0 })) } });
  const draft = await port.match(id); if (!draft.match) throw new Error('Demo match missing');
  await port.command({ matchId: id, operationId: op(), revision: draft.match.revision, command: { action: 'start' } });
  const d = await port.match(id); if (!d.match) throw new Error('Demo match missing');
  const pool = (s: Side) => d.participants.filter(p => p.side === s && active.has(p.athlete_id));
  const line = (s: Side): LineupDraft => { const find = (n: number) => pool(s).find(p => p.jersey_number === n)?.id ?? null; return { slots: (DEMO_ORDER[s] as number[]).map(find), libero: find(DEMO_LIBERO[s] as number) }; };
  const home = toLineup(line(0), pool(0)); const away = toLineup(line(1), pool(1)); if (!home || !away) throw new Error('Demo lineup incomplete');
  await port.command({ matchId: id, operationId: op(), revision: d.match.revision, command: { action: 'open_set', firstServingSide: 1, lineups: { home, away } } });
  return id;
}
/** Original linework: half a court seen from the end line, with the net and one ball path. */
function CourtMark() {
  return <svg className="mc-demo-art" viewBox="0 0 200 120" aria-hidden focusable="false"><g fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M44 22H156L192 112H8Z" /><path d="M33 50H167" opacity=".7" /><path d="M30 22H170" strokeWidth="4" /><path d="M30 22V8M170 22V8M30 8H170" opacity=".6" />
    <path d="M52 92C84 20 132 20 150 60" strokeDasharray="4 6" opacity=".8" /><circle cx="152" cy="66" r="8" /></g></svg>;
}

/** A user-controlled synthetic demo, usable without an account. Never calls a server, never reads a real roster. Refresh resets it. */
export function MatchDemo({ locale }: { locale: Locale }) {
  const [run, setRun] = useState<null | 'manual' | 'quick'>(null); const [generation, reset] = useState(0); const c = MATCH_COPY[locale]; const top = useRef<HTMLElement>(null);
  const [mode,choose]=useState<System>("classic");
  const [profile, openProfile] = useState(false);
  if (profile) return <PerformanceProfile locale={locale} close={()=>openProfile(false)} />;
  return <section className="mc-demo-launch" ref={top}><div className="mc-demo-intro" data-running={!!run}><CourtMark /><span>{c.demo}</span><h2>{c.title}</h2>
    {!run ? <><p>{c.demoNote}</p><div className="mc-demo-choices">
      <MatchCompare locale={locale}/>
              <CoachReports locale={locale} />
      <Button variant="outline" data-open-profile onClick={()=>openProfile(true)}>{{he:'פרופיל ביצועים לדוגמה',en:'Sample player profile',ru:'Пример профиля игрока'}[locale]}<ArrowUpRight /></Button>
      <Button className="mc-primary" onClick={() => setRun('manual')}>{c.startDemo}<ArrowUpRight /></Button><small>{c.demoManual}</small>
      <SystemPicker mode={mode} locale={locale} choose={choose}/>
      <Button className="mc-demo-quick" variant="outline" data-quick-demo onClick={() => setRun('quick')}><Zap aria-hidden />{c.quickDemo}</Button><small>{c.quickNote}</small>
    </div></> : <div className="mc-demo-running"><Button variant="outline" onClick={() => reset(n => n + 1)}><RotateCcw aria-hidden />{c.demoReset}</Button><Button variant="ghost" onClick={() => { setRun(null); top.current?.scrollIntoView?.({ block: 'start' }); }}>{c.demoBack}</Button></div>}
  </div>{run && <DemoRun mode={mode} key={run + generation} locale={locale} quick={run === 'quick'} />}</section>;
}
type Runtime = { port: MatchPort; fault: () => void; matchId?: string };
function DemoRun({ locale, quick,mode }: { mode:System;locale: Locale; quick: boolean }) {
  const [runtime, setRuntime] = useState<Runtime | null>(null); const [failed, fail] = useState(false); const c = MATCH_COPY[locale];
  useEffect(() => { let live = true; void (async () => {
    const engine = createMatchEngine(await demoMatchData()); let broken = false;
    // A failed request and retry exercise the same UI path and the same operation id. No request actually leaves the page.
    const decorate = <K extends keyof MatchPort>(key: K) => (...args: Parameters<NonNullable<MatchPort[K]>>) => {
      if (broken && !['workspace', 'match', 'statistics'].includes(key)) { broken = false; return Promise.reject(new Error('Synthetic save failed')); }
      return (engine[key] as (...a: Parameters<NonNullable<MatchPort[K]>>) => ReturnType<NonNullable<MatchPort[K]>>)(...args);
    };
    const port = Object.fromEntries((Object.keys(engine) as (keyof MatchPort)[]).map(k => [k, decorate(k)])) as unknown as MatchPort;
    const matchId = quick ? await prepareReadySet(port) : undefined;
    if (live) setRuntime({ port, fault: () => { broken = true; }, ...(matchId ? { matchId } : {}) });
  })().catch(() => { if (live) fail(true); }); return () => { live = false; }; }, [quick]);
  return runtime ? <MatchCenter initialSetters={quick&&mode==='51'?[1,4]:[0,0]} port={runtime.port} scope="synthetic-demo" teamId={DEMO_TEAM} teamName={c.demoTeam} c={c} locale={locale} synthetic fault={runtime.fault} matchId={runtime.matchId} /> : <p role={failed ? 'alert' : 'status'} className="mc-muted">{failed ? c.unavailable : quick ? c.demoPreparing : c.loading}</p>;
}
