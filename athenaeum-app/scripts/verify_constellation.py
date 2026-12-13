"""Exercise reduced motion and alternative access with real Vault results."""
from playwright.sync_api import sync_playwright, expect
from verify_accessibility import base, scan


def paints(page):
    return page.evaluate("window.paints")


def assert_idle(page):
    page.wait_for_timeout(250)
    start = paints(page)
    page.wait_for_timeout(450)
    assert paints(page) == start, "Canvas kept painting"


def verify(browser):
    page = browser.new_page(viewport=dict(width=390, height=760), has_touch=True,
                            device_scale_factor=3, reduced_motion="reduce")
    page.add_init_script("""window.paints = 0;
        const clear = CanvasRenderingContext2D.prototype.clearRect;
        CanvasRenderingContext2D.prototype.clearRect = function(...args) {
            if (this.canvas.closest('section[aria-label="Resource constellation"]')) window.paints++;
            return clear.apply(this,args);
        };""")
    page.goto(base + "/browse?view=constellation")
    region = page.get_by_role("region", name="Resource constellation")
    picker = region.get_by_role("combobox", name="Choose a resource")
    expect(picker).to_be_visible(timeout=20000)
    canvas = region.locator("canvas")
    canvas.scroll_into_view_if_needed()
    page.wait_for_function("window.paints > 0")
    assert_idle(page)
    expect(region.get_by_role("button", name="Play motion")).to_be_visible()
    assert canvas.evaluate("el => el.width <= el.clientWidth * 2")
    assert page.evaluate("document.documentElement.scrollWidth <= innerWidth")
    total = picker.locator("option").count()
    assert total >= 2, "Use a seeded Vault with at least two results"
    print("Resources available to keyboard users", total)
    tree = region.aria_snapshot()
    for name in ('button "Play motion"', 'combobox "Choose a resource"', 'link "Open resource"'):
        assert name in tree, name
    scan(page)
    picker.focus()
    page.keyboard.press("End")
    target = picker.input_value()
    assert target == picker.locator("option").last.get_attribute("value")
    page.keyboard.press("Tab")
    link = region.get_by_role("link", name="Open resource")
    expect(link).to_be_focused()
    expect(link).to_have_attribute("href", "/resources/" + target + "?view=constellation")
    page.emulate_media(reduced_motion="no-preference")
    region.get_by_role("button", name="Play motion").click()
    start = paints(page)
    page.wait_for_function("n => window.paints > n + 3", arg=start)
    page.set_viewport_size(dict(width=1366, height=420))
    canvas.scroll_into_view_if_needed()
    expect(canvas).to_be_visible()
    page.evaluate("document.querySelector('main').style.paddingBottom = '200vh'; scrollTo(0,document.body.scrollHeight)")
    expect(canvas).not_to_be_in_viewport()
    assert_idle(page)
    canvas.scroll_into_view_if_needed()
    page.wait_for_function("n => window.paints > n + 3", arg=paints(page))
    page.emulate_media(reduced_motion="reduce")
    expect(region.get_by_role("button", name="Play motion")).to_be_visible()
    assert_idle(page)
    print("Reduced motion, pixel density, resize and viewport suspension passed")
    link.focus()
    page.keyboard.press("Enter")
    page.wait_for_url(base + "/resources/" + target + "?view=constellation")
    page.close()


if __name__ == "__main__":
    with sync_playwright() as playwright:
        chromium = playwright.chromium.launch(channel="chromium")
        verify(chromium)
        chromium.close()
