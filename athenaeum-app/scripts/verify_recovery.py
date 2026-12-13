"""Browser integration check with a simulated Supabase mail callback. No mail is sent."""
import base64
import hashlib
import json
import os
import time
from urllib.parse import urlparse, parse_qs
from playwright.sync_api import sync_playwright, expect

base = os.environ.get("APP_URL", "http://127.0.0.1:3002").rstrip("/")
user = {"id": "11111111-1111-4111-8111-111111111111", "aud": "authenticated",
        "email": "demo@example.invalid", "app_metadata": {}, "user_metadata": {}}


def exercise(browser, width):
    ctx = browser.new_context(viewport={"width": width, "height": 850}, reduced_motion="reduce")
    events = []
    errors = []
    flow = {}

    def intercept(route):
        req = route.request
        url = urlparse(req.url)
        if req.method == "OPTIONS":
            route.fulfill(status=204, headers={"Access-Control-Allow-Origin": base,
                          "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET,POST,PUT"})
            return
        action = url.path.rsplit("/", 1)[-1]
        events.append((action, req.method))
        result = {}
        if action == "recover":
            flow["redirect"] = parse_qs(url.query)["redirect_to"][0]
            flow["challenge"] = req.post_data_json["code_challenge"]
            assert req.post_data_json["email"] == user["email"]
        elif action == "token":
            verifier = req.post_data_json["code_verifier"]
            digest = hashlib.sha256(verifier.encode()).digest()
            assert base64.urlsafe_b64encode(digest).decode().rstrip("=") == flow["challenge"]
            result = {"user": user, "access_token": "test-only", "refresh_token": "test-only",
                      "token_type": "bearer", "expires_in": 3600, "expires_at": int(time.time()) + 3600}
        elif action == "user":
            if req.method == "PUT":
                assert req.post_data_json["password"] == "Test-only-123"
            result = user
        elif action != "logout":
            route.abort()
            return
        route.fulfill(json=result, headers={"Access-Control-Allow-Origin": base})

    ctx.route("**/auth/v1/**", intercept)
    page = ctx.new_page()
    page.on("pageerror", lambda exc: errors.append(str(exc)))
    page.goto(base + "/auth")
    page.get_by_role("link", name="Forgot password?").click()
    expect(page.get_by_role("heading", name="Forgot password?")).to_be_visible()
    page.get_by_label("Email address").fill(user["email"])
    page.get_by_role("button", name="Send reset link").click()
    expect(page.get_by_role("heading", name="Check your email")).to_be_visible()
    redirect = flow["redirect"]
    assert redirect.split("?")[0] == base + "/auth/reset"
    tab = ctx.new_page()
    tab.on("pageerror", lambda exc: errors.append(str(exc)))
    tab.goto(redirect + ("&" if "?" in redirect else "?") + "code=browser-test")
    expect(tab.get_by_role("heading", name="Choose a password")).to_be_visible()
    expect(tab).to_have_url(base + "/auth/reset")
    assert tab.evaluate("document.documentElement.scrollWidth <= innerWidth")
    tab.get_by_label("New password", exact=True).fill("Test-only-123")
    tab.get_by_label("Confirm new password").fill("Different-123")
    tab.get_by_role("button", name="Save password").click()
    expect(tab.locator("form").get_by_role("alert")).to_contain_text("match")
    assert ("user", "PUT") not in events
    tab.get_by_label("Confirm new password").fill("Test-only-123")
    tab.get_by_role("button", name="Save password").click()
    expect(tab.get_by_role("heading", name="Password updated")).to_be_visible()
    assert events.count(("user", "PUT")) == events.count(("token", "POST")) == 1
    assert not any("auth-token" in c["name"] for c in ctx.cookies())
    tab.goto(base + "/auth/reset?error=access_denied#error_code=otp_expired")
    expect(tab.get_by_role("heading", name="Link unavailable")).to_be_visible()
    expect(tab).to_have_url(base + "/auth/reset")
    expect(tab.get_by_role("button", name="Send reset link")).to_be_visible()
    assert not errors, errors
    print(width, "reset, PKCE, single use, mismatch and expiry passed")
    ctx.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(channel="chromium")
        for size in [390, 1366]:
            exercise(chromium, size)
        chromium.close()
