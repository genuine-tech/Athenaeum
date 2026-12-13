"""Inject one transient response per journey, then retry against real data."""
from urllib.parse import urlencode
from playwright.sync_api import expect, sync_playwright
from verify_accessibility import base


def unavailable(route):
    route.fulfill(status=503, json={"error": "Simulated temporary outage"})


def vault(page):
    response = page.request.get(base + "/api/resources")
    assert response.ok
    sample = next(row for row in response.json()["resources"] if row["subject_id"])
    query = urlencode({"subject": sample["subject_id"], "type": sample["resource_type"]})
    page.route("**/api/resources?*", unavailable, times=1)
    page.goto(base + "/browse?" + query)
    page.get_by_role("button", name="Try again", exact=True).click()
    preview = page.get_by_role("button", name="Preview " + sample["title"], exact=True).first
    expect(preview).to_be_visible(timeout=15000)
    preview.click()
    expect(page.get_by_role("dialog")).to_be_visible()
    page.keyboard.press("Escape")
    expect(preview).to_be_focused()
    preview.click()
    page.get_by_role("link", name="Open in Study Desk").click()
    expect(page.get_by_role("heading", name=sample["title"], exact=True).first).to_be_visible(timeout=15000)
    page.get_by_role("link", name="Back to Vault results").first.click()
    expect(page).to_have_url(base + "/browse?" + query)
    expect(preview).to_be_visible(timeout=15000)


def analytics(page):
    page.goto(base + "/analytics")
    refresh = page.get_by_role("button", name="Refresh overview")
    expect(refresh).to_be_visible(timeout=15000)
    stamp = page.locator("main time").first
    before = stamp.get_attribute("datetime")
    assert before
    page.route("**/api/analytics/overview", unavailable, times=1)
    refresh.click()
    warning = page.get_by_text("The refresh failed.", exact=False)
    expect(warning).to_be_visible()
    expect(stamp).to_have_attribute("datetime", before)
    page.get_by_role("button", name="Retry overview").click()
    expect(refresh).to_be_visible(timeout=15000)
    expect(warning).to_have_count(0)
    expect(stamp).not_to_have_attribute("datetime", before)


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium")
        for width in (390, 1366):
            tab = browser.new_page(viewport={"width": width, "height": 850})
            errors = []
            tab.on("pageerror", lambda error: errors.append(error.name))
            vault(tab)
            analytics(tab)
            assert not errors, errors
            print(width, "Vault retry, preview, Study Desk return and Analytics recovery passed")
            tab.close()
        browser.close()
