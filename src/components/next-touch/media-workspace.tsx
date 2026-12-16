import { useEffect, useRef, useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Film, Lock } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { formatClipTime } from '@/lib/next-touch/media-model';
import { addClipNote, cleanupMyStaleUploads, correctClipNote, finishClipUpload, getMediaWorkspace, grantClipViewer, removeClip, revokeClipViewer, setClipSharing, startClipUpload } from '@/lib/next-touch/media.functions';
import { loadClip } from '@/lib/next-touch/media-playback';

type Phase = 'idle' | 'uploading' | 'validating' | 'done' | 'duplicate' | 'rejected' | 'failed' | 'cancelled';
const errKey = (e: unknown): TranslationKey => { const m = e instanceof Error ? e.message : ''; return m === 'permission' ? 'clipPermissionDenied' : m === 'quota' ? 'clipQuota' : m === 'too_large' ? 'clip_reason_too_large' : 'clipDenied'; };

export function MediaWorkspace() {
  const { t } = useLocale(); const { user } = useAuth(); const load = useServerFn(getMediaWorkspace); const client = useQueryClient();
  const q = useQuery({ queryKey: ['media', user?.id], queryFn: () => load(), enabled: !!user });
  const [open, setOpen] = useState<string | null>(null);
  const cleanup = useServerFn(cleanupMyStaleUploads); const [cleaned, setCleaned] = useState<number | null>(null);
  if (!user) return <p className="text-sm text-muted-foreground">{t('clipDenied')}</p>;
  if (q.isError) return <p role="alert" className="auth-error">{t('failedAction')}</p>;
  const d = q.data; if (!d) return <p className="text-sm text-muted-foreground">…</p>;
  if (d.accountState !== 'approved') return <p className="text-sm">{t('clipDenied')}</p>;
  const refresh = () => client.invalidateQueries({ queryKey: ['media'] });
  return <div className="grid gap-4">
    <section className="setting-row"><div className="grid gap-1 text-sm"><p className="flex items-center gap-2 font-semibold"><Lock aria-hidden className="size-4" />{t('clipsHint')}</p><p>{t('clipPolicy')}</p><p>{t('clipNoAi')}</p><p>{t('clipWithdrawNote')}</p><p className="text-muted-foreground">{t('clipPublishOff')}</p></div></section>
    {(d.canPrivate || d.staffTeams.length > 0) && <Uploader data={d} onDone={refresh} />}
    <section className="grid gap-2" aria-labelledby="clip-list"><h2 id="clip-list" className="font-semibold">{t('clipList')}</h2>
      {!d.clips.length ? <p className="text-sm text-muted-foreground">{t('clipNone')}</p> : <ul className="grid gap-2">{d.clips.map(c => <li key={c.id} className="setting-row"><div className="grid w-full min-w-0 gap-2">
        <div className="flex flex-wrap items-center gap-2"><Film aria-hidden className="size-4" /><strong className="break-words">{c.title || '—'}</strong><span className="text-xs">{t(`clip_status_${c.status}` as TranslationKey)}</span>{c.duration_ms != null && c.status === 'available' && <span className="text-xs" dir="ltr">{formatClipTime(c.duration_ms)}</span>}<span className="text-xs text-muted-foreground">{t(c.context === 'team' ? 'clipTeam' : 'clipAdult')}</span>{c.context === 'team' && <span className="text-xs">{t(c.shared_with_subjects ? 'clipShared' : 'clipNotShared')}</span>}</div>
        {c.status === 'rejected' && c.rejection_reason && <p className="text-xs">{t(`clip_reason_${c.rejection_reason}` as TranslationKey)}</p>}
        {c.status === 'available' && <Button size="sm" variant="outline" className="justify-self-start" onClick={() => setOpen(open === c.id ? null : c.id)}>{t('clipPlay')}</Button>}
        {open === c.id && c.status === 'available' && <ClipDetail data={d} clipId={c.id} onChange={refresh} />}
      </div></li>)}</ul>}
      <Button size="sm" variant="ghost" className="justify-self-start" onClick={async () => { setCleaned((await cleanup()).cleaned); await refresh(); }}>{t('clipCleanup')}</Button>{cleaned != null && <p className="text-xs">{t('clipCleaned')} {cleaned}</p>}
    </section></div>;
}

