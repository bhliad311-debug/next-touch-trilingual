import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Button } from '@/components/ui/button';
import { useLocale } from './locale-provider';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { zoneOf, isFront, ATTACK_LINE, PHASES, ROLES, ROTATIONS, ZONES, ZONE_POINT, caption, clamp, nextRotation, positions, prevRotation, type Mode, type Point, type Role, type Rotation } from '@/lib/next-touch/tactics-model';

// Fixed drawing space; the court is never mirrored for right-to-left languages.
const W = 100, H = 126, PAD = 6, SIZE = 88, TOP = 8;
const X = (x: number) => PAD + SIZE * x; const Y = (y: number) => TOP + SIZE * y;
const STEP_MS = 1400; const NUDGE = 0.04;

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => { const q = window.matchMedia?.('(prefers-reduced-motion: reduce)'); if (!q) return; setReduced(q.matches); const on = () => setReduced(q.matches); q.addEventListener?.('change', on); return () => q.removeEventListener?.('change', on); }, []);
  return reduced;
}

/** 5–1 rotation board: anonymous role tokens, runs on the device only. */
export function TacticsBoard() {
  const { t, locale } = useLocale(); const reduced = useReducedMotion();
  const [player, setPlayer] = useState<'OH1' | 'OH2'>('OH1'); const [rotation, setRotation] = useState<Rotation>(1); const [mode, setMode] = useState<Mode>('receive');
  const [step, setStep] = useState(0); const [playing, setPlaying] = useState(false); const [practice, setPractice] = useState<Record<Role, Point> | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]); const svg = useRef<SVGSVGElement>(null); const drag = useRef<Role | null>(null);
  const phases = PHASES[mode]; const phase = phases[Math.min(step, phases.length - 1)] ?? phases[0]!;
  const example = positions(rotation, mode, phase); const shown = practice ?? example;
  const nextPhase = phases[step + 1]; const target = !practice && nextPhase ? positions(rotation, mode, nextPhase) : null;
  const middle = (['MB1','MB2'] as const).find(r => !isFront(zoneOf(rotation,r)))!;
  const libero = mode === 'serve' && zoneOf(rotation,middle) === 1 ? null : middle;
  const label = (r: Role) => r === libero ? 'L' : r;
  const cap = caption(player, rotation, mode);
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; setPlaying(false); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  /** Any change of rotation, situation or player stops playback and discards the practice copy; it never moves a token by itself. */
  const go = (fn: () => void) => { stop(); setPractice(null); setStep(0); fn(); };
  const play = () => { stop(); setPractice(null); setStep(0); setPlaying(true); phases.slice(1).forEach((_, i) => timers.current.push(setTimeout(() => { setStep(i + 1); if (i + 2 === phases.length) setPlaying(false); }, STEP_MS * (i + 1)))); };
  const move = (role: Role, p: Point) => setPractice(cur => (cur ? { ...cur, [role]: clamp(p) } : cur));
  const fromPointer = (e: PointerEvent): Point | null => { const r = svg.current?.getBoundingClientRect(); if (!r || !r.width || !r.height) return null; return { x: ((e.clientX - r.left) / r.width * W - PAD) / SIZE, y: ((e.clientY - r.top) / r.height * H - TOP) / SIZE }; };
  const onKey = (role: Role) => (e: KeyboardEvent) => { if (!practice) return; const d = e.key === 'ArrowLeft' ? { x: -NUDGE, y: 0 } : e.key === 'ArrowRight' ? { x: NUDGE, y: 0 } : e.key === 'ArrowUp' ? { x: 0, y: -NUDGE } : e.key === 'ArrowDown' ? { x: 0, y: NUDGE } : null; if (!d) return; e.preventDefault(); const p = practice[role]; move(role, { x: p.x + d.x, y: p.y + d.y }); };
  const Pick = <V extends string | number>({ label, value, options, onPick }: { label: TranslationKey; value: V; options: [V, string][]; onPick: (v: V) => void }) => <div role="group" aria-label={t(label)} className="grid gap-1"><span className="text-xs text-muted-foreground">{t(label)}</span><div className="flex flex-wrap gap-1">{options.map(([v, l]) => <Button key={String(v)} size="sm" className="min-h-11 min-w-11" variant={value === v ? 'default' : 'outline'} aria-pressed={value === v} onClick={() => onPick(v)}>{l}</Button>)}</div></div>;
  return <section className="grid gap-4" aria-labelledby="tb-title">
    <div><h2 id="tb-title" className="text-xl font-semibold">{t('tbTitle')}</h2><p className="text-sm text-muted-foreground">{t('tbIntro')}</p></div>
    <p className="notice text-xs">{t('tbIllustrative')}</p>
    <div className="grid gap-3 sm:grid-cols-2">
      <Pick label="tbPlayer" value={player} options={[['OH1', 'OH1'], ['OH2', 'OH2']]} onPick={v => go(() => setPlayer(v))} />
      <Pick label="tbMode" value={mode} options={[['receive', t('tbReceive')], ['serve', t('tbServe')]]} onPick={v => go(() => setMode(v))} />
      <div className="grid gap-1 sm:col-span-2"><Pick label="tbRotation" value={rotation} options={ROTATIONS.map(r => [r, `R${r}`] as [Rotation, string])} onPick={v => go(() => setRotation(v))} />
        <div className="flex flex-wrap gap-1"><Button size="sm" variant="ghost" onClick={() => go(() => setRotation(prevRotation(rotation)))}>{t('tbPrev')}</Button><Button size="sm" variant="ghost" onClick={() => go(() => setRotation(nextRotation(rotation)))}>{t('tbNext')}</Button></div></div>
      <div className="sm:col-span-2"><Pick label="tbPhase" value={phase} options={phases.map(p => [p, t(`tbPhase_${p}` as TranslationKey)] as [typeof p, string])} onPick={v => { stop(); setPractice(null); setStep(phases.indexOf(v)); }} /></div>
    </div>
    <div className="grid gap-1 border border-border p-3 text-sm" role="status" aria-live="polite" data-testid="tb-caption">
      <p className="font-semibold"><bdi dir="ltr">{player} · R{rotation}</bdi> · {t(mode === 'serve' ? 'tbServe' : 'tbReceive')}</p>
      <p>{t('tbStart')}: <bdi dir="ltr" className="font-semibold">{cap.zone}</bdi> · {t('tbRow')}: {t(cap.front ? 'tbFront' : 'tbBack')}</p>
      <p>{t('tbMoveTo')}: {t(`tbArea_${cap.destination}` as TranslationKey)}</p>
      <p>{t('tbJob')}: {t(cap.job as TranslationKey)}</p>
      {cap.serves && <p>{t('tbServes')}</p>}
    </div>
    <div className="flex flex-wrap items-center gap-2 text-sm font-semibold" aria-live="polite">
      <bdi dir="ltr" className="rounded-full bg-amber-300 px-3 py-1 text-slate-950">{libero ? 'L ↔ ' + middle : middle}</bdi>
      {libero ? ({he:'ליברו במקום שחקן האמצע באזור ',en:'Libero replaces middle in zone ',ru:'Либеро вместо центрального в зоне '})[locale] + zoneOf(rotation,middle)
        : ({he:'שחקן האמצע מגיש. הליברו מחוץ למגרש.',en:'Middle serving. Libero off court.',ru:'Центральный подаёт. Либеро вне площадки.'})[locale]}
    </div>
    <div dir="ltr" className="mx-auto w-full max-w-md">
      <svg ref={svg} role="group" aria-label={t('tbCourtLabel')} viewBox={`0 0 ${W} ${H}`} className="block h-auto max-h-[62vh] w-full select-none" style={{ direction: 'ltr', touchAction: practice ? 'none' : 'auto' }}
        onPointerMove={e => { if (!drag.current || !practice) return; const p = fromPointer(e); if (p) move(drag.current, p); }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <defs><marker id="tb-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="fill-foreground" /></marker></defs>
        <rect x={X(0)} y={Y(0)} width={SIZE} height={SIZE} className="fill-muted stroke-foreground" strokeWidth="0.8" />
        <line x1={X(0) - 3} y1={Y(0)} x2={X(1) + 3} y2={Y(0)} className="stroke-foreground" strokeWidth="2" />
        <text x={X(0.5)} y={Y(0) - 2.5} textAnchor="middle" fontSize="4" className="fill-muted-foreground">{t('tbNet')}</text>
        <line x1={X(0)} y1={Y(ATTACK_LINE)} x2={X(1)} y2={Y(ATTACK_LINE)} className="stroke-foreground" strokeWidth="0.6" strokeDasharray="2 1.5" />
        {ZONES.map(z => <text key={z} data-zone={z} x={X(ZONE_POINT[z].x) - 12} y={Y(ZONE_POINT[z].y) - 9} fontSize="5" className="fill-muted-foreground" aria-hidden>{z}</text>)}
        {target && ROLES.map(r => { const a = example[r]; const b = target[r]; if (a.x === b.x && a.y === b.y) return null; return <line key={`a-${r}`} data-arrow={r} x1={X(a.x)} y1={Y(a.y)} x2={X(b.x)} y2={Y(b.y)} className={r === player ? 'stroke-primary' : 'stroke-muted-foreground'} strokeWidth={r === player ? 1.4 : 0.6} strokeDasharray={r === player ? undefined : '1.5 1.5'} markerEnd="url(#tb-arrow)" />; })}
        {ROLES.map(r => { const p = shown[r]; const sel = r === player;
          return <g key={r} data-token={r} data-display={label(r)} transform={reduced ? `translate(${X(p.x)} ${Y(p.y)})` : undefined} style={reduced ? undefined : { transform: `translate(${X(p.x)}px, ${Y(p.y)}px)`, transition: !practice && step > 0 ? `transform 720ms cubic-bezier(.22,.68,.2,1)` : 'none', cursor: practice ? 'grab' : 'default' }}
            {...(practice ? { tabIndex: 0, role: 'button', 'aria-label': `${t('tbToken')} ${label(r)}, ${t('tbMoveHint')}`, onKeyDown: onKey(r), onPointerDown: (e: PointerEvent) => { drag.current = r; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); } } : { role: 'img', 'aria-label': `${label(r)}, ${t('tbZone')} ${caption(r, rotation, mode).zone}` })}>
            <circle r={sel ? 7.5 : 6} className={r === libero ? 'fill-amber-300 stroke-slate-950' : sel ? 'fill-primary stroke-foreground' : 'fill-background stroke-foreground'} strokeWidth={sel ? 1.2 : 0.7} />
            <text textAnchor="middle" dominantBaseline="central" fontSize={label(r).length > 2 ? 4 : 5} fontWeight="700" className={r === libero ? 'fill-slate-950' : sel ? 'fill-primary-foreground' : 'fill-foreground'}>{label(r)}</text>
          </g>; })}
      </svg>
    </div>
    {practice && <p className="notice text-sm" role="status">{t('tbPracticeOn')}</p>}
    {reduced && !practice && <p className="text-xs text-muted-foreground">{t('tbReduced')}</p>}
    <div className="flex flex-wrap gap-2">
      {!reduced && <Button className="min-h-11" disabled={playing || !!practice} onClick={play}>{t(step > 0 ? 'tbReplay' : 'tbPlay')}</Button>}
      <Button className="min-h-11" variant="outline" onClick={() => { stop(); setPractice(null); setStep(0); }}>{t('tbReset')}</Button>
      <Button className="min-h-11" variant="outline" aria-pressed={!!practice} onClick={() => { stop(); setPractice(practice ? null : { ...example }); }}>{t(practice ? 'tbPracticeOff' : 'tbPractice')}</Button>
    </div>
    <p className="text-xs text-muted-foreground">{t('tbR1Note')} {t('tbStepNote')}</p>
    <details className="text-sm"><summary className="cursor-pointer font-semibold">{t('tbRoles')}</summary><ul className="mt-2 grid gap-1"><li>L – {({he:"ליברו, קבלה והגנה בקו האחורי",ru:"Либеро, приём и защита",en:"Libero, passing and back-row defence"})[locale]}</li>{(['S', 'OPP', 'OH', 'MB'] as const).map(k => <li key={k}>{t(`tbRole_${k}`)}</li>)}</ul></details>
  </section>;
}
