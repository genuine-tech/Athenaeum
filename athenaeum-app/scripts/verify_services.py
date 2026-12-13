"""Exercise student services with simulated API replies and the account browser fixture."""
from uuid import uuid4
from playwright.sync_api import sync_playwright, expect
from verify_accounts import exercise, base


def services(page, role):
    assert role == "student"
    drive = dict(id=str(uuid4()), company_name="Test Campus", role="Engineer", status="open",
                 deadline="2099-08-17T12:00:00Z", rounds=[], eligible_branches=["CSE"],
                 employment_type="full-time", ctc="10 LPA", location="Mumbai",
                 min_cgpa=7, job_description="Develop campus software")
    receipt = dict(id=str(uuid4()), drive_id=drive["id"], status="applied", status_label="Applied",
                   applied_at="2026-09-17T12:00:00Z", next_step="Wait for review",
                   company_name=drive["company_name"], role=drive["role"])
    applications = []

    def placement(route):
        if route.request.method == "GET":
            return route.fulfill(json=dict(drives=[drive], applications=applications, isDemo=False, canApply=True))
        assert route.request.post_data_json["drive_id"] == drive["id"]
        if applications:
            return route.fulfill(json=dict(application=receipt, created=False, isDemo=False))
        applications.append(receipt)
        if width == 1366:
            # Simulate a lost response after a successful insert.
            return route.abort("failed")
        route.fulfill(status=201, json=dict(application=receipt, created=True, isDemo=False))

    pdf = b"%PDF-1.4\nBrowser test only\n%%EOF"
    revision = str(uuid4())
    attempts = []

    def document(route):
        if "download=1" not in route.request.url:
            return route.fulfill(json=dict(state="ready", revision=revision, bytes=len(pdf), expiry="2099-01-01"))
        tag = '"' + revision + '"'
        assert route.request.headers["if-match"] == tag
        attempts.append(route.request.url)
        if len(attempts) == 1:
            return route.fulfill(status=412)
        route.fulfill(content_type="application/pdf", headers={"ETag": tag if len(attempts) > 2 else '"other"'}, body=pdf)

    page.route("**/api/placement", placement)
    page.route("**/api/erp", lambda r: r.fulfill(json=dict(
        isDemo=False, hasCohort=True, timetable=[], marksheets=[], notices=[])))
    page.route("**/api/erp/*", document)

    def button(name):
        return page.get_by_role("button", name=name, exact=True)

    def fits():
        assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")

    for width in (390, 1366):
        page.set_viewport_size(dict(width=width, height=850))
        applications.clear()
        page.goto(base + "/placement")
        button("Apply").click()
        expect(page.get_by_role("dialog")).to_contain_text("Test Campus")
        fits()
        button("Cancel").click()
        assert not applications
        button("Apply").click()
        button("Submit application").click()
        if width == 1366:
            expect(page.get_by_text("Submission could not be confirmed.", exact=False)).to_be_visible()
            button("Apply").click()
            button("Submit application").click()
            expect(page.get_by_text("Your existing application", exact=False)).to_be_visible()
        expect(page.get_by_text(receipt["id"], exact=True)).to_have_count(1)
        assert applications == [receipt]
        page.goto(base + "/placement?view=applications")
        expect(page.get_by_text(receipt["id"], exact=True)).to_be_visible()
        search = page.get_by_label("Search applications by", exact=False)
        search.fill("unrelated")
        expect(page.get_by_text("No matching applications")).to_be_visible()
        search.fill(receipt["id"])
        expect(page.get_by_text(receipt["id"], exact=True)).to_be_visible()
        fits()
        for section, kind in [("hall-ticket", "hall-ticket"), ("fees", "fee-statement")]:
            attempts.clear()
            page.goto(base + "/erp#" + section)
            for _ in range(2):
                button("Download PDF").click()
                expect(page.get_by_text("Check for an updated", exact=False)).to_be_visible()
                button("Refresh").click()
            with page.expect_download() as event:
                button("Download PDF").click()
            assert event.value.suggested_filename == kind + ".pdf"
            assert event.value.path().read_bytes() == pdf
            fits()
        print(width, "placement receipt and both PDF retry flows passed")


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium")
        exercise(browser, "student", services)
        browser.close()
