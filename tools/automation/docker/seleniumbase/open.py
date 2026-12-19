"""Opens FP_URL in SeleniumBase's UC mode with its defaults and stays open."""
import os
import time

from seleniumbase import SB

with SB(uc=True) as sb:
    sb.uc_open_with_reconnect(os.environ["FP_URL"])
    while True:
        time.sleep(3600)
