import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { Button } from '@/components/ui/button';
import { useLocale } from './locale-provider';
import type { TranslationKey } from '@/lib/next-touch/locales';
import { QUEUE_LOCALES, changedParts, filterQueue, reviewGate, type QueueDomain, type QueueFilter, type QueueRow, type QueueState, type Scope } from '@/lib/next-touch/review-queue';

const STATE_KEY = { draft: 'lDraft', approved: 'lApproved', missing: 'lMissing', changes_requested: 'lChanges', rejected: 'lRejected' } as const;
type Props = { rows: QueueRow[]; scopes: Scope[]; userId: string; textOf: (versionId: string, locale: string) => unknown; gapsOf?: (row: QueueRow) => string[]; openLesson: (slug: string) => void };

/** Read-only staff queue. It shows state, scope and history and links to the version; decisions stay in the version's own review box. */
export function ReviewQueue({ rows, scopes, userId, textOf, gapsOf, openLesson }: Props) {
  const { t } = useLocale();
  const [f, setF] = useState<QueueFilter>({ domain: '', locale: '', state: '' }); const [open, setOpen] = useState('');
  const list = filterQueue(rows, f); const active = scopes.filter(s => !s.revoked_at);
  const domains = [...new Set(rows.map(r => r.domain))];
  const Sel = ({ label, value, options, set }: { label: TranslationKey; value: string; options: [string, string][]; set: (v: string) => void }) => <label className="grid min-w-0 gap-1 text-sm">{t(label)}<select className="admin-select" value={value} onChange={e => set(e.target.value)}><option value="">{t('rqAll')}</option>{options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select></label>;
  return <section className="grid gap-3 border-t border-border pt-4" aria-labelledby="rq-title">
    <div><h3 id="rq-title" className="font-semibold">{t('rqTitle')}</h3><p className="text-xs text-muted-foreground">{t('rqHint')}</p></div>
    <p className="text-sm">{t('rqScope')}: {active.length ? active.map(s => `${t(`rq_${s.domain}` as TranslationKey)} · ${s.locale}`).join(', ') : t('rqNoScopeAny')}</p>
    <div className="grid grid-cols-3 gap-2">
      <Sel label="rqDomain" value={f.domain} set={v => setF({ ...f, domain: v as QueueDomain | '' })} options={domains.map(d => [d, t(`rq_${d}` as TranslationKey)])} />
      <Sel label="rqLocale" value={f.locale} set={v => setF({ ...f, locale: v as QueueFilter['locale'] })} options={QUEUE_LOCALES.map(l => [l, l])} />
      <Sel label="rqState" value={f.state} set={v => setF({ ...f, state: v as QueueState | '' })} options={(Object.keys(STATE_KEY) as QueueState[]).map(s => [s, t(STATE_KEY[s])])} />
    </div>
    {!list.length ? <p className="text-sm text-muted-foreground">{t('rqEmpty')}</p> : <ul className="grid gap-2">{list.map(r => { const id = `${r.versionId}|${r.locale}`; const gate = reviewGate(r, userId, scopes); const gaps = gapsOf?.(r) ?? [];
      const diff = r.previousVersionId ? changedParts(textOf(r.previousVersionId, r.locale), textOf(r.versionId, r.locale)) : null;
      return <li key={id} className="grid gap-2 border-b border-border pb-3 text-sm">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-start gap-2"><div className="min-w-0"><p className="break-words font-semibold">{r.title}</p><p className="text-xs text-muted-foreground">{t(`rq_${r.domain}` as TranslationKey)} · {r.locale} · v{r.version} · {t(STATE_KEY[r.state])}</p></div><Button size="sm" variant="outline" aria-expanded={open === id} onClick={() => setOpen(open === id ? '' : id)}>{t('rqOpen')}</Button></div>
        {open === id && <div className="notice grid gap-2">
          <p>{r.liveVersion === null ? t('rqLiveNone') : `${t('rqLive')} ${r.liveVersion}`}</p>
          <p className={gate.allowed ? '' : 'text-muted-foreground'}>{gate.allowed ? t('rqCanReview') : t(`rq_${gate.reason}` as TranslationKey)}</p>
          {gaps.length > 0 && <p>{t('rqGaps')}: {gaps.map(g => t(`rq_${g}` as TranslationKey)).join(', ')}</p>}
          <p><span className="font-semibold">{t('rqCompare')}: </span>{diff === null ? t('rqNoPrev') : diff.length ? `${t('rqChanged')}: ${diff.join(', ')}` : t('rqNoChange')}</p>
          <div><p className="font-semibold">{t('rqHistory')}</p>{!r.history.length ? <p className="text-muted-foreground">{t('rqNoHistory')}</p> : <ul>{r.history.map((h, i) => <li key={i} className="break-words"><bdi dir="ltr">{h.created_at.slice(0, 10)}</bdi> · {t(STATE_KEY[h.decision as QueueState] ?? 'lDraft')}{h.note ? ` · ${h.note}` : ''}</li>)}</ul>}</div>
          {r.state !== 'missing' && (r.domain === 'learn' && r.slug ? <Button size="sm" className="justify-self-start" onClick={() => openLesson(r.slug as string)}>{t('openCourt')}</Button> : <Button asChild size="sm" className="justify-self-start"><Link to="/training" search={{ mode: 'library' }}>{t('library')}</Link></Button>)}
        </div>}
      </li>; })}</ul>}
  </section>;
}
