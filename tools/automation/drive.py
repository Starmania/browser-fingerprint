"""Python automation frameworks, run the way drive.mjs runs the JavaScript ones: open the page with the
framework's defaults and keep it open, while launch.py waits for the results through the ?run= tag.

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
    webdriver.Chrome(options=o).get(url)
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
    webdriver.Firefox(options=o, service=gecko_service()).get(url)
    forever()


def undetected_chromedriver(url):
    import undetected_chromedriver as uc

    o = uc.ChromeOptions()
    o.add_argument("--ignore-certificate-errors")
    uc.Chrome(options=o, browser_executable_path=CHROME, no_sandbox=bool(NO_SANDBOX), headless=False).get(url)
    forever()


def nodriver_like(module, url):
    """nodriver and its fork zendriver share an API."""
    nd = __import__(module)

    async def go():
        b = await nd.start(browser_executable_path=CHROME, sandbox=not NO_SANDBOX, headless=False,
                           browser_args=["--ignore-certificate-errors"])
        await b.get(url)
        await forever_async()

    asyncio.run(go())


def seleniumbase_uc(url):
    from seleniumbase import SB

    with SB(uc=True, binary_location=CHROME, headed=True, chromium_arg="--ignore-certificate-errors") as sb:
        sb.uc_open_with_reconnect(url)
        forever()


def camoufox(url, headless):
    from camoufox.sync_api import Camoufox

    with Camoufox(headless=headless) as b:
        b.new_context(ignore_https_errors=True).new_page().goto(url)
        forever()


def pydoll(url):
    from pydoll.browser import Chrome
    from pydoll.browser.options import ChromiumOptions

    async def go():
        o = ChromiumOptions()
        o.binary_location = CHROME
        o.add_argument("--ignore-certificate-errors")
        for a in NO_SANDBOX:
            o.add_argument(a)
        async with Chrome(options=o) as browser:
            tab = await browser.start()
            await tab.go_to(url)
            await forever_async()

    asyncio.run(go())


def drissionpage(url):
    from DrissionPage import ChromiumOptions, ChromiumPage

    o = ChromiumOptions().set_browser_path(CHROME).set_argument("--ignore-certificate-errors").auto_port()
    for a in NO_SANDBOX:
        o.set_argument(a)
    ChromiumPage(o).get(url)
    forever()


def botasaurus(url):
    from botasaurus_driver import Driver

    Driver(headless=False, chrome_executable_path=CHROME, arguments=["--ignore-certificate-errors"]).get(url)
    forever()


def undetected_playwright(url):
    # Not a fork: it patches a Playwright context with puppeteer-extra's stealth evasions.
    from playwright.sync_api import sync_playwright
    from undetected_playwright import Tarnished

    with sync_playwright() as p:
        b = p.chromium.launch(executable_path=CHROME, headless=False)
        context = Tarnished.apply_stealth(b.new_context(ignore_https_errors=True))
        context.new_page().goto(url)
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
    Firefox(options=o, service=gecko_service(), lookup_path=os.path.dirname(FIREFOX)).get(url)
    forever()


def selenium_driverless(url):
    from selenium_driverless import webdriver

    async def go():
        o = webdriver.ChromeOptions()
        o.binary_location = CHROME
        o.add_argument("--ignore-certificate-errors")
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
