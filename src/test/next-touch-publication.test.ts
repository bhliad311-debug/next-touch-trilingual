import {readFileSync} from 'node:fs';
import {expect,it} from 'vitest';
import {publicationPayload,PUBLICATION_VERSION} from '@/lib/next-touch/publication-model';
const sql=readFileSync('docs/install/stage-17a/publish-private-beta.sql','utf8');
it('publishes exactly the reviewed multilingual source with no unresolved fields',()=>{
 const payload=JSON.parse(sql.split('$nt_release_data$')[1]!);
 expect(payload).toEqual(publicationPayload());
 expect(payload.documents).toHaveLength(6);expect(payload.children).toHaveLength(3);
 expect(payload.consents).toHaveLength(9);
 for(const row of [...payload.documents,...payload.children,...payload.consents])expect(row.body).not.toContain('[[');
 expect(payload.consents.some((r:{purpose:string})=>r.purpose==='publication')).toBe(false);
 expect(sql).toContain(PUBLICATION_VERSION);
});
it('keeps publication transactional, targeted and independent of anybody else accepting',()=>{
 expect(sql).toMatch(/BEGIN;[\s\S]*COMMIT;/);
 expect(sql).toContain('Installed 43-file migration fingerprint mismatch');
 expect(sql).toContain('Confirmed deployment owner mismatch');
 expect(sql).toContain('Published body differs from reviewed release');
 expect(sql).toContain('Account state or scope changed unexpectedly');
 expect(sql).not.toMatch(/INSERT INTO public\.(consent_history|match_stat_decisions|team_memberships|user_roles)/i);
});
