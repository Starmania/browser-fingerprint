"""Python automation frameworks, run the way drive.mjs runs the JavaScript ones: open the page with the
framework's defaults, click the widget's checkbox, and keep it open, while launch.py waits for the
results through the ?run= tag. pydoll, DrissionPage, botasaurus and selenium-driverless don't click
yet: launch.py opens a plain visit for them.

No target passes --ignore-certificate-errors: Chrome shows an "unsupported command-line flag" bar
for it, which shortens the viewport. launch.py makes Chrome trust the test CA instead (see there);
the WebDriver capability accept_insecure_certs shows nothing and stays.

  python drive.py <target> <url>

Most targets run in $SCRATCH/py. The "undetected" family pins older framework versions and runs in
$SCRATCH/py-undetected; UNDETECTED below lists which.
"""
import asyncio
import os
import sys
import time

CHROME = os.environ.get("CHROME_BIN")
FIREFOX = os.environ.get("FIREFOX_BIN")
GECKODRIVER = os.environ.get("GECKODRIVER_BIN")
NO_SANDBOX = ["--no-sandbox"] if os.environ.get("SANDBOX") == "0" else []


def forever():
    while True:
        time.sleep(3600)


# The results go out on a click of the widget's checkbox, in a closed shadow root inside a cross-site
# frame (web/frame.js). Each framework first tries its own way to click an element there, then
# clicks the box's position. Which one worked is written to the log as "click: <how>" for launch.py.
# Only a visit with ?click waits for one.
WIDGET = 'iframe[title="Browser checks"]'
BOX = (9 + 12, 20.5 + 12)  # the box's centre in the frame: 9 px left, 20.5 px down, 24 px square
ARMED = "return /Tick/.test(document.getElementById('status')?.textContent || '')"


def clicks(url):
    return "click" in url.split("?", 1)[-1].split("&")


def report(how):
    print(f"click: {how}", flush=True)


def selenium_click(d, url):
    """Selenium and the frameworks built on it: the element's shadow_root, else an offset click."""
    if not clicks(url):
        return
    from selenium.webdriver.common.action_chains import ActionChains
    from selenium.webdriver.common.by import By
    from selenium.webdriver.support.ui import WebDriverWait

    try:
        WebDriverWait(d, 120).until(lambda d: d.execute_script(ARMED))
        frame = d.find_element(By.CSS_SELECTOR, WIDGET)
        try:
            d.switch_to.frame(frame)
            d.find_element(By.ID, "widget-host").shadow_root.find_element(By.CSS_SELECTOR, "#check").click()
            report("shadow_root")
        except Exception:
            d.switch_to.default_content()
            # Offsets count from the element's centre; the frame is 300 by 65.
            ActionChains(d).move_to_element_with_offset(frame, BOX[0] - 150, BOX[1] - 32.5).click().perform()
            report("position")
        finally:
            d.switch_to.default_content()
    except Exception as e:
        report(f"failed {type(e).__name__}: {str(e).splitlines()[0] if str(e) else ''}")


def playwright_click(page, url):
    """Playwright for Python (camoufox, undetected-playwright): a locator, else the mouse."""
    if not clicks(url):
        return
    try:
        page.wait_for_function(ARMED.replace("return ", "() => "), timeout=120000)
        try:
            page.frame_locator(WIDGET).locator("#check").click(timeout=5000)
            report("locator")
        except Exception:
            f = page.locator(WIDGET).bounding_box()
            page.mouse.click(f["x"] + BOX[0], f["y"] + BOX[1])
            report("position")
    except Exception as e:
        report(f"failed {type(e).__name__}: {e}")


async def nodriver_click(tab, url):
    """nodriver and zendriver: their own element search, else a click at the box's position."""
    if not clicks(url):
        return
    try:
        for _ in range(240):
            if await tab.evaluate(ARMED.replace("return ", "")):
                break
            await asyncio.sleep(0.5)
        try:
            el = await tab.select("#check", timeout=5)
            await el.click()
            report("select")
        except Exception:
            pos = await tab.evaluate(f"(() => {{ const r = document.querySelector('{WIDGET}').getBoundingClientRect(); return r.x + ',' + r.y; }})()")
            x, y = (float(v) for v in str(pos).split(","))
            await tab.mouse_click(x + BOX[0], y + BOX[1])
            report("position")
    except Exception as e:
        report(f"failed {type(e).__name__}: {e}")


async def forever_async():
    await asyncio.Event().wait()


def selenium_chrome(url, headless):
    from selenium import webdriver

    o = webdriver.ChromeOptions()
    o.binary_location = CHROME
    o.accept_insecure_certs = True
    for a in NO_SANDBOX:
        o.add_argument(a)
    if headless:
        o.add_argument("--headless=new")
    d = webdriver.Chrome(options=o)
    d.get(url)
    selenium_click(d, url)
    forever()


def gecko_service():
    """The matrix's own geckodriver: the one on PATH can be a confined snap that can't see the display."""
    from selenium.webdriver.firefox.service import Service

    return Service(executable_path=GECKODRIVER) if GECKODRIVER and os.path.exists(GECKODRIVER) else Service()


