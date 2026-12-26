import {describe,it,expect} from 'vitest';
import {readFileSync} from 'node:fs';
import {learnTextsSchema} from '@/lib/next-touch/learn-model';
describe('academy drafts',()=>{
 for(const slug of ['first_rally','rotation_basics','serve_receive','roles','attack_foundations']) it(slug,()=>{
  const value=JSON.parse(readFileSync(`docs/academy/${slug}.json`,'utf8'));
  const parsed=learnTextsSchema.parse(value);
  for(const lang of ['he','en','ru'] as const){expect(parsed[lang]?.sections?.length).toBeGreaterThan(0);expect(parsed[lang]?.quiz?.length).toBeGreaterThan(0)}
 });
});
