"""Run against the production build. Requires Chromium, Playwright and npm ci."""
import os
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("APP_URL", "http://127.0.0.1:3002").rstrip("/")
routes = ["", "browse", "upload", "chat", "auth", "erp", "placement",
          "attendance", "analytics", "moderation", "profile"]


def scan(page):
    if not page.evaluate("!!window.axe"):
        page.add_script_tag(path="node_modules/axe-core/axe.min.js")
    issues = page.evaluate("""async () => {
        const result = await axe.run({runOnly: {type: 'tag',
            values: ['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']}});
        return result.violations.map(v => [v.id, v.nodes.map(n => n.target)]);
    }""")
    assert not issues, (page.url, issues)


def audit(browser, width, theme):
    page = browser.new_page(viewport=dict(width=width, height=800), reduced_motion="reduce")
    if theme == "light":
        page.goto(base)
        page.get_by_role("button", name="Use light theme").click()
        expect(page.locator("html")).to_have_attribute("data-theme", "light")
    titles = set()
    for route in routes:
        response = page.goto(base + "/" + route)
        assert response.ok, route
        expect(page.locator("html")).to_have_attribute("data-theme", theme)
        expect(page.get_by_role("main")).to_have_count(1)
        # Allow data-backed pages to settle before scanning their rendered content.
        page.wait_for_load_state("networkidle", timeout=25000)
        assert page.title() not in titles, route
        titles.add(page.title())
        page.keyboard.press("Tab")
        expect(page.get_by_role("link", name="Skip to content")).to_be_focused()
        page.keyboard.press("Enter")
        expect(page.get_by_role("main")).to_be_focused()
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), route
        scan(page)
        if not route:
            art = page.locator("img[src*='athenaeum']").first
            expect(art).to_be_visible()
            assert art.evaluate("el => el.complete && el.naturalWidth > 0")
            print(width, theme, "hero", art.evaluate("""el => performance.getEntriesByName(el.currentSrc)
                .map(r => r.transferSize)"""), flush=True)
        print(width, theme, route or "home", "passed", flush=True)
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(channel="chromium")
        for size in (390, 1366):
            for mode in ("dark", "light"):
                audit(chromium, size, mode)
        chromium.close()
