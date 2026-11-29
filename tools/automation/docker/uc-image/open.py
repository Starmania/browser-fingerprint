"""Opens FP_URL with undetected-chromedriver's defaults and stays open. The only option added
accepts the test certificate, a WebDriver capability that shows nothing in the browser."""
import os
import time

import undetected_chromedriver as uc

o = uc.ChromeOptions()
o.accept_insecure_certs = True
driver = uc.Chrome(options=o)
driver.get(os.environ["FP_URL"])
while True:
    time.sleep(3600)
