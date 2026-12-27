import {useRef,useState} from 'react';
import {useServerFn} from '@tanstack/react-start';
import {useQueryClient} from '@tanstack/react-query';
import {useLocale} from './locale-provider';
import {useAuth} from './auth-provider';
import {saveAcademyDraft} from '@/lib/next-touch/academy-drafts.functions';
const lessons=[{slug:'first_rally',title:{he:'הכדור הראשון',en:'The first rally',ru:'Первый розыгрыш'}},{slug:'rotation_basics',title:{he:'למה מסתובבים?',en:'Why rotate?',ru:'Зачем нужен переход?'}},{slug:'serve_receive',title:{he:'קבלת הגשה ביחד',en:'Serve receive together',ru:'Приём подачи вместе'}},{slug:'roles',title:{he:'תפקידים בכדורעף',en:'Volleyball roles',ru:'Амплуа в волейболе'}},{slug:'attack_foundations',title:{he:'מתחילים לתקוף',en:'Starting to attack',ru:'Начинаем атаковать'}}] as const;
const wording={he:{title:'הוספת טיוטות יסוד',info:'כל שיעור נשמר כטיוטה. לאחר השמירה בודק מורשה אחר בודק כל שפה בנפרד.',create:'שמירת טיוטה',exists:'כבר קיים',saved:'הטיוטה נשמרה וממתינה לבדיקה.',error:'השמירה לא אושרה. בדקו הרשאה ונסו שוב.',creating:'שומר…'},en:{title:'Add foundation drafts',info:'Each lesson is saved as a draft. After saving, a different authorised reviewer reviews each language separately.',create:'Save draft',exists:'Already exists',saved:'Draft saved and awaiting review.',error:'Save was not confirmed. Check permissions and retry.',creating:'Saving…'},ru:{title:'Добавить черновики основ',info:'Каждый урок сохраняется как черновик. Затем другой уполномоченный рецензент проверяет каждый язык отдельно.',create:'Сохранить черновик',exists:'Уже существует',saved:'Черновик сохранён и ожидает проверки.',error:'Сохранение не подтверждено. Проверьте права и повторите.',creating:'Сохранение…'}} as const;
export function AcademyDraftImport({existing}:{existing:string[]}){
 const {locale}=useLocale(),{user}=useAuth(),client=useQueryClient(),save=useServerFn(saveAcademyDraft);const w=wording[locale];
 const [busy,setBusy]=useState<string|null>(null);const [status,setStatus]=useState('');const pending=useRef(false);
 async function add(lesson:typeof lessons[number]){
  if(pending.current||existing.includes(lesson.slug))return;
  pending.current=true;setBusy(lesson.slug);setStatus('');
  try{await save({data:{slug:lesson.slug}});await client.invalidateQueries({queryKey:['learn',user?.id]});setStatus(w.saved);}catch{setStatus(w.error);}finally{pending.current=false;setBusy(null);}
 }
 return <details className="rounded-2xl border p-4" data-testid="academy-draft-import"><summary className="cursor-pointer font-semibold">{w.title}</summary><p className="my-3 text-sm">{w.info}</p><ul className="grid gap-2">{lessons.map(l=><li key={l.slug} className="flex flex-wrap items-center justify-between gap-2"><span>{l.title[locale]}</span><button type="button" className="min-h-11 rounded-lg border px-3 disabled:opacity-50" disabled={!!busy||existing.includes(l.slug)} onClick={()=>void add(l)}>{existing.includes(l.slug)?w.exists:busy===l.slug?w.creating:w.create}</button></li>)}</ul><p role="status" className="mt-3">{status}</p></details>;
}
