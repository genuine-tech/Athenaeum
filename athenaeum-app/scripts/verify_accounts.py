"""Check signup, login, profile editing and faculty routing with isolated browser fixtures."""
import time
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect
from verify_recovery import base, user


def exercise(browser, role, check_records=None):
    ctx = browser.new_context(viewport={"width": 390 if role == "student" else 1366, "height": 850})
    # User-controlled metadata must never unlock moderation.
    account = {**user, "user_metadata": {"role": "admin"}, "app_metadata": {"campus_role": role}}
    profile = {"id": user["id"], "full_name": "Test Reader", "role": role,
               "department": None, "semester": None}
    calls = []

    def backend(route):
        req = route.request
        url = urlparse(req.url)
        if req.method == "OPTIONS":
            route.fulfill(status=204, headers={"Access-Control-Allow-Origin": base,
                          "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PATCH"})
            return
        action = url.path.rsplit("/", 1)[-1]
        calls.append((action, req.method))
        if action == "signup":
            assert req.post_data_json["data"] == {"full_name": "Test Reader"}
            assert parse_qs(url.query)["redirect_to"][0].split("?")[0] == base + "/profile"
            result = {**user, "identities": []}
        elif action == "token":
            result = {"user": account, "access_token": "test-only", "refresh_token": "test-only",
                      "token_type": "bearer", "expires_in": 3600, "expires_at": int(time.time()) + 3600}
        elif action == "user":
            result = account
        elif action == "profiles":
            if req.method == "PATCH":
                assert req.post_data_json == {"full_name": "Updated Reader"}
                assert parse_qs(url.query)["id"] == ["eq." + user["id"]]
                profile.update(req.post_data_json)
            result = [profile]
        elif action == "logout":
            result = {}
        else:
            result = []
        route.fulfill(json=result, headers={"Access-Control-Allow-Origin": base})

    ctx.route("**/auth/v1/**", backend)
    ctx.route("**/rest/v1/**", backend)
    ctx.route("**/api/profile/activity", lambda r: r.fulfill(json={
        "uploads": 0, "attended": 0, "total": 0, "results": 0, "applications": 0}))
    page = ctx.new_page()
    page.set_default_timeout(8000)
    page.goto(base + "/auth?next=profile")
    modes = page.get_by_role("group", name="Account access")
    submit = page.locator("form button[type=submit]")
    email = page.get_by_label("Email address")
    password = page.get_by_label("Password", exact=True)
    if role == "student":
        email.fill(user["email"])
        password.fill("old-draft")
        modes.get_by_role("button", name="Create account").click()
        expect(email).to_have_value(user["email"])
        expect(password).to_have_value("")
        name = page.get_by_label("Full name")
        name.fill("   ")
        password.fill("short")
        submit.click()
        expect(name).to_be_focused()
        expect(password).to_have_attribute("aria-invalid", "true")
        assert ("signup", "POST") not in calls
        name.fill(" Test Reader ")
        password.fill("Demo-only-123")
        expect(page.get_by_text("Minimum length met")).to_be_visible()
        submit.click()
        expect(page.get_by_role("heading", name="Check your email")).to_be_focused()
        page.get_by_role("button", name="Back to sign in").click()
        expect(email).to_be_focused()
        expect(email).to_have_value(user["email"])
        expect(password).to_have_value("")
    email.fill(user["email"])
    password.fill("Demo-only-123")
    submit.click()
    expect(page.get_by_role("heading", name="Test Reader")).to_be_visible()
    page.get_by_label("Full name").fill("Updated Reader")
    page.get_by_role("button", name="Save changes").click()
    expect(page.get_by_role("heading", name="Updated Reader")).to_be_visible()
    page.reload()
    expect(page.get_by_role("heading", name="Updated Reader")).to_be_visible()
    page.goto(base + "/moderation")
    expected = "Faculty access required" if role == "student" else "Faculty moderation"
    expect(page.get_by_role("heading", name=expected)).to_be_visible()
    if role == "faculty":
        expect(page.get_by_text("No resources in this view")).to_be_visible()
    else:
        assert ("resources", "GET") not in calls
    print(role, "profile edit, session reload and moderation access passed")
    if check_records:
        check_records(page, role)
    ctx.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(channel="chromium")
        for fixture in ["student", "faculty"]:
            exercise(chromium, fixture)
        chromium.close()
