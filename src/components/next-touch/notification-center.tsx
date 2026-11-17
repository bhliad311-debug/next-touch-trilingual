import { useState } from 'react';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { useServerFn } from '@tanstack/react-start';
import { Bell } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import { useAuth } from './auth-provider';
import { useLocale } from './locale-provider';
import { getNotifications, markNotificationsRead, saveOrganizationSettings } from '@/lib/next-touch/notifications.functions';
import { getTeamWorkspace } from '@/lib/next-touch/team.functions';
import type { TranslationKey } from '@/lib/next-touch/locales';
/** In-app notices only carry a generic kind, never names or content. */
export function NotificationCenter(){const {t,locale}=useLocale();const {user}=useAuth();const load=useServerFn(getNotifications);const mark=useServerFn(markNotificationsRead);const client=useQueryClient();const q=useQuery({queryKey:['notifications',user?.id],queryFn:()=>load(),enabled:!!user,refetchInterval:30000});const [err,setErr]=useState(false);
 if(!user)return null;const read=async(ids:string[]|null)=>{setErr(false);try{await mark({data:{ids}});await client.invalidateQueries({queryKey:['notifications']});}catch{setErr(true);}};
 const items=q.data?.items??[];const unread=items.filter(i=>!i.read_at);
 return <section className="setting-row" aria-labelledby="notif-title"><div className="grid min-w-0 gap-2"><h2 id="notif-title" className="flex items-center gap-2"><Bell aria-hidden/>{t('notifications')}{unread.length>0&&<span className="text-sm">({unread.length})</span>}</h2><p className="text-xs text-muted-foreground">{t('notifOutbound')}</p>
  {q.isError?<p role="alert" className="auth-error">{t('failedAction')}</p>:!items.length?<p className="text-sm text-muted-foreground">{t('noNotifications')}</p>:<ul className="grid gap-1">{items.map(i=><li key={i.id} className={`flex flex-wrap items-center gap-2 text-sm ${i.read_at?'text-muted-foreground':'font-semibold'}`}><span>{t(`notif_${i.kind}` as TranslationKey)}</span><time className="text-xs">{new Intl.DateTimeFormat(locale,{dateStyle:'short',timeStyle:'short'}).format(new Date(i.created_at))}</time>{!i.read_at&&<Button size="sm" variant="ghost" onClick={()=>void read([i.id])}>{t('markRead')}</Button>}</li>)}</ul>}
  {unread.length>1&&<Button size="sm" variant="outline" className="justify-self-start" onClick={()=>void read(null)}>{t('markAllRead')}</Button>}{err&&<p role="alert" className="auth-error">{t('failedAction')}</p>}</div></section>;}
/** Owner-entered operator contact and retention policy; nothing is invented when empty. */
export function OrganizationSettings(){const {t}=useLocale();const {user}=useAuth();const load=useServerFn(getTeamWorkspace);const save=useServerFn(saveOrganizationSettings);const q=useQuery({queryKey:['team-workspace',user?.id,''],queryFn:()=>load({data:{}}),enabled:!!user});const [contact,setC]=useState<string|null>(null);const [retention,setR]=useState<string|null>(null);const [state,setState]=useState<'idle'|'ok'|'err'>('idle');
 const d=q.data;if(!d)return null;const s=d.settings;
 return <section className="setting-row"><div className="grid min-w-0 gap-2"><h2>{t('orgSettings')}</h2><p className="text-sm">{t('operatorContact')}: {s?.operator_contact??t('notConfigured')}</p><p className="text-sm whitespace-pre-wrap">{t('retentionPolicy')}: {s?.retention_policy??t('notConfigured')}</p>
  {d.owner&&<div className="grid gap-2"><Input aria-label={t('operatorContact')} value={contact??s?.operator_contact??''} onChange={e=>setC(e.target.value)}/><Textarea aria-label={t('retentionPolicy')} value={retention??s?.retention_policy??''} onChange={e=>setR(e.target.value)}/><p className="text-xs text-muted-foreground">{t('orgSettingsNote')}</p><Button size="sm" className="justify-self-start" onClick={async()=>{setState('idle');try{await save({data:{contact:contact??s?.operator_contact??'',retention:retention??s?.retention_policy??''}});await q.refetch();setState('ok');}catch{setState('err');}}}>{t('saveSettings')}</Button>{state==='ok'&&<p role="status" className="auth-feedback">{t('teamSaved')}</p>}{state==='err'&&<p role="alert" className="auth-error">{t('failedAction')}</p>}</div>}</div></section>;}
