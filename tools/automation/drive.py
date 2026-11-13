"""Python automation frameworks, run the same way as drive.mjs. usage: drive.py <target>"""
import asyncio
import os
import re
import sys
import time

BASE = os.environ.get("BASE", "https://localhost:8443")
CHROME = os.environ.get("CHROME_BIN")
FIREFOX = os.environ.get("FIREFOX_BIN")
REPORT = re.compile(r"/report/([0-9a-f]{32})")


def wait(get_url):
    end = time.time() + 90
    while time.time() < end:
        m = REPORT.search(get_url())
        if m:
            return m.group(1)
        time.sleep(0.2)
    raise TimeoutError(get_url())


def selenium_chrome(headless):
    from selenium import webdriver

    o = webdriver.ChromeOptions()
    o.binary_location = CHROME
    o.accept_insecure_certs = True
    o.add_argument("--no-sandbox")
    if headless:
        o.add_argument("--headless=new")
    d = webdriver.Chrome(options=o)
    try:
        d.get(BASE + "/?auto")
        return wait(lambda: d.current_url)
    finally:
        d.quit()


def selenium_firefox(headless):
    from selenium import webdriver

    o = webdriver.FirefoxOptions()
    o.binary_location = FIREFOX
    o.accept_insecure_certs = True
    if headless:
        o.add_argument("-headless")
    d = webdriver.Firefox(options=o)
    try:
        d.get(BASE + "/?auto")
        return wait(lambda: d.current_url)
    finally:
        d.quit()


def undetected():
    import undetected_chromedriver as uc

    o = uc.ChromeOptions()
    o.add_argument("--ignore-certificate-errors")
    d = uc.Chrome(options=o, browser_executable_path=CHROME, no_sandbox=True, headless=False)
    try:
        d.get(BASE + "/?auto")
        return wait(lambda: d.current_url)
    finally:
        d.quit()


def nodriver_run():
    import nodriver

    async def go():
        b = await nodriver.start(browser_executable_path=CHROME, sandbox=False, headless=False, browser_args=["--ignore-certificate-errors"])
        tab = await b.get(BASE + "/?auto")
        end = time.time() + 90
        try:
            while time.time() < end:
                await tab
                m = REPORT.search(tab.target.url or "")
                if m:
                    return m.group(1)
                await asyncio.sleep(0.2)
            raise TimeoutError(tab.target.url)
        finally:
            b.stop()

    return asyncio.run(go())


TARGETS = {
    "selenium-chrome-headless": lambda: selenium_chrome(True),
    "selenium-chrome-headed": lambda: selenium_chrome(False),
    "selenium-firefox-headless": lambda: selenium_firefox(True),
    "selenium-firefox-headed": lambda: selenium_firefox(False),
    "undetected-chromedriver-headed": undetected,
    "nodriver-headed": nodriver_run,
}
print(TARGETS[sys.argv[1]]())
