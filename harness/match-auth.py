import asyncio,re
from playwright.async_api import async_playwright,expect
B='http://127.0.0.1:8099';TEAM='00000000-0000-4000-8000-0000000000a1'
async def main():
 async with async_playwright() as p:
  b=await p.chromium.launch(headless=True);page=await b.new_page(viewport={'width':390,'height':844});requests=[];errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
  async def gate(r):
   if r.request.url.startswith(B):await r.continue_()
   else:requests.append(r.request.url);await r.abort()
  await page.route('**/*',gate)
  btn=lambda name:page.get_by_role('button',name=name,exact=True)
  try:
   await page.goto(B+'/training?mode=match');await expect(page.get_by_role('combobox',name='קבוצה',exact=True)).to_be_visible();await page.evaluate('window.__harness.signOut();window.__harness.signIn("coach")');await expect(page.get_by_role('combobox',name='קבוצה',exact=True)).to_be_visible();await page.get_by_role('combobox',name='קבוצה',exact=True).select_option(TEAM);await btn('משחק חדש').click()
   names={1:'אלון',2:'ברק',3:'גל',4:'דור',5:'הדר',6:'זיו',7:'חן',8:'טל',9:'יובל',10:'ליאור',11:'מור',12:'ניר',13:'עומר',14:'שחר',15:'איתי',16:'רון'}
   sides={1:0,3:0,5:0,7:0,10:0,12:0,14:0,15:0,2:1,4:1,6:1,8:1,9:1,11:1,13:1,16:1}
   for n,name in names.items():await page.get_by_role('combobox',name=f'בחירה · #{n} · {name}',exact=True).select_option(str(sides[n]))
   await page.get_by_label('מאשר את המשתתפים והחלוקה',exact=True).check();await btn('יצירת המשחק').click();await expect(page).to_have_url(re.compile(r'game='));await btn('התחלת המשחק').click()
   for side,nums in [('A',[1,3,5,10,7,12]),('B',[9,4,6,2,8,11])]:
    for slot,n in enumerate(nums,1):await page.get_by_role('combobox',name=f'צד {side} · עמדה {slot}',exact=True).select_option(label=f'#{n} · {names[n]}')
    n=14 if side=='A' else 13;await page.get_by_role('combobox',name=f'צד {side} · ליברו',exact=True).select_option(label=f'#{n} · {names[n]}')
   await page.get_by_role('combobox',name='מגישים ראשונים',exact=True).select_option('1');await page.get_by_label('מאשר את ההרכב הפותח',exact=True).check();await btn('פתיחת מערכה').click();await btn('נקודה לצד A').click();await expect(page.get_by_test_id('score-a')).to_have_text('1');url=page.url
   await page.reload();await expect(page.get_by_test_id('score-a')).to_have_text('1');assert page.url==url;await expect(page.get_by_test_id('score-b')).to_have_text('0');print('authenticated-adapter MOCK: choose saved team, existing16 roster, create/start/open/score, URL retains team/game; reload reopens same synthetic row')
   await page.goto(B+'/training?mode=match&team=00000000-0000-4000-8000-0000000000ff');await expect(page.get_by_role('alert')).to_contain_text('אין הרשאת אימון');await expect(page.get_by_test_id('score-a')).to_have_count(0);print('wrong team refused, no fallback/no old score')
   await page.evaluate('window.__harness.signOut();window.__harness.signIn("player")');await expect(page.get_by_role('alert')).to_contain_text('אין הרשאת אימון');await expect(page.get_by_test_id('score-a')).to_have_count(0);print('player denied on match reads')
   await page.evaluate('window.__harness.signOut();window.__harness.signIn("blocked")');await expect(page.get_by_text('הגישה לחשבון חסומה',exact=True)).to_be_visible();await expect(page.get_by_test_id('score-a')).to_have_count(0);print('suspended account blocked; account switch clears all match scope')
   assert not errors,errors;assert not [x for x in requests if 'supabase' in x],requests;print('external requests denied',len(requests),'page errors',errors)
  except:print(page.url);print(await page.locator('body').aria_snapshot());raise
  await b.close()
asyncio.run(main())