def selenium_firefox(url, headless):
    from selenium import webdriver

    o = webdriver.FirefoxOptions()
    o.binary_location = FIREFOX
    o.accept_insecure_certs = True
    if headless:
        o.add_argument("-headless")
    d = webdriver.Firefox(options=o, service=gecko_service())
    d.get(url)
    selenium_click(d, url)
    forever()


def undetected_chromedriver(url):
    import undetected_chromedriver as uc

    o = uc.ChromeOptions()
    d = uc.Chrome(options=o, browser_executable_path=CHROME, no_sandbox=bool(NO_SANDBOX), headless=False)
    d.get(url)
    selenium_click(d, url)
    forever()


def nodriver_like(module, url):
    """nodriver and its fork zendriver share an API."""
    nd = __import__(module)

    async def go():
        b = await nd.start(browser_executable_path=CHROME, sandbox=not NO_SANDBOX, headless=False)
        tab = await b.get(url)
        await nodriver_click(tab, url)
        await forever_async()

    asyncio.run(go())


def seleniumbase_uc(url):
    from seleniumbase import SB

    with SB(uc=True, binary_location=CHROME, headed=True) as sb:
        sb.uc_open_with_reconnect(url)
        selenium_click(sb.driver, url)
        forever()


def camoufox(url, headless):
    from camoufox.sync_api import Camoufox

    with Camoufox(headless=headless) as b:
        page = b.new_context(ignore_https_errors=True).new_page()
        page.goto(url)
        playwright_click(page, url)
        forever()


def pydoll(url):
    from pydoll.browser import Chrome
    from pydoll.browser.options import ChromiumOptions

    async def go():
        o = ChromiumOptions()
        o.binary_location = CHROME
        for a in NO_SANDBOX:
            o.add_argument(a)
        async with Chrome(options=o) as browser:
            tab = await browser.start()
            await tab.go_to(url)
            await forever_async()

    asyncio.run(go())


def drissionpage(url):
    from DrissionPage import ChromiumOptions, ChromiumPage

    o = ChromiumOptions().set_browser_path(CHROME).auto_port()
    for a in NO_SANDBOX:
        o.set_argument(a)
    ChromiumPage(o).get(url)
    forever()


def botasaurus(url):
    from botasaurus_driver import Driver

    Driver(headless=False, chrome_executable_path=CHROME).get(url)
    forever()


def undetected_playwright(url):
    # Not a fork: it patches a Playwright context with puppeteer-extra's stealth evasions.
    from playwright.sync_api import sync_playwright
    from undetected_playwright import Tarnished

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=False)
        context = Tarnished.apply_stealth(b.new_context(ignore_https_errors=True))
        page = context.new_page()
        page.goto(url)
        playwright_click(page, url)
        forever()


def undetected_geckodriver(url):
    from selenium.webdriver import FirefoxOptions
    from undetected_geckodriver import Firefox

    import shutil

    o = FirefoxOptions()
    o.accept_insecure_certs = True
    # It patches a copy of a Firefox installation, by default /usr/lib/firefox, made once into
    # ~/.cache/undetected_firefox and reused after, whichever Firefox it came from. Copy it fresh.
    shutil.rmtree(os.path.expanduser("~/.cache/undetected_firefox"), ignore_errors=True)
    d = Firefox(options=o, service=gecko_service(), lookup_path=os.path.dirname(FIREFOX))
    d.get(url)
    selenium_click(d, url)
    forever()


def selenium_driverless(url):
    from selenium_driverless import webdriver

    async def go():
        o = webdriver.ChromeOptions()
        o.binary_location = CHROME
        for a in NO_SANDBOX:
            o.add_argument(a)
        async with webdriver.Chrome(options=o) as d:
            await d.get(url)
            await forever_async()

    asyncio.run(go())


TARGETS = {
    "selenium-chrome-headless": lambda u: selenium_chrome(u, True),
    "selenium-chrome-headed": lambda u: selenium_chrome(u, False),
    "selenium-firefox-headless": lambda u: selenium_firefox(u, True),
    "selenium-firefox-headed": lambda u: selenium_firefox(u, False),
    "nodriver-headed": lambda u: nodriver_like("nodriver", u),
    "zendriver-headed": lambda u: nodriver_like("zendriver", u),
    "seleniumbase-uc-headed": seleniumbase_uc,
    "camoufox-headless": lambda u: camoufox(u, True),
    "camoufox-headed": lambda u: camoufox(u, False),
    "pydoll-headed": pydoll,
    "drissionpage-headed": drissionpage,
    "botasaurus-headed": botasaurus,
    # The undetected family, in $SCRATCH/py-undetected
    "undetected-chromedriver-headed": undetected_chromedriver,
    "undetected-playwright-headed": undetected_playwright,
    "undetected-geckodriver-headed": undetected_geckodriver,
    "selenium-driverless-headed": selenium_driverless,
}
UNDETECTED = {"undetected-chromedriver-headed", "undetected-playwright-headed", "undetected-geckodriver-headed",
              "selenium-driverless-headed"}

if __name__ == "__main__":
    target, url = sys.argv[1:3]
    if target not in TARGETS:
        sys.exit(f"unknown target {target}; known: {' '.join(TARGETS)}")
    TARGETS[target](url)
