import {SetSimulator} from './set-simulator';
import {labels as simWords} from '@/lib/next-touch/set-words';
import { Volleyball } from 'lucide-react';
import { TeamPlay } from './team-play';
import {useSketch} from './play-sketch';
import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ChevronLeft, ChevronRight, Pause, Play, RotateCcw } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLocale } from './locale-provider';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { TACTICS_UI } from '@/lib/next-touch/tactics-locales';
import { PLAYERS, activeSix, afterRally, backMiddle, benchInfo, phaseKind, replaced, type Player, ATTACK_LINE, PHASES, ROLES, ROTATIONS, ZONES, ZONE_POINT, caption, clamp, nextRotation, positions, prevRotation, type Mode, type Point, type Role, type Rotation } from '@/lib/next-touch/tactics-model';

// Fixed drawing space; the court is never mirrored for right-to-left languages.
const W = 100, H = 126, PAD = 6, SIZE = 88, TOP = 8;
const X = (x: number) => PAD + SIZE * x; const Y = (y: number) => TOP + SIZE * y;
const STEP_MS = 1400; const NUDGE = 0.04;
/** Where the one waiting player is drawn: a marked bench beside the end line, never a seventh court slot. */
const BENCH: Point = { x: 0.14, y: 1.21 };
const COLORS = ['#baff43', '#6adaff', '#ff92d0'] as const;
const fill = (text: string, values: Record<string, string | number>) => text.replace(/\{(\w+)\}/g, (_, k: string) => String(values[k] ?? ''));

function useReducedMotion() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => { const q = window.matchMedia?.('(prefers-reduced-motion: reduce)'); if (!q) return; setReduced(q.matches); const on = () => setReduced(q.matches); q.addEventListener?.('change', on); return () => q.removeEventListener?.('change', on); }, []);
  return reduced;
}

