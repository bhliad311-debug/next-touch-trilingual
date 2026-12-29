"""Synthetic local UI: both decisions, first score and targeted retries."""
import asyncio, os, re
from playwright.async_api import async_playwright, expect
BASE="http://127.0.0.1:8099"

async def exercise(browser,lang,width):
    ctx=await browser.new_context(viewport={"width":width,"height":840},color_scheme="dark" if lang=="he" else "light", reduced_motion="reduce")
    page=await ctx.new_page()
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    page.set_default_timeout(10000)
    async def local(route):
        if route.request.url.startswith(BASE+"/"): await route.continue_()
        else: await route.abort()
    await page.route("**/*",local)
    await page.goto(BASE+"/guide")
    await page.locator(".locale-select").first.select_option(lang)
    await page.get_by_test_id("update-history").click()
    await page.locator('[data-release-feature="receiveCourt"] a').click()
    root=page.locator("#nt-receiveCourt[open]")
    await expect(root).to_be_in_viewport()
    async def visual(stage):
        for size in ["125%",""]:
            await page.evaluate("s=>document.documentElement.style.fontSize=s",size)
            bad=await root.evaluate("""e=>[e,...e.querySelectorAll('button,.oc-play,.rc-prompt,.oc-row,.oc-choices')].filter(n=>n.clientWidth>0&&n.scrollWidth>n.clientWidth+1).map(n=>n.className)""")
            assert not bad,(lang,width,stage,bad)
            assert await root.evaluate("e=>e.getBoundingClientRect().left>=-1&&e.getBoundingClientRect().right<=innerWidth+1")
        if width==390: await page.screenshot(path="/tmp/receive23-"+stage+".png",animations="disabled")
    async def correct_zone():
        return re.search(r"\b[561]\b",await root.locator(".sr-only").inner_text()).group(0)
    async def pick(wrong_receiver=False,wrong_target=False,keyboard=False):
        zone=await correct_zone()
        other=next(z for z in ["5","6","1"] if z!=zone)
        chosen=other if wrong_receiver else zone
        if keyboard: await root.locator(f'[data-receiver="{chosen}"]').press("Enter")
        else: await root.locator(f'[data-receiver-aim="{chosen}"]').click()
        await expect(root.locator(f'[data-receiver="{chosen}"]')).to_have_attribute("data-result","miss" if wrong_receiver else "hit")
        target="net" if wrong_target else "setter"
        await root.locator(f'[data-target-aim="{target}"]').click()
        await expect(root.locator(f'[data-pass-target="{target}"]')).to_have_attribute("data-result","miss" if wrong_target else "hit")
    async def advance():
        button=root.locator("[data-advance]")
        await expect(button).to_be_in_viewport(ratio=.99)
        await page.wait_for_function("""()=>{const e=document.querySelector('#nt-receiveCourt [data-advance]');if(!e)return false;const b=e.getBoundingClientRect();return e.contains(document.elementFromPoint(b.x+b.width/2,b.bottom-3))}""")
        await button.click()
    await visual("Start")
    for i in range(3):
        await pick(i==0,i==1,i==2)
        if i==0: await visual("Feedback")
        await advance()
    await expect(root.locator(".oc-total bdi")).to_have_text("4 / 6")
    await visual("Summary")
    await root.locator("[data-receive-retry]").click()
    for i in range(2):
        zone=await correct_zone()
        wrong=next(z for z in ["5","6","1"] if z!=zone)
        await root.locator(f'[data-receiver="{wrong}"]').click()
        await expect(root.locator("[data-pass-target]")).to_have_count(0)
        await root.locator(f'[data-receiver="{zone}"]').click()
        await root.locator('[data-pass-target="back"]').click()
        await expect(root.locator("[data-advance]")).to_have_count(0)
        await root.locator('[data-pass-target="setter"]').click()
        await advance()
    await expect(root.locator(".oc-total bdi")).to_have_text("4 / 6")
    await expect(root.locator("[data-receive-retry]")).to_have_count(0)
    await root.locator("[data-receive-restart]").click()
    await expect(root.locator(".oc-top bdi")).to_have_text("1 / 3")
    await page.evaluate("window.__go('/')")
    await page.evaluate("window.__harness.signOut()")
    guest=page.locator("#practice-demo .nt-receive-court")
    await guest.locator("summary").click()
    await expect(guest.locator(".oc-top bdi")).to_have_text("1 / 3")
    await guest.locator('[data-receiver="6"]').click()
    await expect(guest.locator('[data-pass-target="setter"]')).to_be_visible()
    assert not errors,errors
    print(lang,width,"guide, court targets, both decisions, first score, correction, sign-out OK",flush=True)
    await ctx.close()

async def main():
    async with async_playwright() as p:
        browser=await p.chromium.launch(executable_path=os.environ["CHROMIUM_PATH"])
        for lang,width in [("he",390),("ru",320),("he",320),("en",1100)]:
            await exercise(browser,lang,width)
        await browser.close()
if __name__=="__main__": asyncio.run(main())
