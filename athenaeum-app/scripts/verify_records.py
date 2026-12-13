"""Exercise the register in an isolated browser. Intercept all academic data requests."""
from urllib.parse import parse_qs, urlparse
from playwright.sync_api import sync_playwright, expect
from verify_accounts import exercise, base

course = {"id": "11111111-1111-4111-8111-111111111111", "name": "Operating Systems",
          "code": "OS202", "department": "Computing", "semester": 4}
student = {"id": "22222222-2222-4222-8222-222222222222", "full_name": "Fixture Reader",
           "department": "Computing", "semester": 4}
attendance = {"id": "33333333-3333-4333-8333-333333333333", "student_id": student["id"],
              "subject_id": course["id"], "status": "present", "slot_time": "09:00 - 10:00", "revision": 1}


def records(page, role):
    saves = []
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))

    def register(route):
        assert role == "faculty"
        req = route.request
        if req.method == "POST":
            payload = req.post_data_json
            saves.append(payload)
            if payload["kind"] == "timetable" and payload["fields"]["room"] == "Busy":
                route.fulfill(status=409, json={"error": "Room already booked"})
                return
            route.fulfill(json={"id": payload["id"], "revision": payload["revision"] + 1})
            return
        params = parse_qs(urlparse(req.url).query)
        scoped = "subject" in params
        rows = [attendance] if scoped and params["kind"] == ["attendance"] else []
        route.fulfill(json={"courses": [course], "students": [student] if scoped else [], "rows": rows})

    page.route("**/api/erp/records**", register)
    page.route("**/api/erp", lambda r: r.fulfill(json={
        "isDemo": False, "hasCohort": True, "timetable": [], "notices": [], "marksheets": []}))
    page.route("**/api/attendance", lambda r: r.fulfill(json={
        "isDemo": False, "courses": [course], "enrolledStudents": [], "subjects": [],
        "recentLogs": [], "totalAttended": 0, "totalConducted": 0}))
    for width in [390, 1366]:
        page.set_viewport_size({"width": width, "height": 900})
        for kind, button in [("grades", "Manage course results"), ("notices", "Manage campus notices"),
                             ("timetable", "Manage weekly classes"), ("attendance", "Correct attendance")]:
            page.goto(base + ("/attendance" if kind == "attendance" else "/erp#" + kind))
            if role == "student":
                page.wait_for_load_state("networkidle")
                if kind == "grades":
                    expect(page.get_by_text("No results have been published for your account yet.")).to_be_visible()
                expect(page.get_by_role("button", name=button)).to_have_count(0)
                continue
            if kind == "attendance":
                page.get_by_role("button", name="Faculty roll call", exact=True).click()
            page.get_by_role("button", name=button, exact=True).click()
            panel = page.locator("section").filter(has=page.get_by_text("Faculty register", exact=True)).last
            if kind in ("grades", "attendance"):
                panel.get_by_role("combobox", name="Course", exact=True).select_option(course["id"])
            panel.get_by_role("combobox", name="Record", exact=True).select_option(attendance["id"] if kind == "attendance" else "new")
            if kind == "grades":
                panel.locator("[name=student_id]").select_option(student["id"])
                for key, value in [("internal_marks", "0"), ("end_term_marks", "63"), ("grade", "B"), ("credits", "4")]:
                    panel.locator(f"[name={key}]").fill(value)
            elif kind == "notices":
                panel.get_by_label("Title").fill("Fixture")
                panel.get_by_label("Announcement").fill("Sample announcement")
            elif kind == "attendance":
                panel.locator("[name=status]").select_option("late")
            else:
                panel.locator("[name=subject_id]").select_option(course["id"])
                for key, value in [("start_time", "09:00"), ("end_time", "10:00"), ("room", "Busy"), ("faculty_name", "Test")]:
                    panel.locator(f"[name={key}]").fill(value)
            assert page.evaluate("document.documentElement.scrollWidth <= innerWidth"), (kind, width)
            panel.get_by_label("Confirm these changes", exact=False).check()
            submit = panel.locator("button[type=submit]")
            submit.click()
            if kind == "timetable":
                expect(panel.get_by_role("alert")).to_have_text("Room already booked")
                expect(panel.locator("[name=faculty_name]")).to_have_value("Test")
                panel.locator("[name=room]").fill("R1")
                expect(submit).to_be_disabled()
                panel.get_by_label("Confirm these changes", exact=False).check()
                submit.click()
            expect(panel.get_by_text("Saved", exact=False)).to_be_visible()
            assert saves[-1]["kind"] == kind
            if kind == "grades":
                assert saves[-1]["fields"]["internal_marks"] == 0
            if kind == "attendance":
                assert saves[-1]["fields"] == {"status": "late"}
        print(role, width, "academic records passed")
    assert not errors, errors


if __name__ == "__main__":
    with sync_playwright() as playwright:
        browser = playwright.chromium.launch(channel="chromium")
        for fixture in ["faculty", "student"]:
            exercise(browser, fixture, records)
        browser.close()
