import { LEGAL_DRAFTS } from './legal-drafts';
import { CONSENT_DRAFTS, MATCH_NOTICE_DRAFT } from './consent-drafts';
export const PUBLICATION_VERSION = 'beta-2026-12-22.1' as const;
const clean = (title: string) => title.replace(/ — (טיוטה|draft|черновик)$/i, '');
export function publicationBody(doc: {title:string;sections:{h:string;p:string[]}[]}) {
 return ['# '+clean(doc.title),...doc.sections.flatMap(s=>['## '+s.h,...s.p])].join('\n\n')+'\n';
}
export function publicationPayload() {
 const payload:{version:string;documents:{kind:string;locale:string;body:string}[];children:{locale:string;body:string}[];consents:{purpose:string;locale:string;body:string}[];match:Record<string,string>}={version:PUBLICATION_VERSION,documents:[],children:[],consents:[],match:{}};
 for(const locale of ['he','en','ru'] as const) {
  for(const kind of ['terms','privacy'] as const)payload.documents.push({kind,locale,body:publicationBody(LEGAL_DRAFTS[locale][kind])});
  payload.children.push({locale,body:publicationBody(LEGAL_DRAFTS[locale].kids)});
  for(const purpose of ['participation','data','internal_filming'] as const)payload.consents.push({purpose,locale,body:CONSENT_DRAFTS[locale][purpose].body});
  payload.match[locale]=MATCH_NOTICE_DRAFT[locale].body;
 }
 return payload;
}
