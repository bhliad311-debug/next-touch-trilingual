import { useId } from 'react';
import type { Diagram } from '@/lib/next-touch/exercise-model';
import { useLocale } from './locale-provider';
const dash={toss:'3 2',pass:undefined,move:'1 1.6'} as const;
/** Renders validated diagram data only; never model/user markup. Geometry is identical in every locale. */
export function ExerciseDiagram({diagram}:{diagram:Diagram}){const {t}=useLocale();const id=useId().replace(/:/g,'');const netY=diagram.court==='full'?50:2;
 return <figure className="grid gap-3"><svg role="img" aria-label={t('diagramLabel')} viewBox="-4 -4 108 108" className="exercise-diagram w-full max-w-sm" style={{direction:'ltr'}}>
  <defs>{(['toss','pass','move'] as const).map(k=><marker key={k} id={`${id}-${k}`} viewBox="0 0 6 6" refX="5" refY="3" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0 0L6 3L0 6z" className={`arrow-${k}`}/></marker>)}</defs>
  <rect x="0" y="0" width="100" height="100" className="court-surface"/>
  <line x1="-3" x2="103" y1={netY} y2={netY} className="court-net"/>
  {diagram.arrows.map((a,i)=>{const [x1,y1]=a.from;const [x2,y2]=a.to;return <g key={i}><line x1={x1} y1={y1} x2={x2} y2={y2} className={`arrow-line arrow-${a.kind}`} strokeDasharray={dash[a.kind]} markerEnd={`url(#${id}-${a.kind})`}/><circle cx={(x1+x2)/2} cy={(y1+y2)/2} r="3.4" className="step-badge"/><text x={(x1+x2)/2} y={(y1+y2)/2+1.4} textAnchor="middle" className="step-text">{a.step}</text></g>;})}
  {diagram.items.map((it,i)=>it.role==='player'?<g key={i}><circle cx={it.x} cy={it.y} r="4.6" className="dg-player"/><text x={it.x} y={it.y+1.6} textAnchor="middle" className="dg-label">{it.label}</text></g>:it.role==='coach'?<g key={i}><rect x={it.x-4.4} y={it.y-4.4} width="8.8" height="8.8" rx="1.5" className="dg-coach"/><text x={it.x} y={it.y+1.6} textAnchor="middle" className="dg-label-inv">{t('coachInitial')}</text></g>:it.role==='ball'?<circle key={i} cx={it.x} cy={it.y} r="2" className="dg-ball"/>:it.role==='target'?<g key={i}><circle cx={it.x} cy={it.y} r="5" className="dg-target"/><circle cx={it.x} cy={it.y} r="2" className="dg-target"/></g>:<path key={i} d={`M${it.x} ${it.y-3}L${it.x+2.6} ${it.y+2}L${it.x-2.6} ${it.y+2}z`} className="dg-cone"/>)}
 </svg>
 <figcaption className="text-sm"><strong>{t('legend')}</strong><ul className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-muted-foreground"><li>● {t('legendPlayer')} (A, B, C…)</li><li>■ {t('legendCoach')} ({t('coachInitial')})</li><li>• {t('legendBall')}</li><li>◎ {t('legendTarget')}</li><li>▲ {t('legendCone')}</li><li>— — {t('arrowToss')}</li><li>—— {t('arrowPass')}</li><li>· · · {t('arrowMove')}</li><li>①②③ {t('exSteps')}</li><li>┄ {t('net')}</li></ul></figcaption></figure>;}
