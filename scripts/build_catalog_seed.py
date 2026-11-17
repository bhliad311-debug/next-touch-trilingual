import json,sys
sys.path.insert(0,'scripts')
from catalog_court import COURT
from catalog_strength import STRENGTH
src='Original NEXT TOUCH draft written for this app; not copied from a third-party source.'
out=[dict(key=c['key'],domain='court',**{k:c[k] for k in ('attributes','diagram','texts')},sources=src,rights='NEXT TOUCH original draft — internal use') for c in COURT]+[dict(key=c['key'],domain='strength',**{k:c[k] for k in ('attributes','diagram','texts')},sources=src,rights='NEXT TOUCH original draft — internal use') for c in STRENGTH]
json.dump(out,open('src/lib/next-touch/catalog-seed.json','w'),ensure_ascii=False,indent=0)
print(len(COURT),len(STRENGTH))
