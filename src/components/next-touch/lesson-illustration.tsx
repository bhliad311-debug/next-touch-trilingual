import {useLocale} from './locale-provider';
const copy={
 he:{receive:{title:'כדור בין שני מקבלים',desc:'לפני ההגשה מסכמים מי אחראי לכדור ביניהם. קוראים מוקדם ופועלים לפי הכלל שקבע המאמן.',net:'רשת',left:'מקבל א׳',right:'מקבל ב׳',seam:'אזור משותף'},attack:{title:'בוחרים יעד פנוי',desc:'מסתכלים על המסירה ועל ההגנה, ונעים לכדור. בתרגול הזה מסומן יעד פנוי לדוגמה.',net:'רשת',left:'תוקף',right:'מוסר',seam:'יעד לדוגמה'}},
 en:{receive:{title:'A ball between two passers',desc:'Agree who covers the seam before the serve. Call early and follow the coach’s team rule.',net:'Net',left:'Passer A',right:'Passer B',seam:'Shared space'},attack:{title:'Choose an open target',desc:'Watch the set and the defence, then move to the ball. This example marks one possible target.',net:'Net',left:'Hitter',right:'Setter',seam:'Example target'}},
 ru:{receive:{title:'Мяч между принимающими',desc:'До подачи договоритесь, кто отвечает за пространство между вами. Подскажите заранее и следуйте правилу тренера.',net:'Сетка',left:'Приём A',right:'Приём B',seam:'Общая зона'},attack:{title:'Выбираем свободную цель',desc:'Смотрите на передачу и защиту, затем двигайтесь к мячу. Здесь отмечена одна возможная цель.',net:'Сетка',left:'Атакующий',right:'Связующий',seam:'Пример цели'}}
} as const;
export function LessonIllustration({kind}:{kind:'receive'|'attack'}){
 const {locale}=useLocale();const w=copy[locale][kind];
 return <figure className="rounded-2xl border bg-card p-4" data-testid={`illustration-${kind}`}>
  <figcaption className="font-bold">{w.title}</figcaption><p className="mt-1 text-sm">{w.desc}</p>
  <div role="img" aria-label={w.desc} className="mx-auto mt-3 max-w-xs" dir="ltr">
   <div className="relative">
   <svg viewBox="0 0 300 170" className="w-full rounded-lg border-2 border-foreground bg-primary/10" aria-hidden="true">
    <path d="M0 3H300 M0 85H300" stroke="currentColor" strokeWidth="3" fill="none"/>
    {kind==='receive'?<><ellipse cx="150" cy="120" rx="27" ry="41" fill="var(--primary)" opacity=".16"/><circle cx="75" cy="125" r="14" fill="var(--primary)"/><circle cx="225" cy="125" r="14" fill="var(--primary)"/><circle cx="150" cy="105" r="7" fill="var(--foreground)"/></>:<><circle cx="65" cy="130" r="14" fill="var(--primary)"/><circle cx="225" cy="125" r="14" fill="var(--primary)"/><circle cx="225" cy="35" r="15" fill="none" stroke="var(--primary)" strokeWidth="4"/><path d="M 210 115 Q 135 65 80 112 M 75 112 Q 105 42 211 38" fill="none" stroke="currentColor" strokeWidth="3" strokeDasharray="7 5"/><circle cx="85" cy="103" r="7" fill="var(--foreground)"/></>}
   </svg><span className="absolute left-1 top-1/2 -translate-y-1/2 rounded bg-card px-1 text-xs font-semibold">{w.net}</span></div>
   <div className="mt-2 flex justify-between gap-2 text-xs font-semibold"><span>{w.left}</span><span>{w.seam}</span><span>{w.right}</span></div>
  </div>
 </figure>
}
