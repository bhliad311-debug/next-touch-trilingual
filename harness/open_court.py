"""Only the local app with synthetic fixtures. Read a solution from the displayed hint."""
import asyncio, os
from playwright.async_api import async_playwright,expect
BASE="http://127.0.0.1:8099"
async def play(browser,lang,width):
    ctx=await browser.new_context(viewport={"width":width,"height":840},color_scheme="dark" if lang=="he" else "light",
        reduced_motion="reduce" if width<=360 else "no-preference")
    page=await ctx.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(10500)
    async def local(route):
        if route.request.url.startswith(BASE+"/"): await route.continue_()
        else: await route.abort()
    await page.route("**/*",local)
    await page.goto(BASE+"/guide",timeout=30000)
    await page.locator(".locale-select").first.select_option(lang)
    await page.get_by_test_id("update-history").click()
    await page.locator('[data-release-feature="openCourt"] a').click()
    root=page.locator("#nt-openCourt[open]")
    await expect(root).to_be_in_viewport()
    async def visual(name):
        for size in ["125%",""]:
            await page.evaluate("s=>document.documentElement.style.fontSize=s",size)
            bad=await root.evaluate("""e=>[e,...e.querySelectorAll('button,.oc-play,.oc-row,.oc-court,.oc-choices')].filter(n=>n.clientWidth>0 && n.scrollWidth>n.clientWidth+1).map(n=>n.className)""")
            assert not bad,(lang,width,name,bad)
            assert await root.evaluate("e=>e.getBoundingClientRect().left >= -1 && e.getBoundingClientRect().right <= innerWidth+1")
        if width==390:
            if name=="Miss":
                await page.screenshot(path="/tmp/open22-"+name+".png",animations="disabled")
            else:
                await root.screenshot(path="/tmp/open22-"+name+".png",animations="disabled")
    async def read(wrong=False,keyboard=False):
        hint=root.locator('[data-hint]')
        if await hint.get_attribute("aria-expanded")=="false": await hint.click()
        clues=await root.locator(".oc-clue").inner_text()
        labels=root.locator("[data-shot-choice]")
        text=await labels.locator("span").all_text_contents()
        free,=[i for i,t in enumerate(text) if t not in clues]
        choice=(free+1)%3 if wrong else free
        if keyboard: await labels.nth(choice).press("Enter")
        else: await root.locator("[data-aim]").nth(choice).click()
        await expect(labels.nth(choice)).to_have_attribute("data-result","miss" if wrong else "hit")
        await expect(root.locator(".oc-flight")).to_have_count(1)
    await visual("Start")
    for i in range(3):
        await read(i==1,i==2)
        next_play=root.locator("[data-advance]")
        await expect(next_play).to_be_in_viewport(ratio=0.99)
        await page.wait_for_function("""()=>{
          const e=document.querySelector("#nt-openCourt [data-advance]")
          if(!e) return false
          const b=e.getBoundingClientRect()
          return e.contains(document.elementFromPoint(b.x+b.width/2,b.bottom-3))
        }""", timeout=3000)
        if i==1: await visual("Miss")
        await root.locator("[data-advance]").click()
    await expect(root.locator(".oc-total bdi")).to_have_text("2 / 3")
    await visual("Summary")
    await root.locator("[data-retry]").click()
    await read(True)
    await expect(root.locator("[data-advance]")).to_have_count(0)
    await root.locator('[data-result="hit"][data-shot-choice]').click()
    await root.locator("[data-advance]").click()
    await expect(root.locator(".oc-total bdi")).to_have_text("2 / 3")
    await expect(root.locator("[data-retry]")).to_have_count(0)
    await root.locator("[data-replay]").click()
    await expect(root.locator(".oc-top bdi")).to_have_text("1 / 3")
    await page.evaluate("window.__go('/')")
    await page.evaluate("window.__harness.signOut()")
    guest=page.locator("#practice-demo .nt-open-court")
    await guest.locator("summary").click()
    await expect(guest.locator(".oc-top bdi")).to_have_text("1 / 3")
    await guest.locator('[data-aim="tip"]').click()
    await expect(guest.locator(".oc-flight")).to_have_count(1)
    assert not errors, errors
    print(lang,width,"guide jump, layout, pointer, keyboard, first choices, targeted retry, replay OK",flush=True)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=os.environ["CHROMIUM_PATH"])
        for lang,width in [("he",390),("ru",320),("he",320),("en",1100)]:
            await play(browser,lang,width)
        await browser.close()
if __name__=="__main__":
    asyncio.run(main())
