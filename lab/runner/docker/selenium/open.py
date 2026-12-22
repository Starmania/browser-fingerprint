"""Opens FP_URL through the Selenium grid with default Chrome options and stays open. The only
option added accepts the test certificate, a WebDriver capability that shows nothing in the browser."""
import os
import time

from selenium import webdriver

o = webdriver.ChromeOptions()
o.accept_insecure_certs = True
driver = webdriver.Remote("http://localhost:4444", options=o)
driver.get(os.environ["FP_URL"])
while True:
    time.sleep(3600)
