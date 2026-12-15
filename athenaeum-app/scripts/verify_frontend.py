"""Student and faculty layout checks against simulated sessions and resources."""
from playwright.sync_api import expect, sync_playwright
from verify_accounts import exercise, base


def fits(page):
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    for control in page.locator("main button:visible, header a:visible:not([href='#main'])").all():
        box = control.bounding_box()
        assert -1 <= box["x"] and box["x"] + box["width"] <= page.viewport_size["width"] + 1


def directory(page, role):
    menu = page.get_by_role("button", name="Campus menu")
    nav = page.get_by_role("navigation", name="Directory")
    menu.click()
    expect(nav.get_by_role("link", name="Resource Vault")).to_be_focused()
    expect(nav.get_by_role("link", name="Moderation")).to_have_count(int(role == "faculty"))
    expect(nav.get_by_role("link", name="Campus Hub")).to_have_attribute("href", "/erp")
    page.keyboard.press("Escape")
    expect(menu).to_be_focused()
    expect(nav).to_be_hidden()
    page.keyboard.press("Control+k")
    search = nav.get_by_role("searchbox", name="Search campus pages")
    expect(search).to_be_focused()
    search.fill("books")
    expect(nav.get_by_role("link")).to_have_count(1)
    search.press("ArrowDown")
    library = nav.get_by_role("link", name="Digital library")
    expect(library).to_be_focused()
    expect(library).to_have_attribute("href", "/erp#library")
    library.press("ArrowUp")
    expect(search).to_be_focused()
    search.fill("moderation")
    expect(nav.get_by_role("link")).to_have_count(int(role == "faculty"))
    search.fill("no matching page")
    expect(nav.get_by_role("status")).to_contain_text("No matching pages")
    nav.get_by_role("button", name="Clear page search").click()
    expect(search).to_be_focused()
    expect(search).to_have_value("")
    search.press("Escape")
    expect(menu).to_be_focused()


def workspace(page, role):
    directory(page, role)
    page.route("**/api/analytics/overview", lambda route: route.fulfill(json=dict(
        loadedAt="2026-12-13T00:00:00Z", totalResources=2, readyResources=1, pendingModeration=1,
        recentUploads=0, totalSubjects=1, coverageGaps=[], typeDistribution={"notes": 2})))
    page.goto(base + "/analytics")
    expect(page.get_by_text("Awaiting review", exact=True)).to_be_visible()
    queue = page.get_by_role("link", name="Moderation queue")
    if role != "faculty":
        expect(page.get_by_text("Reviewed by faculty")).to_be_visible()
        expect(queue).to_have_count(0)
        return
    queue.click()
    expect(page.get_by_text("No resources in this view")).to_be_visible()
    title = "Foundations of distributed systems and database transactions"
    item = dict(id="d45cd73b-a73c-49d1-8231-1b2db247782e", title=title, status="pending_approval",
                resource_type="lecture_notes", subjects={"name": "Computer Science"},
                profiles={"full_name": "Test Reader", "role": "student"},
                ai_tags=["transactions", "databases"], ai_confidence=0.87)
    calls = []
    errors = [True]

    def rows(route):
        if errors:
            errors.pop()
            return route.fulfill(status=400, json={"message": "Simulated failure"})
        if "needs_review" in route.request.url or calls:
            return route.fulfill(json=[])
        route.fulfill(json=[item, {**item, "id": "01a00698-8293-42cd-9b96-fba77a859af7",
                                   "title": "A" * 95, "profiles": None, "ai_confidence": None}])

    def decide(route):
        calls.append(route.request.post_data_json)
        route.fulfill(status=409, json={"error": "Already reviewed"})

    def button(name):
        return page.get_by_role("button", name=name, exact=True).first

    page.route("**/rest/v1/resources?*", rows)
    page.route("**/api/resources/*/approve", decide)
    button("Refresh").click()
    button("Try again").click()
    expect(page.get_by_role("heading", name=title)).to_be_visible()
    for theme in ("dark", "light"):
        if theme == "light":
            button("Use light theme").click()
        expect(page.locator("html")).to_have_attribute("data-theme", theme)
        for width in (320, 390, 768, 960, 1366):
            page.set_viewport_size({"width": width, "height": 840})
            fits(page)
            directory(page, role)
            button("Approve").click()
            expect(page.get_by_role("dialog")).to_contain_text(title)
            expect(button("Cancel")).to_be_focused()
            assert button("Confirm approval").evaluate(
                "el => { const r = document.createRange(); r.selectNodeContents(el); return r.getClientRects().length === 1 }")
            fits(page)
            page.keyboard.press("Escape")
            expect(page.get_by_role("dialog")).to_be_hidden()
            assert not calls
        print(theme, "directory, queue and confirmation fit at five widths")

    button("Needs review").click()
    expect(page.get_by_text("No resources have been flagged for review.")).to_be_visible()
    button("View all resources").click()
    button("Reject").click()
    button("Cancel").click()
    assert not calls
    button("Reject").click()
    button("Confirm rejection").click()
    expect(page.get_by_text("This submission has already changed.", exact=False)).to_be_visible()
    expect(page.get_by_text("No resources in this view")).to_be_visible()
    assert calls == [{"decision": "reject"}]
    print("Retry, empty state, cancellation and conflicting review passed")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium")
        for role in ("student", "faculty"):
            exercise(browser, role, workspace)
        browser.close()
