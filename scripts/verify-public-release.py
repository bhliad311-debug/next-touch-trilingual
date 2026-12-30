"""Public, signed-out smoke test. Requires Python Playwright and Chromium.

Run from the repository with python scripts/verify-public-release.py.
The only clicks open public synthetic data. No account or database access.
"""
import os
from pathlib import Path
import re

from playwright.sync_api import expect, sync_playwright

ROOT = Path(__file__).resolve().parents[1]
SOURCE = (ROOT / "src/lib/next-touch/releases.ts").read_text(encoding="utf8")
LATEST = re.search(r'export const releases\s*=\s*\[\s*\{\s*version:\s*"([\d.]+)"', SOURCE)
if not LATEST:
    raise RuntimeError("Cannot read the release number")
EXPECTED = LATEST.group(1)
URL = "https://next-touch-trilingual.lovable.app/"

with sync_playwright() as playwright:
    browser = playwright.chromium.launch(executable_path=os.getenv("CHROMIUM_PATH"))
    try:
        page = browser.new_page(locale="he-IL", service_workers="block")
        page.set_default_timeout(15000)
        page.goto(URL, wait_until="domcontentloaded")
        footer = page.get_by_text(re.compile(r"^NEXT TOUCH · v[\d.]+$")).first
        print("Expected", EXPECTED, "received", footer.inner_text())
        expect(footer).to_have_text("NEXT TOUCH · v" + EXPECTED)
        page.locator("[data-open-profile]").first.click()
        toggle = page.locator("[data-recap-toggle]").first
        expect(toggle).to_be_visible()
        if toggle.get_attribute("aria-expanded") != "true":
            toggle.click()
        expect(toggle).to_have_attribute("aria-expanded", "true")
        expect(page.locator("[data-recap-volume]").first).to_be_visible()
        print("Published build and sample weekly recap verified")
    finally:
        browser.close()
