# Automation vs clean baselines

Counts of differing fields after removing per-visit noise (tools/fpdiff.py). Same-tool repeat runs differ by 0-1 fields.

## Chrome tools vs real Chrome (Flatpak baseline)

| target                          | TLS | HTTP/2 | Header order | Priority | Identity | Automation flags | Window and screen | Language and locale | Graphics | Media | Layout and fonts | Other | total |
| ------------------------------- | --- | ------ | ------------ | -------- | -------- | ---------------- | ----------------- | ------------------- | -------- | ----- | ---------------- | ----- | ----- |
| control-chrome-plain            | ·   | ·      | ·            | ·        | ·        | ·                | 5                 | ·                   | 1        | 29    | 1                | ·     | 36    |
| undetected-chromedriver-headed  | ·   | ·      | ·            | 1        | ·        | ·                | ·                 | ·                   | 1        | 29    | ·                | ·     | 31    |
| nodriver-headed                 | ·   | ·      | 1            | 1        | ·        | ·                | 5                 | ·                   | 1        | 29    | 1                | ·     | 38    |
| patchright-chrome-headed        | ·   | ·      | 2            | ·        | ·        | ·                | 5                 | ·                   | 1        | 29    | 2                | ·     | 39    |
| puppeteer-chrome-headed         | ·   | ·      | ·            | ·        | ·        | 1                | 5                 | ·                   | 1        | 29    | 1                | ·     | 37    |
| selenium-chrome-headed          | ·   | ·      | ·            | ·        | ·        | 4                | 5                 | ·                   | 1        | 29    | 1                | ·     | 40    |
| pw-chrome-headed                | ·   | ·      | 2            | ·        | ·        | 1                | 5                 | ·                   | 1        | 29    | 2                | ·     | 40    |
| puppeteer-stealth-chrome-headed | ·   | ·      | 14           | 2        | 1        | ·                | 5                 | 4                   | 3        | 29    | 1                | 2     | 61    |
| pw-chrome-headless              | ·   | ·      | 2            | ·        | 3        | 1                | 9                 | ·                   | 5        | 29    | 9                | ·     | 58    |
| selenium-chrome-headless        | ·   | ·      | ·            | ·        | 3        | 4                | 9                 | ·                   | 5        | 29    | 9                | 2     | 61    |
| puppeteer-cft-headless          | 5   | ·      | 11           | ·        | 11       | 3                | 9                 | 2                   | 5        | 29    | 9                | 16    | 100   |

The control is plain Chrome from the .deb with no automation. Its Media differences are Flatpak vs .deb, not automation.

## Same tools vs the plain Chrome control

| target                          | TLS | HTTP/2 | Header order | Priority | Identity | Automation flags | Window and screen | Language and locale | Graphics | Media | Layout and fonts | Other | total |
| ------------------------------- | --- | ------ | ------------ | -------- | -------- | ---------------- | ----------------- | ------------------- | -------- | ----- | ---------------- | ----- | ----- |
| undetected-chromedriver-headed  | ·   | ·      | ·            | 1        | ·        | ·                | 5                 | ·                   | ·        | ·     | 1                | ·     | 7     |
| nodriver-headed                 | ·   | ·      | 1            | 1        | ·        | ·                | ·                 | ·                   | ·        | ·     | 1                | ·     | 3     |
| patchright-chrome-headed        | ·   | ·      | 2            | ·        | ·        | ·                | 3                 | ·                   | 1        | ·     | 2                | ·     | 8     |
| puppeteer-chrome-headed         | ·   | ·      | ·            | ·        | ·        | 1                | 4                 | ·                   | ·        | ·     | 1                | ·     | 6     |
| selenium-chrome-headed          | ·   | ·      | ·            | ·        | ·        | 4                | ·                 | ·                   | ·        | ·     | 1                | ·     | 5     |
| pw-chrome-headed                | ·   | ·      | 2            | ·        | ·        | 1                | 5                 | ·                   | 1        | ·     | 2                | ·     | 11    |
| puppeteer-stealth-chrome-headed | ·   | ·      | 14           | 2        | 1        | ·                | 1                 | 4                   | 2        | ·     | 1                | 2     | 27    |
| pw-chrome-headless              | ·   | ·      | 2            | ·        | 3        | 1                | 9                 | ·                   | 5        | ·     | 9                | ·     | 29    |
| selenium-chrome-headless        | ·   | ·      | ·            | ·        | 3        | 4                | 9                 | ·                   | 5        | ·     | 9                | 2     | 32    |
| puppeteer-cft-headless          | 5   | ·      | 11           | ·        | 11       | 3                | 9                 | 2                   | 5        | ·     | 9                | 16    | 71    |

## Bundled Chromium tools vs real Chromium (snap baseline)

| target                     | TLS | HTTP/2 | Header order | Priority | Identity | Automation flags | Window and screen | Language and locale | Graphics | Media | Layout and fonts | Other | total |
| -------------------------- | --- | ------ | ------------ | -------- | -------- | ---------------- | ----------------- | ------------------- | -------- | ----- | ---------------- | ----- | ----- |
| pw-chromium-headed         | ·   | ·      | 2            | ·        | 5        | 1                | 5                 | ·                   | 1        | 29    | 3                | ·     | 46    |
| pw-chromium-new-headless   | ·   | ·      | 2            | ·        | 5        | 1                | 9                 | ·                   | 5        | 29    | 10               | ·     | 61    |
| pw-chromium-headless-shell | 5   | ·      | 14           | ·        | 11       | 4                | 9                 | 4                   | 5        | 29    | 10               | 15    | 106   |

## Firefox tools vs real Firefox

| target                     | TLS | HTTP/2 | Header order | Priority | Identity | Automation flags | Window and screen | Language and locale | Graphics | Media | Layout and fonts | Other | total |
| -------------------------- | --- | ------ | ------------ | -------- | -------- | ---------------- | ----------------- | ------------------- | -------- | ----- | ---------------- | ----- | ----- |
| selenium-firefox-headed    | ·   | ·      | 14           | ·        | ·        | 1                | 7                 | 10                  | 4        | ·     | ·                | ·     | 36    |
| selenium-firefox-headless  | ·   | ·      | 14           | ·        | ·        | 1                | 7                 | 10                  | 1        | ·     | 2                | 2     | 37    |
| puppeteer-firefox-headless | ·   | ·      | 14           | ·        | ·        | 1                | 8                 | 10                  | 1        | ·     | 2                | 2     | 38    |
| pw-firefox-headed          | ·   | ·      | 14           | ·        | 3        | 1                | 7                 | 10                  | 5        | 1     | 2                | 3     | 46    |
| pw-firefox-headless        | ·   | ·      | 14           | ·        | 3        | 1                | 7                 | 10                  | 2        | 1     | 2                | 3     | 43    |
