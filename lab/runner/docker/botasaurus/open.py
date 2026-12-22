"""The starter template's task shape: a @browser task, with the decorator's defaults, that opens
FP_URL and stays open."""
import os
import time

from botasaurus.browser import Driver, browser


@browser
def open_page(driver: Driver, data):
    driver.get(data["link"])
    while True:
        time.sleep(3600)


if __name__ == "__main__":
    open_page({"link": os.environ["FP_URL"]})
