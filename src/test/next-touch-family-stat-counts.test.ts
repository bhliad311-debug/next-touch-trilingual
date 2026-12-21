import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FamilyPerformanceProfile } from '@/components/next-touch/performance-profile';
import { it, expect } from 'vitest';
import { familySeries,parseFamilyCounts } from '@/lib/next-touch/family-stat-counts';
const kill={game:1,skill:'attack',result:'kill',area:4,attempts:3};
it('weights family counts and retains missing skills without raw events',()=>{
  const rows=parseFamilyCounts([kill,{...kill,attempts:1,result:'error'},{...kill,game:3,area:2,attempts:1},
    {...kill,game:2,skill:'serve',area:'service',result:'ace'}]);
  const s=familySeries(rows,'attack');
  expect(s.points.map(p=>p?.primary.percent)).toEqual([75,undefined,100]);
  expect(s.summary.n).toBe(5);
  expect(s.summary.primary.percent).toBe(80);
  expect(s.summary.efficiency).toBe(60);
  expect(s.summary.zones[0]?.n).toBe(4);
});
it('rejects identifiers, notes, duplicate counts, incompatible and invalid values',()=>{
  for(const bad of [{actor:'x'},{athleteId:'x'},{note:'x'},{attempts:-1},{area:0},{result:'ace'}])
    expect(()=>parseFamilyCounts([{...kill,...bad}])).toThrow();
  expect(()=>parseFamilyCounts([kill,kill])).toThrow();
  expect(()=>familySeries(parseFamilyCounts([{...kill,game:2}]),'attack')).toThrow();
});
it('never fills empty family results with sample stats',()=>{
  const report=familySeries(parseFamilyCounts([]),'serve');
  expect(report.points).toHaveLength(0);
  expect(report.summary.primary.percent).toBeNull();
});

it.each(['he','en','ru'] as const)('family view in %s shows only returned performance',locale=>{
  const html=(counts:ReturnType<typeof parseFamilyCounts>)=>renderToStaticMarkup(createElement(FamilyPerformanceProfile,{locale,counts,close:()=>{}}));
  expect(html(parseFamilyCounts([kill]))).toContain('100%');
  const blank=html([]);
  expect(blank).not.toContain('#07');
  expect(blank).not.toContain('data-target');
  expect(blank).not.toContain('49%');
  expect(blank).not.toContain('2026-11-21');
});
