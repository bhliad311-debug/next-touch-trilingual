"""Trusted seed of original DRAFT catalog cards (version 1, no author, no reviews). Idempotent; never approves anything."""
import json,os,uuid,requests
base=os.environ['SUPABASE_URL'];key=os.environ['SUPABASE_SERVICE_ROLE_KEY']
h={'apikey':key,'Authorization':f'Bearer {key}','Content-Type':'application/json','Prefer':'resolution=ignore-duplicates,return=minimal'}
NS=uuid.UUID('6b1f8a52-2a8e-4f5b-9a57-7e3c2d1b0a11')
org=requests.get(base+'/rest/v1/organizations?select=id&singleton=is.true',headers=h).json()[0]['id']
cards=json.load(open('src/lib/next-touch/catalog-seed.json'))
ex=[{'id':str(uuid.uuid5(NS,c['key'])),'organization_id':org,'domain':c['domain']} for c in cards]
r=requests.post(base+'/rest/v1/exercises?on_conflict=id',headers=h,json=ex);print('exercises',r.status_code,r.text[:200])
vs=[{'id':str(uuid.uuid5(NS,c['key']+':v1')),'exercise_id':str(uuid.uuid5(NS,c['key'])),'version':1,'attributes':c['attributes'],'diagram':c['diagram'],'texts':c['texts'],'sources':c['sources'],'rights':c['rights']} for c in cards]
r=requests.post(base+'/rest/v1/exercise_versions?on_conflict=exercise_id,version',headers=h,json=vs);print('versions',r.status_code,r.text[:300])