type WS = Awaited<ReturnType<typeof getMediaWorkspace>>;
function Uploader({ data, onDone }: { data: WS; onDone: () => void }) {
  const { t } = useLocale(); const start = useServerFn(startClipUpload); const finish = useServerFn(finishClipUpload);
  const [ctx, setCtx] = useState<'adult_private' | 'team'>(data.canPrivate ? 'adult_private' : 'team');
  const [team, setTeam] = useState(data.staffTeams[0]?.id ?? ''); const [subjects, setSubjects] = useState<string[]>([]); const [allIdentified, setAll] = useState(false);
  const [title, setTitle] = useState(''); const [file, setFile] = useState<File | null>(null);
  const [phase, setPhase] = useState<Phase>('idle'); const [pct, setPct] = useState(0); const [msg, setMsg] = useState<TranslationKey | null>(null);
  const req = useRef<string>(crypto.randomUUID()); const xhr = useRef<XMLHttpRequest | null>(null);
  const roster = data.athletes.filter(a => a.team_id === team);
  const newRequest = () => { req.current = crypto.randomUUID(); };
  const run = async () => {
    if (!file) return; setMsg(null); setPct(0); setPhase('uploading');
    try {
      const s = await start({ data: { requestId: req.current, context: ctx, teamId: ctx === 'team' ? team : null, subjects: ctx === 'team' ? subjects : [], unknownSubjects: ctx === 'team' && !allIdentified, title, size: file.size } });
      await new Promise<void>((resolve, reject) => { const x = new XMLHttpRequest(); xhr.current = x; x.open('PUT', s.uploadUrl); x.setRequestHeader('content-type', file.type || 'video/mp4'); x.setRequestHeader('x-upsert', 'true'); x.upload.onprogress = e => e.lengthComputable && setPct(Math.round((e.loaded / e.total) * 100)); x.onload = () => (x.status < 300 ? resolve() : reject(new Error('upload'))); x.onerror = () => reject(new Error('upload')); x.onabort = () => reject(new Error('cancelled')); x.send(file); });
      setPhase('validating'); const r = await finish({ data: { id: s.id } });
      if (r.status === 'not_uploaded') throw new Error('upload');
      if (r.status === 'available') { setPhase('done'); setMsg('clipDone'); }
      else if (r.status === 'duplicate') { setPhase('duplicate'); setMsg('clipDuplicate'); }
      else { setPhase('rejected'); setMsg(`clip_reason_${r.reason}` as TranslationKey); }
      newRequest(); setFile(null); onDone();
    } catch (e) {
      const m = e instanceof Error ? e.message : '';
      if (m === 'cancelled') { setPhase('cancelled'); setMsg('clipCancelled'); } else if (m === 'upload') { setPhase('failed'); setMsg('clipUploadFailed'); } else { setPhase('failed'); setMsg(errKey(e)); newRequest(); }
    } finally { xhr.current = null; }
  };
  const busy = phase === 'uploading' || phase === 'validating';
  return <section className="setting-row" aria-labelledby="clip-new"><div className="grid w-full min-w-0 gap-2"><h2 id="clip-new" className="font-semibold">{t('clipNew')}</h2>
    <label className="grid gap-1 text-sm">{t('clipContext')}<select className="rounded-md border bg-background p-2" value={ctx} disabled={busy} onChange={e => { setCtx(e.target.value as typeof ctx); newRequest(); }}>{data.canPrivate && <option value="adult_private">{t('clipAdult')}</option>}{data.staffTeams.length > 0 && <option value="team">{t('clipTeam')}</option>}</select></label>
    {ctx === 'team' && <><select aria-label={t('clipTeam')} className="rounded-md border bg-background p-2" value={team} disabled={busy} onChange={e => { setTeam(e.target.value); setSubjects([]); newRequest(); }}>{data.staffTeams.map(x => <option key={x.id} value={x.id}>{x.name}</option>)}</select>
      <fieldset className="grid gap-1 text-sm"><legend>{t('clipSubjects')}</legend><p className="text-xs text-muted-foreground">{t('clipNeedsFilming')} {t('clipUnknownBlocked')}</p>{roster.map(a => <label key={a.id} className="flex items-center gap-2"><input type="checkbox" checked={subjects.includes(a.id)} disabled={busy} onChange={e => { setSubjects(e.target.checked ? [...subjects, a.id] : subjects.filter(x => x !== a.id)); newRequest(); }} />{a.name}</label>)}</fieldset>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" checked={allIdentified} disabled={busy} onChange={e => setAll(e.target.checked)} />{t('clipAllIdentified')}</label></>}
    <Input aria-label={t('clipTitle')} placeholder={t('clipTitle')} value={title} maxLength={120} disabled={busy} onChange={e => setTitle(e.target.value)} />
    <label className="grid gap-1 text-sm">{t('clipFile')}<input type="file" accept="video/mp4,video/quicktime" disabled={busy} onChange={e => { setFile(e.target.files?.[0] ?? null); newRequest(); setPhase('idle'); setMsg(null); }} /></label>
    <div className="flex flex-wrap gap-2">{!busy && <Button size="sm" disabled={!file || (ctx === 'team' && (!subjects.length || !allIdentified))} onClick={() => void run()}>{phase === 'failed' || phase === 'cancelled' ? t('clipRetry') : t('clipUpload')}</Button>}{phase === 'uploading' && <Button size="sm" variant="outline" onClick={() => xhr.current?.abort()}>{t('clipCancel')}</Button>}</div>
    {busy && <div className="grid gap-1" aria-live="polite"><progress max={100} value={phase === 'validating' ? undefined : pct} className="w-full" aria-label={t(phase === 'validating' ? 'clipValidating' : 'clipUploading')} /><span className="text-xs">{t(phase === 'validating' ? 'clipValidating' : 'clipUploading')} {phase === 'uploading' && <span dir="ltr">{pct}%</span>}</span></div>}
    {msg && <p role={phase === 'done' ? 'status' : 'alert'} className={phase === 'done' ? 'text-sm' : 'auth-error'}>{t(msg)}</p>}
  </div></section>;
}

function ClipDetail({ data, clipId, onChange }: { data: WS; clipId: string; onChange: () => void }) {
  const { t, locale } = useLocale(); const remove = useServerFn(removeClip); const share = useServerFn(setClipSharing); const grant = useServerFn(grantClipViewer); const revoke = useServerFn(revokeClipViewer); const add = useServerFn(addClipNote); const correct = useServerFn(correctClipNote);
  const clip = data.clips.find(c => c.id === clipId)!; const manage = clip.context === 'adult_private' ? clip.owner_id === data.userId : data.staffTeams.some(x => x.id === clip.team_id);
  const [url, setUrl] = useState<string | null>(null); const [err, setErr] = useState<TranslationKey | null>(null); const video = useRef<HTMLVideoElement | null>(null);
  const [at, setAt] = useState(0); const [body, setBody] = useState(''); const [vis, setVis] = useState<'staff' | 'learner'>(clip.context === 'team' ? 'staff' : 'learner'); const [lk, setLk] = useState(''); const [lid, setLid] = useState(''); const [grantee, setGrantee] = useState('');
  const [edit, setEdit] = useState<{ id: string; body: string; reason: string } | null>(null);
  // The clip is fetched with the session and held only in this page; the address is released when the player closes.
  useEffect(() => { let live = true; let made: string | null = null; setErr(null); setUrl(null);
    loadClip(clipId).then(u => { made = u; if (live) setUrl(u); else URL.revokeObjectURL(u); }).catch(() => { if (live) setErr('clipDenied'); });
    return () => { live = false; if (made) URL.revokeObjectURL(made); }; }, [clipId]);
  const act = async (f: () => Promise<unknown>) => { setErr(null); try { await f(); onChange(); } catch { setErr('clipDenied'); } };
  const subjectIds = data.subjects.filter(s => s.clip_id === clipId).map(s => s.athlete_id);
  const options = lk === 'goal' ? data.links.goal.filter(g => subjectIds.includes(g.athleteId)) : lk === 'exercise_version' ? data.links.exercise_version : lk === 'learn_version' ? data.links.learn_version : [];
  const notes = data.notes.filter(n => n.clip_id === clipId); const viewers = data.viewers.filter(v => v.clip_id === clipId && !v.revoked_at);
  const label = (k: string | null, id: string | null) => { if (!k || !id) return null; const all = [...data.links.exercise_version, ...data.links.learn_version, ...data.links.goal]; return `${t(`clipLink_${k}` as TranslationKey)}: ${all.find(x => x.id === id)?.label ?? id.slice(0, 8)}`; };
  return <div className="grid gap-2">
    {url ? <video ref={video} src={url} controls playsInline preload="metadata" className="w-full max-w-xl rounded-md bg-muted" onError={() => { setUrl(null); setErr('clipDenied'); }} /> : null}
    <p className="text-xs text-muted-foreground">{t('clipLinkExpires')}</p>
    {err && <p role="alert" className="auth-error">{t(err)}</p>}
    {manage && <div className="flex flex-wrap gap-2">{clip.context === 'team' && <Button size="sm" variant="outline" onClick={() => void act(() => share({ data: { id: clipId, shared: !clip.shared_with_subjects } }))}>{clip.shared_with_subjects ? t('clipNotShared') : t('clipShare')}</Button>}<Button size="sm" variant="destructive" onClick={() => { if (window.confirm(t('clipRemoveConfirm'))) void act(() => remove({ data: { id: clipId } })); }}>{t('clipRemove')}</Button></div>}
    {manage && clip.context === 'adult_private' && <div className="grid gap-1"><h3 className="text-sm font-semibold">{t('clipViewers')}</h3>{viewers.map(v => <div key={v.id} className="flex items-center gap-2 text-xs"><span dir="ltr" className="break-all">{v.grantee_id}</span><Button size="sm" variant="ghost" onClick={() => void act(() => revoke({ data: { id: v.id } }))}>{t('clipRevoke')}</Button></div>)}<div className="flex gap-2"><Input dir="ltr" aria-label={t('clipGrantViewer')} placeholder={t('clipGrantViewer')} value={grantee} onChange={e => setGrantee(e.target.value)} /><Button size="sm" disabled={!/^[0-9a-f-]{36}$/i.test(grantee)} onClick={() => void act(async () => { await grant({ data: { id: clipId, grantee } }); setGrantee(''); })}>{t('clipGrant')}</Button></div></div>}
    <h3 className="text-sm font-semibold">{t('clipNotes')}</h3>
    <ul className="grid gap-1">{notes.map(n => <li key={n.id} className="grid gap-1 rounded-md border p-2 text-sm"><div className="flex flex-wrap items-center gap-2"><button type="button" className="underline" dir="ltr" aria-label={`${t('clipJump')} ${formatClipTime(n.at_ms)}`} onClick={() => { if (video.current) video.current.currentTime = n.at_ms / 1000; }}>{formatClipTime(n.at_ms)}</button><span className="text-xs">{t(n.visibility === 'staff' ? 'clipNoteStaff' : 'clipNoteLearner')}</span>{label(n.link_kind, n.link_id) && <span className="text-xs text-muted-foreground">{label(n.link_kind, n.link_id)}</span>}</div><p className="whitespace-pre-wrap break-words">{n.body}</p>
      {manage && n.author_id === data.userId && (edit?.id === n.id ? <div className="grid gap-1"><Textarea aria-label={t('clipNoteBody')} value={edit.body} onChange={e => setEdit({ ...edit, body: e.target.value })} /><Input aria-label={t('clipCorrectReason')} placeholder={t('clipCorrectReason')} value={edit.reason} onChange={e => setEdit({ ...edit, reason: e.target.value })} /><Button size="sm" className="justify-self-start" disabled={edit.reason.trim().length < 3} onClick={() => void act(async () => { await correct({ data: { id: n.id, revision: n.revision, body: edit.body, visibility: n.visibility as 'staff' | 'learner', reason: edit.reason } }); setEdit(null); })}>{t('clipSave')}</Button></div> : <Button size="sm" variant="ghost" className="justify-self-start" onClick={() => setEdit({ id: n.id, body: n.body, reason: '' })}>{t('clipCorrect')}</Button>)}
      {data.history.filter(h => h.annotation_id === n.id).length > 0 && <details className="text-xs"><summary>{t('clipCorrections')}</summary>{data.history.filter(h => h.annotation_id === n.id).map(h => <p key={h.id}>{new Intl.DateTimeFormat(locale, { dateStyle: 'short', timeStyle: 'short' }).format(new Date(h.created_at))} — {h.reason}: «{String((h.before as { body?: string }).body ?? '')}»</p>)}</details>}</li>)}</ul>
    {manage && <div className="grid gap-2 rounded-md border p-2">
      <div className="flex flex-wrap items-center gap-2"><label className="text-sm">{t('clipNoteAt')} <span dir="ltr">{formatClipTime(at)}</span></label><Button size="sm" variant="outline" onClick={() => setAt(Math.round((video.current?.currentTime ?? 0) * 1000))}>{t('clipUseCurrent')}</Button></div>
      <Textarea aria-label={t('clipNoteBody')} placeholder={t('clipNoteBody')} value={body} maxLength={1000} onChange={e => setBody(e.target.value)} />
      {clip.context === 'team' && <select aria-label={t('clipNoteStaff')} className="rounded-md border bg-background p-2 text-sm" value={vis} onChange={e => setVis(e.target.value as typeof vis)}><option value="staff">{t('clipNoteStaff')}</option><option value="learner">{t('clipNoteLearner')}</option></select>}
      <div className="flex flex-wrap gap-2"><select aria-label={t('clipNoteLink')} className="rounded-md border bg-background p-2 text-sm" value={lk} onChange={e => { setLk(e.target.value); setLid(''); }}><option value="">{t('clipNoteLink')}: {t('clipLinkNone')}</option><option value="exercise_version">{t('clipLink_exercise_version')}</option><option value="learn_version">{t('clipLink_learn_version')}</option>{clip.context === 'team' && <option value="goal">{t('clipLink_goal')}</option>}</select>{lk && <select aria-label={t(`clipLink_${lk}` as TranslationKey)} className="min-w-0 max-w-full rounded-md border bg-background p-2 text-sm" value={lid} onChange={e => setLid(e.target.value)}><option value="">—</option>{options.map(o => <option key={o.id} value={o.id}>{o.label}</option>)}</select>}</div>
      <Button size="sm" className="justify-self-start" disabled={!body.trim() || (!!lk && !lid)} onClick={() => void act(async () => { await add({ data: { id: clipId, atMs: at, body, visibility: vis, linkKind: (lk || null) as 'goal' | null, linkId: lid || null } }); setBody(''); })}>{t('clipAddNote')}</Button>
    </div>}
  </div>;
}
