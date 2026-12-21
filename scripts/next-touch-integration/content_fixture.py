"""Opt-in draft content for fresh 06B scratch runs. No connection or approval logic."""
import json

def payload(cards):
    # Keep file contents out of SQL syntax, including psql metacommands.
    raw = json.dumps(cards, ensure_ascii=False).encode().hex()
    return f"convert_from(decode('{raw}', 'hex'), 'UTF8')::jsonb"

def render(repo):
    root = repo / 'src/lib/next-touch'
    catalog, wellness = [json.loads((root / (name + '-seed.json')).read_text(encoding='utf8'))
                         for name in ('catalog', 'wellness')]
    for rows, key in [(catalog, 'key'), (wellness, 'slug')]:
        if len({r[key] for r in rows}) != len(rows) or any(set(r['texts']) != {'he','ru','en'} for r in rows):
            raise ValueError('duplicate or incomplete draft cards')
    if any(sum(r['domain'] == domain for r in catalog) < 12 for domain in ('court','strength')):
        raise ValueError('incomplete catalog')
    if (len(wellness) < 8 or not any(r['slug']=='hydration_during_practice' and r['audience']=='all' for r in wellness)
            or not any(r['audience']=='adult' for r in wellness)):
        raise ValueError('incomplete wellness set')
    return f"""
BEGIN;
DO $fixture$
DECLARE org uuid; parent_id uuid; item jsonb;
BEGIN
  SELECT id INTO STRICT org FROM public.organizations WHERE name='scratch fixture';
  IF (SELECT count(*) FROM public.organizations) <> 1 OR EXISTS (SELECT FROM public.exercises)
     OR EXISTS (SELECT FROM public.wellness_cards) THEN
    RAISE EXCEPTION 'requires empty scratch catalog';
  END IF;
  FOR item IN SELECT value FROM jsonb_array_elements({payload(catalog)}) LOOP
    INSERT INTO public.exercises (organization_id,domain)
      VALUES (org,item->>'domain') RETURNING id INTO parent_id;
    INSERT INTO public.exercise_versions (exercise_id,version,attributes,diagram,texts,sources,rights)
      VALUES (parent_id,1,item->'attributes',NULLIF(item->'diagram','null'::jsonb),
              item->'texts',item->>'sources',item->>'rights');
  END LOOP;
  FOR item IN SELECT value FROM jsonb_array_elements({payload(wellness)}) LOOP
    INSERT INTO public.wellness_cards (slug,topic,audience,sort,current_version)
      VALUES (item->>'slug',item->>'topic',item->>'audience',(item->>'sort')::int,1) RETURNING id INTO parent_id;
    INSERT INTO public.wellness_versions (card_id,version,texts,sources)
      VALUES (parent_id,1,item->'texts','Synthetic scratch draft only');
  END LOOP;
END;
$fixture$;
COMMIT;
"""
