import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Link } from '@tanstack/react-router';
import { LifeBuoy, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { HABITS, dayStates, isoDay, lastDays, reminderDue, summary, type Habit } from '@/lib/next-touch/habits-model';
import { acknowledgeConcern, getHabitsWorkspace, raiseConcern, reviewWellnessVersion, saveAdultItem, saveHabitGoal, setHabitDay } from '@/lib/next-touch/habits.functions';

type WS = Awaited<ReturnType<typeof getHabitsWorkspace>>;
type CardText = { title: string; summary: string; points: string[]; caution: string };
const since = () => { const d = new Date(); d.setDate(d.getDate() - 7); return isoDay(d); };
function useHabits() { const { user } = useAuth(); const load = useServerFn(getHabitsWorkspace); return useQuery({ queryKey: ['habits', user?.id], queryFn: () => load({ data: { since: since() } }), enabled: !!user }); }

/** Compact Today card: gentle reminders only, never pressure. */
export function TodayHabits() {
  const { t } = useLocale(); const q = useHabits(); const d = q.data;
  if (!d || d.accountState !== 'approved') return null;
  const today = isoDay(new Date()); const now = new Date();
  const active = d.goals.filter(g => g.active);
  const due = active.filter(g => reminderDue(g, now, dayStates(d.logs, g.habit, [today])[0] ?? 'not_recorded'));
  return <section className="grid gap-2" aria-labelledby="today-habits"><h3 id="today-habits" className="font-semibold">{t('habits')}</h3>
    {!active.length ? <p className="text-sm text-muted-foreground">{t('habitNone')}</p> : <ul className="grid gap-1 text-sm">{active.map(g => <li key={g.habit}>{t(`habit_${g.habit}` as TranslationKey)}: {t(`state_${dayStates(d.logs, g.habit, [today])[0]}` as TranslationKey)}</li>)}</ul>}
    {due.map(g => <p key={g.habit} className="text-sm" role="status">{t('habitReminderNow').replace('{h}', t(`habit_${g.habit}` as TranslationKey))}</p>)}
    <Button asChild size="sm" variant="outline" className="justify-self-start"><Link to="/habits">{t('habitsOpen')}</Link></Button></section>;
}

export function HabitsWorkspace() {
  const { t } = useLocale(); const { user } = useAuth(); const q = useHabits(); const client = useQueryClient(); const [err, setErr] = useState(false);
  if (!user) return <p className="text-sm text-muted-foreground">{t('clipDenied')}</p>;
  if (q.isError) return <p role="alert" className="auth-error">{t('failedAction')}</p>;
  const d = q.data; if (!d) return <p className="text-sm text-muted-foreground">…</p>;
  if (d.accountState !== 'approved') return <p className="text-sm">{t('clipDenied')}</p>;
  const act = async (f: () => Promise<unknown>) => { setErr(false); try { await f(); await client.invalidateQueries({ queryKey: ['habits'] }); } catch { setErr(true); } };
  return <div className="grid gap-4">
    <section className="setting-row"><div className="grid gap-1 text-sm"><p>{t('habitsHint')}</p><p className="flex items-center gap-2"><Lock aria-hidden className="size-4" />{t('habitsPrivate')}</p><p className="text-muted-foreground">{t('habitNoPush')}</p></div></section>
    {err && <p role="alert" className="auth-error">{t('habitsSaveFailed')}</p>}
    <HabitTracker d={d} act={act} />
    <Concern d={d} act={act} />
    <Education d={d} act={act} />
    {d.adult && <AdultArea d={d} act={act} />}
  </div>;
}
type P = { d: WS; act: (f: () => Promise<unknown>) => Promise<void> };
function HabitTracker({ d, act }: P) {
  const { t, locale } = useLocale(); const save = useServerFn(saveHabitGoal); const mark = useServerFn(setHabitDay);
  const days = lastDays(new Date(), 7); const today = days[6]!;
  const [drafts, setDrafts] = useState<Record<string, { target: string; reminders: boolean; time: string }>>({});
  return <section className="grid gap-2" aria-labelledby="habit-choose"><h2 id="habit-choose" className="font-semibold">{t('habitChoose')}</h2>
    <ul className="grid gap-2">{HABITS.map((h: Habit) => { const g = d.goals.find(x => x.habit === h); const on = !!g?.active; const dr = drafts[h] ?? { target: g?.target ?? '', reminders: g?.reminders ?? false, time: g?.reminder_time?.slice(0, 5) ?? '' }; const states = dayStates(d.logs, h, days); const s = summary(states);
      return <li key={h} className="setting-row"><div className="grid w-full min-w-0 gap-2"><div className="flex flex-wrap items-center justify-between gap-2"><strong>{t(`habit_${h}` as TranslationKey)}</strong><Button size="sm" variant={on ? 'ghost' : 'outline'} onClick={() => void act(() => save({ data: { habit: h, target: dr.target, reminders: dr.reminders, reminderTime: dr.time || null, active: !on } }))}>{on ? t('habitStop') : t('habitTrack')}</Button></div>
        {on && <>
          <div className="flex flex-wrap items-center gap-2"><Input aria-label={`${t('habitTarget')} — ${t(`habit_${h}` as TranslationKey)}`} placeholder={t('habitTarget')} maxLength={120} value={dr.target} onChange={e => setDrafts({ ...drafts, [h]: { ...dr, target: e.target.value } })} className="min-w-0 flex-1" />
            <label className="flex items-center gap-1 text-sm"><input type="checkbox" checked={dr.reminders} onChange={e => setDrafts({ ...drafts, [h]: { ...dr, reminders: e.target.checked } })} />{t('habitReminders')}</label>
            {dr.reminders && <Input type="time" aria-label={t('habitReminderTime')} value={dr.time} onChange={e => setDrafts({ ...drafts, [h]: { ...dr, time: e.target.value } })} className="w-28" dir="ltr" />}
            <Button size="sm" onClick={() => void act(() => save({ data: { habit: h, target: dr.target, reminders: dr.reminders, reminderTime: dr.time || null, active: true } }))}>{t('adultSave')}</Button></div>
          <div className="flex flex-wrap items-center gap-2 text-sm"><span>{t('habitToday')}: <b>{t(`state_${states[6]}` as TranslationKey)}</b></span>
            <Button size="sm" variant="outline" aria-pressed={states[6] === 'done'} onClick={() => void act(() => mark({ data: { habit: h, day: today, state: 'done', note: '' } }))}>{t('habitDone')}</Button>
            <Button size="sm" variant="outline" aria-pressed={states[6] === 'skipped'} onClick={() => void act(() => mark({ data: { habit: h, day: today, state: 'skipped', note: '' } }))}>{t('habitSkipped')}</Button>
            {states[6] !== 'not_recorded' && <Button size="sm" variant="ghost" onClick={() => void act(() => mark({ data: { habit: h, day: today, state: null, note: '' } }))}>{t('habitClear')}</Button>}</div>
          <div className="text-xs"><span className="me-2">{t('habitWeek')}:</span><span className="inline-flex flex-wrap gap-1">{days.map((day, i) => <span key={day} className="rounded border px-1" title={day}>{new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(new Date(day + 'T12:00:00'))} {states[i] === 'done' ? '✓' : states[i] === 'skipped' ? '–' : '·'}<span className="sr-only"> {t(`state_${states[i]}` as TranslationKey)}</span></span>)}</span>
            <p className="text-muted-foreground">{t('habitSummary').replace('{d}', String(s.done)).replace('{s}', String(s.skipped)).replace('{n}', String(s.notRecorded))}</p></div>
        </>}</div></li>; })}</ul></section>;
}
function Education({ d, act }: P) {
  const { t, locale } = useLocale(); const review = useServerFn(reviewWellnessVersion); const [note, setNote] = useState<Record<string, string>>({}); const [reviewErr, setReviewErr] = useState<string | null>(null);
  const latest = d.cards.map(c => ({ card: c, v: d.versions.find(v => v.card_id === c.id) })).filter(x => x.v);
  return <section className="grid gap-2" aria-labelledby="well-learn"><h2 id="well-learn" className="font-semibold">{t('wellLearn')}</h2><p className="text-xs text-muted-foreground">{t('wellNoEffect')}</p>
    {!latest.length ? <p className="text-sm">{t('wellAwaiting')}</p> : <ul className="grid gap-2">{latest.map(({ card, v }) => { const ver = v!; const approved = d.approval[ver.id]?.[locale] === 'approved'; const tx = (ver.texts as Record<string, CardText>)[locale];
      if (!approved && !d.author) return null;
      return <li key={card.id} className="setting-row"><article className="grid w-full min-w-0 gap-1 text-sm"><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold">{tx?.title ?? card.slug}</h3><span className="rounded border px-1 text-xs">{approved ? t('wellApproved') : t('wellDraft')}</span><span className="text-xs text-muted-foreground">v{ver.version} · {t('wellRelated')}: {t(`habit_${card.topic}` as TranslationKey)}</span></div>
        {tx ? <><p>{tx.summary}</p><ul className="list-disc ps-5">{tx.points.map((p, i) => <li key={i}>{p}</li>)}</ul><p className="text-xs">{tx.caution}</p></> : <p>{t('wellNotApprovedLocale')}</p>}
        <details className="text-xs"><summary>{t('wellSources')}</summary><p>{ver.sources}</p></details>
        {d.author && !approved && <div className="grid gap-1 border-t pt-2"><span className="text-xs font-semibold">{t('wellReview')} ({locale})</span><Input aria-label={t('wellReviewNote')} placeholder={t('wellReviewNote')} value={note[ver.id] ?? ''} onChange={e => setNote({ ...note, [ver.id]: e.target.value })} /><div className="flex flex-wrap gap-2">{(['approved', 'changes_requested', 'rejected'] as const).map(dec => <Button key={dec} size="sm" variant="outline" onClick={async () => { setReviewErr(null); try { await review({ data: { versionId: ver.id, locale, decision: dec, note: note[ver.id] ?? '' } }); await act(async () => {}); } catch { setReviewErr(ver.id); } }}>{t(dec === 'approved' ? 'wellApprove' : dec === 'rejected' ? 'wellReject' : 'wellChanges')}</Button>)}</div>{reviewErr === ver.id && <p role="alert" className="auth-error">{t('wellReviewDenied')}</p>}</div>}
      </article></li>; })}</ul>}
    {!d.author && latest.length > 0 && latest.every(x => d.approval[x.v!.id]?.[locale] !== 'approved') && <p className="text-sm">{t('wellAwaiting')}</p>}
    <Button asChild size="sm" variant="ghost" className="justify-self-start"><Link to="/training" search={{ mode: 'learn' }}>{t('openLearn')}</Link></Button>
  </section>;
}
function AdultArea({ d, act }: P) {
  const { t } = useLocale(); const save = useServerFn(saveAdultItem);
  const [kind, setKind] = useState<'personal_goal' | 'professional_plan'>('personal_goal'); const [source, setSource] = useState<'entered_from_professional' | 'user_provided_document'>('entered_from_professional');
  const [title, setTitle] = useState(''); const [body, setBody] = useState(''); const [label, setLabel] = useState('');
  return <section className="setting-row" aria-labelledby="adult-area"><div className="grid w-full min-w-0 gap-2"><h2 id="adult-area" className="font-semibold">{t('adultArea')}</h2><p className="text-xs">{t('adultHint')}</p>
    {!d.items.length ? <p className="text-sm text-muted-foreground">{t('adultNone')}</p> : <ul className="grid gap-1">{d.items.map(i => <li key={i.id} className="rounded-md border p-2 text-sm"><div className="flex flex-wrap items-center gap-2"><strong>{i.title}</strong><span className="text-xs">{t(i.kind === 'personal_goal' ? 'adultGoal' : 'adultPlan')} · {t(`src_${i.source}` as TranslationKey)}{i.professional_label ? ` · ${i.professional_label}` : ''}</span></div>{i.body && <p className="whitespace-pre-wrap break-words">{i.body}</p>}{i.kind === 'professional_plan' && <p className="text-xs text-muted-foreground">{t('adultUnverified')}</p>}<Button size="sm" variant="ghost" onClick={() => void act(() => save({ data: { id: i.id, kind: i.kind as 'personal_goal', title: i.title, body: i.body, source: i.source as 'self', label: i.professional_label, archive: true } }))}>{t('adultArchive')}</Button></li>)}</ul>}
    <div className="flex flex-wrap gap-2"><select aria-label={t('adultSource')} className="rounded-md border bg-background p-2 text-sm" value={kind} onChange={e => setKind(e.target.value as typeof kind)}><option value="personal_goal">{t('adultGoal')}</option><option value="professional_plan">{t('adultPlan')}</option></select>
      {kind === 'professional_plan' && <select aria-label={t('adultSource')} className="rounded-md border bg-background p-2 text-sm" value={source} onChange={e => setSource(e.target.value as typeof source)}><option value="entered_from_professional">{t('src_entered_from_professional')}</option><option value="user_provided_document">{t('src_user_provided_document')}</option></select>}</div>
    <Input aria-label={t('adultTitle')} placeholder={t('adultTitle')} maxLength={120} value={title} onChange={e => setTitle(e.target.value)} />
    <Textarea aria-label={t('adultBody')} placeholder={t('adultBody')} maxLength={3000} value={body} onChange={e => setBody(e.target.value)} />
    {kind === 'professional_plan' && <><Input aria-label={t('adultLabel')} placeholder={t('adultLabel')} maxLength={120} value={label} onChange={e => setLabel(e.target.value)} /><p className="text-xs text-muted-foreground">{t('adultUnverified')}</p></>}
    <Button size="sm" className="justify-self-start" disabled={!title.trim()} onClick={() => void act(async () => { await save({ data: { id: null, kind, title, body, source: kind === 'personal_goal' ? 'self' : source, label: kind === 'personal_goal' ? '' : label, archive: false } }); setTitle(''); setBody(''); setLabel(''); })}>{t('adultSave')}</Button>
  </div></section>;
}
function Concern({ d, act }: P) {
  const { t, locale } = useLocale(); const send = useServerFn(raiseConcern); const ack = useServerFn(acknowledgeConcern);
  const memberTeams = d.teams; const [team, setTeam] = useState(memberTeams[0]?.id ?? ''); const [cat, setCat] = useState<'uncomfortable' | 'talk_to_coach'>('talk_to_coach'); const [body, setBody] = useState(''); const [share, setShare] = useState(false); const [sent, setSent] = useState(false);
  const mine = d.concerns.filter(c => c.author_id === d.userId); const inbox = d.concerns.filter(c => d.staffTeams.includes(c.team_id) && c.author_id !== d.userId);
  const fmt = (s: string) => new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(s));
  if (!memberTeams.length) return null;
  return <section className="setting-row" aria-labelledby="concern"><div className="grid w-full min-w-0 gap-2"><h2 id="concern" className="flex items-center gap-2 font-semibold"><LifeBuoy aria-hidden className="size-4" />{t('concern')}</h2>
    <p className="text-xs">{t('concernHint')}</p><p className="text-xs font-semibold">{t('concernNotEmergency')}</p>
    <p className="text-xs">{t('concernContact')}: {d.contact ?? t('notConfigured')}</p>
    {memberTeams.length > 1 && <select aria-label={t('concernTeam')} className="rounded-md border bg-background p-2 text-sm" value={team} onChange={e => setTeam(e.target.value)}>{memberTeams.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
    <fieldset className="flex flex-wrap gap-3 text-sm"><label className="flex items-center gap-1"><input type="radio" name="concern-cat" checked={cat === 'talk_to_coach'} onChange={() => setCat('talk_to_coach')} />{t('concernTalk')}</label><label className="flex items-center gap-1"><input type="radio" name="concern-cat" checked={cat === 'uncomfortable'} onChange={() => setCat('uncomfortable')} />{t('concernUncomfortable')}</label></fieldset>
    <Textarea aria-label={t('concernBody')} placeholder={t('concernBody')} maxLength={500} value={body} onChange={e => setBody(e.target.value)} />
    <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={share} onChange={e => setShare(e.target.checked)} />{t('concernShare')}</label>
    <Button size="sm" className="justify-self-start" disabled={!share || !team} onClick={() => void act(async () => { await send({ data: { teamId: team, category: cat, body, share } }); setBody(''); setShare(false); setSent(true); })}>{t('concernSend')}</Button>
    {sent && <p role="status" className="text-sm">{t('concernSent')}</p>}
    {mine.length > 0 && <><h3 className="text-sm font-semibold">{t('concernMine')}</h3><ul className="grid gap-1 text-xs">{mine.map(c => <li key={c.id}>{fmt(c.created_at)} · {t(c.category === 'uncomfortable' ? 'concernUncomfortable' : 'concernTalk')} · {c.acknowledged_at ? t('concernAcked') : t('concernOpen')}</li>)}</ul></>}
    {inbox.length > 0 && <><h3 className="text-sm font-semibold">{t('concernInbox')}</h3><ul className="grid gap-1 text-sm">{inbox.map(c => <li key={c.id} className="rounded-md border p-2"><div className="text-xs">{fmt(c.created_at)} · {t(c.category === 'uncomfortable' ? 'concernUncomfortable' : 'concernTalk')} · {c.acknowledged_at ? t('concernAcked') : t('concernOpen')}</div>{c.body && <p className="whitespace-pre-wrap break-words">{c.body}</p>}{!c.acknowledged_at && <Button size="sm" variant="outline" onClick={() => void act(() => ack({ data: { id: c.id } }))}>{t('concernAck')}</Button>}</li>)}</ul></>}
  </div></section>;
}