/** 5–1 rotation lesson: anonymous role tokens, runs on the device only. The chosen role stays selected across every rotation and situation. */
export function TacticsBoard() {
  const { t, locale } = useLocale(); const reduced = useReducedMotion(); const u = TACTICS_UI[locale];
  const [sim,setSim]=useState(false);
  const [player, setPlayer] = useState<Player>('OH1'); const [rotation, setRotation] = useState<Rotation>(1); const [mode, setMode] = useState<Mode>('receive');
  const [step, setStep] = useState(0); const [playing, setPlaying] = useState(false); const [practice, setPractice] = useState<Record<Role, Point> | null>(null);
  const [exchange, setExchange] = useState<{ out: Player; into: Player } | null>(null); const [color, setColor] = useState<string>(COLORS[0]);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]); const svg = useRef<SVGSVGElement>(null); const drag = useRef<Role | null>(null);
  const phases = PHASES[mode]; const last = phases.length - 1; const phase = phases[Math.min(step, last)] ?? phases[0]!;
  const example = positions(rotation, mode, phase); const shown = practice ?? example;
  const sketch = useSketch(rotation+':'+mode+':'+phase, practice, setPractice, locale);
  const nextPhase = phases[step + 1]; const target = !practice && nextPhase ? positions(rotation, mode, nextPhase) : null;
  const middle = backMiddle(rotation); const libero = replaced(rotation, mode); const info = benchInfo(rotation, mode); const bench = info.off;
  const label = (r: Role): Player => r === libero ? 'L' : r; const six = activeSix(rotation, mode);
  const cap = caption(player === 'L' ? middle : player, rotation, mode); const off = player === bench;
  const stop = () => { timers.current.forEach(clearTimeout); timers.current = []; setPlaying(false); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  /** Any change of rotation or situation stops playback and discards the practice copy; it never moves a token by itself and never changes the chosen role. */
  const go = (fn: () => void) => { drag.current=null; stop(); setPractice(null); setStep(0); setExchange(null); fn(); };
  function rally(won: boolean) {
    const next = afterRally(rotation, mode, won); const nextBench = benchInfo(next.rotation, next.mode).off;
    go(() => { setRotation(next.rotation); setMode(next.mode); if (bench !== nextBench) setExchange({ out: nextBench, into: bench }); });
  }
  const runFrom = (from: number) => { stop(); setPractice(null); setStep(from); if (from >= last) return; setPlaying(true); for (let i = from + 1; i <= last; i++) timers.current.push(setTimeout(() => { setStep(i); if (i === last) setPlaying(false); }, STEP_MS * (i - from))); };
  const toStep = (n: number) => { stop(); setPractice(null); setStep(Math.max(0, Math.min(last, n))); };
  const move = (role: Role, p: Point) => setPractice(cur => (cur ? { ...cur, [role]: clamp(p) } : cur));
  const fromPointer = (e: PointerEvent): Point | null => { const matrix = svg.current?.getScreenCTM?.();
    if (matrix) {
      const p = new DOMPoint(e.clientX,e.clientY).matrixTransform(matrix.inverse());
      return { x:(p.x-PAD)/SIZE, y:(p.y-TOP)/SIZE };
    }
    const r = svg.current?.getBoundingClientRect(); if (!r || !r.width || !r.height) return null; return { x: ((e.clientX - r.left) / r.width * W - PAD) / SIZE, y: ((e.clientY - r.top) / r.height * H - TOP) / SIZE }; };
  const onKey = (role: Role) => (e: KeyboardEvent) => { if (!practice) return; const d = e.key === 'ArrowLeft' ? { x: -NUDGE, y: 0 } : e.key === 'ArrowRight' ? { x: NUDGE, y: 0 } : e.key === 'ArrowUp' ? { x: 0, y: -NUDGE } : e.key === 'ArrowDown' ? { x: 0, y: NUDGE } : null; if (!d) return; e.preventDefault(); sketch.checkpoint(practice); const p = practice[role]; move(role, { x: p.x + d.x, y: p.y + d.y }); };
  const back = info.back; const backText = fill(back.how === 'front' ? u.backFront : back.how === 'serve' ? u.backServe : u.backReceive, { r: back.rotation, z: back.zone, mb: middle });
  if(sim)return <SetSimulator rotation={rotation} mode={mode} player={player} onExit={()=>setSim(false)}/>;
  return <section className="tb" aria-labelledby="tb-title">
    <header className="tb-head"><h2 id="tb-title">{t('tbTitle')}</h2><p>{t('tbIntro')}</p></header>
    <button type="button" className="sim-launch" onClick={()=>{stop();setSim(true)}}><Volleyball aria-hidden/><span><b>{simWords.open[locale]}</b><small>{simWords.hint[locale]}</small></span><Play size={18} aria-hidden/></button>
    <div role="group" aria-label={t('tbPlayer')} className="tb-roles">{PLAYERS.map(r => <button key={r} type="button" data-role={r} aria-pressed={player === r} style={player === r ? { background: color } : undefined} onClick={() => { stop(); setPlayer(r); }}><b dir="ltr">{r}</b><span>{u.roles[r]}</span></button>)}</div>
    <div className="tb-setup">
      <div role="group" aria-label={t('tbMode')} className="seg seg-2">{(['receive', 'serve'] as const).map(m => <button key={m} type="button" aria-pressed={mode === m} onClick={() => go(() => setMode(m))}>{t(m === 'serve' ? 'tbServe' : 'tbReceive')}</button>)}</div>
      <div role="group" aria-label={t('tbRotation')} className="tb-rot">
        <div className="tb-rot-list" dir="ltr">{ROTATIONS.map(r => <button key={r} type="button" aria-pressed={rotation === r} onClick={() => go(() => setRotation(r))}>R{r}</button>)}</div>
        <button type="button" className="tb-chev" onClick={() => go(() => setRotation(prevRotation(rotation)))}><ChevronRight className="ltr:rotate-180" aria-hidden />{t('tbPrev')}</button>
        <button type="button" className="tb-chev" onClick={() => go(() => setRotation(nextRotation(rotation)))}>{t('tbNext')}<ChevronLeft className="ltr:rotate-180" aria-hidden /></button>
      </div>
    </div>
    {mode === 'receive' && !practice && !playing && <TeamPlay key={rotation} rotation={rotation} locale={locale} reduced={reduced} stopBoard={stop}/>}
    <div className="tb-answers" role="status" aria-live="polite" data-testid="tb-caption" data-off={off}>
      <p className="tb-who"><i style={{ background: color }} aria-hidden /><bdi dir="ltr">{player} · R{rotation}</bdi><span>· {u.roles[player]} · {t(mode === 'serve' ? 'tbServe' : 'tbReceive')}</span></p>
      {off ? <div className="tb-off"><strong>{u.off}</strong>
        <p>{player === 'L' ? fill(u.lWaits, { mb: middle }) : <>{u.by}: <bdi dir="ltr">L</bdi> · {t('tbZone')} <bdi dir="ltr">{info.zone}</bdi></>}</p>
        <p>{backText}</p><p className="tb-quiet">{u.noTask}</p></div>
      : <dl>
        <div><dt>{u.q1}</dt><dd>{t('tbStart')}: <bdi dir="ltr" className="tnum">{cap.zone}</bdi> · {t(cap.front ? 'tbFront' : 'tbBack')}</dd></div>
        <div><dt>{u.q2} <small>({u.example})</small></dt><dd>{t(`tbArea_${cap.destination}` as TranslationKey)}</dd></div>
        <div><dt>{u.q3}</dt><dd>{player === 'L' ? u.liberoJob : t(cap.job as TranslationKey)}{cap.serves && player !== 'L' ? ` ${t('tbServes')}` : ''}</dd></div>
      </dl>}
    </div>
    {practice && <p className="notice text-sm" role="status">{t('tbPracticeOn')}</p>}
    <div className="tb-tools">
      <Button className="min-h-11" variant="outline" aria-pressed={!!practice} onClick={() => { stop(); setPractice(practice ? null : { ...example }); }}>{t(practice ? 'tbPracticeOff' : 'tbPractice')}</Button>
      <Button className="min-h-11" variant="ghost" onClick={() => { stop(); setPractice(null); setStep(0); }}><RotateCcw aria-hidden />{t('tbReset')}</Button>
      <div role="group" aria-label={u.highlight} className="tb-colors"><span>{u.highlight}</span>{COLORS.map((c, i) => <button key={c} type="button" aria-label={u.colors[i]} aria-pressed={color === c} style={{ background: c }} onClick={() => setColor(c)}>{color === c ? '✓' : ''}</button>)}</div>
    </div>
    <div className="tb-court" dir="ltr">
      <p className="tb-tag" data-kind={phaseKind(phase)} dir={locale === 'he' ? 'rtl' : 'ltr'}>{phaseKind(phase) === 'contact' ? u.contact : u.move}</p>
      <svg ref={svg} role="group" aria-label={t('tbCourtLabel')} viewBox={`0 0 ${W} ${H}`} className="block h-auto max-h-[62vh] w-full select-none" style={{ direction: 'ltr', touchAction: practice ? 'none' : 'auto' }}
        onPointerMove={e => { if (!drag.current || !practice) return; const p = fromPointer(e); if (p) { if (sketch.start.current) { sketch.checkpoint(sketch.start.current); sketch.start.current=null; } move(drag.current,p); } }} onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>
        <defs><marker id="tb-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerUnits="userSpaceOnUse" markerWidth="4" markerHeight="4" orient="auto-start-reverse"><path d="M0 0L10 5L0 10z" className="fill-foreground" /></marker></defs>
        <rect x={X(0)} y={Y(0)} width={SIZE} height={SIZE} rx="1" className="tb-floor" strokeWidth="0.8" />
        <rect x={X(0)} y={Y(0)} width={SIZE} height={SIZE * ATTACK_LINE} className="tb-front" />
        <line x1={X(0) - 3} y1={Y(0)} x2={X(1) + 3} y2={Y(0)} className="stroke-foreground" strokeWidth="2" />
        <text x={X(0.5)} y={Y(0) - 2.5} textAnchor="middle" fontSize="4" className="fill-muted-foreground">{t('tbNet')}</text>
        <line x1={X(0)} y1={Y(ATTACK_LINE)} x2={X(1)} y2={Y(ATTACK_LINE)} className="stroke-foreground" strokeWidth="0.6" strokeDasharray="2 1.5" />
        {ZONES.map(z => <text key={z} data-zone={z} x={X(ZONE_POINT[z].x) - 12} y={Y(ZONE_POINT[z].y) - 9} fontSize="5" className="fill-muted-foreground" aria-hidden>{z}</text>)}
        <g data-bench-area aria-hidden><rect x={X(0)} y={Y(1.1)} width={SIZE * 0.3} height={SIZE * 0.22} rx="2" className="tb-bench" strokeWidth="0.5" strokeDasharray="1.5 1.5" /><text x={X(0.3) + 2} y={Y(1.22)} fontSize="3.6" className="fill-muted-foreground">{u.bench}</text></g>
        {practice && sketch.arrows && ROLES.map(r => {
          const a=example[r], b=practice[r], dx=X(b.x)-X(a.x), dy=Y(b.y)-Y(a.y);
          const d=Math.hypot(dx,dy);
          if(d<0.1) return null;
          const end=Math.max(0,d-8);
          return <g key={r} data-route={r} pointerEvents="none" aria-hidden="true" transform={`translate(${X(a.x)} ${Y(a.y)}) rotate(${Math.atan2(dy,dx)*180/Math.PI})`}>
            <circle r="2" fill="#152040" stroke="#66f4d3" strokeWidth="0.75"/>
            {end>2 && <><path d={`M2 0 H${end}`} stroke="#152040" strokeWidth="1.8"/><path d={`M2 0 H${end}`} stroke="#66f4d3" strokeWidth="0.9" strokeDasharray="2 1"/><path d={`M${end} 0 l-4 -2 v4 z`} fill="#66f4d3" stroke="#152040" strokeWidth=".45"/></>}
          </g>
        })}
        {target && ROLES.map(r => { const a = example[r]; const b = target[r]; if (a.x === b.x && a.y === b.y) return null; const mine = label(r) === player; return <line key={`a-${r}`} data-arrow={r} x1={X(a.x)} y1={Y(a.y)} x2={X(b.x)} y2={Y(b.y)} className={mine ? 'tb-path-mine' : 'stroke-muted-foreground'} strokeWidth={mine ? 1.6 : 0.6} strokeDasharray={mine ? undefined : '1.5 1.5'} markerEnd="url(#tb-arrow)" />; })}
        {PLAYERS.map(id => {
          const r = id === 'L' ? middle : id; const waiting = id === bench; const p = waiting ? BENCH : shown[r]; const sel = id === player;
          const tag = exchange?.out === id ? u.out : exchange?.into === id ? u.into : null;
          return <g key={id} data-token={waiting ? undefined : r} data-bench={waiting ? true : undefined} data-selected={sel} data-display={id} transform={reduced ? `translate(${X(p.x)} ${Y(p.y)})` : undefined} style={reduced ? undefined : { transform: `translate(${X(p.x)}px, ${Y(p.y)}px)`, transition: !practice ? 'transform 640ms cubic-bezier(.22,.68,.2,1)' : 'none', cursor: practice ? 'grab' : 'pointer' }}
            {...(practice && !waiting ? { tabIndex: 0, role: 'button', 'aria-label': `${t('tbToken')} ${id}, ${t('tbMoveHint')}`, onKeyDown: onKey(r), onPointerDown: (e: PointerEvent) => { if (drag.current || e.isPrimary===false) return; sketch.start.current = practice; drag.current = r; (e.currentTarget as Element).setPointerCapture?.(e.pointerId); } } : { role: 'button', tabIndex: 0, 'aria-pressed': sel, onClick: () => setPlayer(id), onKeyDown: (e: KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPlayer(id); } }, 'aria-label': waiting ? `${id} · ${u.roles[id]} · ${u.off}` : `${id} · ${u.roles[id]}, ${t('tbZone')} ${caption(r, rotation, mode).zone}` })}>
            {sel && <circle r="10.5" fill="none" stroke={color} strokeWidth="1.4" className="tb-halo" />}
            <circle style={sel ? { fill: color, stroke: '#101528' } : undefined} r={sel ? 7.5 : 6} className={id === 'L' ? 'fill-amber-300 stroke-slate-950' : sel ? 'fill-primary stroke-foreground' : 'fill-background stroke-foreground'} strokeWidth={sel ? 1.4 : 0.7} />
            <text style={sel ? { fill: '#101528' } : undefined} textAnchor="middle" dominantBaseline="central" fontSize={id.length > 2 ? 4 : 5} fontWeight="800" className={id === 'L' ? 'fill-slate-950' : sel ? 'fill-primary-foreground' : 'fill-foreground'}>{id}</text>
            {tag && <text data-exchange={exchange?.out === id ? 'out' : 'in'} y="12.5" textAnchor="middle" fontSize="3.4" fontWeight="700" className="fill-foreground">{tag}</text>}
          </g>; })}
      </svg>
    </div>
    {sketch.controls}
    <div className="tb-phase">
      <div role="group" aria-label={t('tbPhase')} className="seg" style={{ gridTemplateColumns: `repeat(${phases.length},minmax(0,1fr))` }}>{phases.map((p, i) => <button key={p} type="button" aria-pressed={phase === p} onClick={() => toStep(i)}>{t(`tbPhase_${p}` as TranslationKey)}</button>)}</div>
      <div className="tb-transport">
        <Button variant="outline" className="min-h-11" disabled={step === 0 || !!practice} onClick={() => toStep(step - 1)}><ChevronRight className="ltr:rotate-180" aria-hidden />{u.prevStep}</Button>
        {!reduced && (playing ? <Button className="min-h-11" onClick={stop}><Pause aria-hidden />{u.pause}</Button> : <Button className="min-h-11" disabled={!!practice} onClick={() => runFrom(step >= last ? 0 : step)}>{step > 0 ? <RotateCcw aria-hidden /> : <Play aria-hidden />}{t(step > 0 ? 'tbReplay' : 'tbPlay')}</Button>)}
        <Button variant="outline" className="min-h-11" disabled={step >= last || !!practice} onClick={() => toStep(step + 1)}>{u.nextStep}<ChevronLeft className="ltr:rotate-180" aria-hidden /></Button>
      </div>
      <p className="tb-quiet" aria-live="polite"><bdi dir="ltr" className="tnum">{u.step} {Math.min(step, last) + 1}/{phases.length}</bdi>{reduced && !practice ? ` · ${t('tbReduced')}` : ''}</p>
    </div>
    <div className="tb-exchange" aria-live="polite">
      <p className="tb-swap"><bdi dir="ltr">{libero ? `L ↔ ${middle}` : `${middle} · ${u.server}`}</bdi><span>{libero ? fill(u.lPlays, { mb: middle, z: info.zone }) : fill(u.lWaits, { mb: middle })}</span></p>
      {exchange && <p key={exchange.out + exchange.into} className={reduced ? 'tb-swap-now' : 'tb-swap-now nt-pane'} role="status" data-testid="tb-exchange">{u.exchange} · {u.out} <bdi dir="ltr">{exchange.out}</bdi> · {u.into} <bdi dir="ltr">{exchange.into}</bdi></p>}
      <div aria-label={u.six} role="group" className="tb-six" dir="ltr">{([4, 3, 2, 5, 6, 1] as const).map(z => <div key={z} data-slot={z} data-mine={six[z] === player}><small>{z}</small><b>{six[z]}</b></div>)}</div>
      <p className="tb-quiet" data-testid="tb-bench">{u.bench}: <bdi dir="ltr">{bench}</bdi> · {backText}</p>
    </div>
    <div className="tb-rally"><h3>{u.rally}</h3>
      <div className="tb-rally-buttons">
        <Button data-rally="won" className="min-h-12 h-auto whitespace-normal" onClick={() => rally(true)}>{mode === 'serve' ? u.wonServe : u.wonReceive}</Button>
        <Button data-rally="lost" className="min-h-12 h-auto whitespace-normal" variant="outline" onClick={() => rally(false)}>{mode === 'serve' ? u.lostServe : u.lostReceive}</Button>
      </div>
      <p className="tb-quiet">{u.rule}</p>
    </div>
    <details className="tb-about"><summary>{u.about}</summary>
      <p>{t('tbIllustrative')}</p><p>{u.convention}</p><p>{t('tbR1Note')} {t('tbStepNote')}</p>
      <h3>{t('tbRoles')}</h3><ul><li>{u.liberoRole}</li>{(['S', 'OPP', 'OH', 'MB'] as const).map(k => <li key={k}>{t(`tbRole_${k}`)}</li>)}</ul>
    </details>
  </section>;
}
