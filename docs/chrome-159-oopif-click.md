# Chrome 159: a DevTools click misses a cross-site frame when the emulated scale differs

Found on 2026-12-20 while rerunning the client matrix: with Chrome 159, every headed driver that
clicks the widget's checkbox by position (Playwright, Puppeteer and their forks, nodriver) timed out
under sway. The click reached the top page, with the `<iframe>` element as its target, and never
entered the cross-site frame.

## What happens

A driver sends `Input.dispatchMouseEvent` over the DevTools protocol at the checkbox's position in
the cross-site (out-of-process) frame. With Chrome 158 the browser routes it into that frame. With
Chrome 159 the top page gets `pointermove`, `pointerdown` and `click` on the `<iframe>`, and the frame
gets nothing.

It happens when the driver emulates a viewport whose device scale factor differs from the real
one. Playwright's default context emulates a 1280 by 720 viewport at scale 1. Puppeteer's default
does the same at 800 by 600. The laptop's sway session reports a scale of 1.25, so the two differ.

| Chrome | Display | Viewport emulation | Click reaches the frame |
|---|---|---|---|
| 158.0.8127.88 | sway, scale 1.25 | Playwright default (scale 1) | yes |
| 159.0.8154.112 | sway, scale 1.25 | Playwright default (scale 1) | **no** |
| 159.0.8154.112 | sway, scale 1.25 | none (`viewport: null`) | yes |
| 159.0.8154.112 | Xvfb, scale 1 | Playwright default (scale 1) | yes |
| 159.0.8154.112 | Xvfb, `--force-device-scale-factor=1.25` | Playwright default (scale 1) | **no** |
| 158.0.8127.88 | Xvfb, `--force-device-scale-factor=1.25` | Playwright default (scale 1) | yes |
| 162.0.8228.0 (snapshot #1778556) | Xvfb, `--force-device-scale-factor=1.25` | Playwright default (scale 1) | **no** |

So it isn't specific to Wayland: any display whose scale isn't 1 shows it, once a driver emulates
scale 1. It is still there in today's Chromium. A person's click isn't affected (the 2026-12-19
baseline was ticked by hand on Chrome 159), and neither is a driver that doesn't emulate the
viewport (patchright's recommended `viewport: null`).

## The commit

Bisected on Chromium's Linux snapshot builds between the 158 and 159 branch points (#1727671 to
#1739117) with `tools/oopif-click/snapshot_bisect.py`: last good #1731983, first bad #1732016. Of the
33 commits between them, the cause is

> [`2b6e3f3`](https://chromium-review.googlesource.com/c/chromium/src/+/8459645) "Propagate emulated
> screen info to remote frames" (#1731998, 2026-10-30, crbug 565674536)

It makes remote frames take the effective, emulated screen information instead of the original
one, in `WebRemoteFrameImpl::InitializeFrameVisualProperties`
(`ancestor_widget->GetOriginalScreenInfos()` became `GetScreenInfos()`) and in
`WebFrameWidgetImpl::DidUpdateSurfaceAndScreen`. The emulated screen includes the device scale
factor, so the cross-site frame now renders at the emulated scale (1) while the browser embeds it at
the real one (1.25). Its hit-test region no longer matches where it is drawn, and the browser's
hit testing sends the event to the parent instead.

A fix would propagate the emulated screen to remote frames but keep the real device scale factor,
which emulation already handles for the main frame: the intent of the commit (screen size,
orientation and colour emulation reaching cross-origin iframes) doesn't need the scale.

[Waiting on Chromium CL 8459645](https://chromium-review.googlesource.com/c/chromium/src/+/8459645) to land a fix.

## Consequences here

- The matrix runs Chrome 158 (`.automation/matrix/chrome-deb` is 158.0.8127.88, 159 is kept in
  `chrome-deb-159`) until a fixed Chrome ships. Playwright's own Chromium build (161) and Edge 159
  have the bug, so their headed targets lose the click under sway.
- For bot detection, this is a tell: on a scaled display, a driver with viewport emulation can't
  click into a cross-site challenge frame by position at all on Chrome 159 and later, and a click
  that lands on the `<iframe>` element of the parent page is one no person can make.

## Reproduce

With the server on `https://localhost:8443` (see the README) and the matrix install:

```sh
cd .automation/matrix/pup
# BAD on Chrome 159 and later, GOOD on 158:
SCRATCH=$PWD/.. CHROME_BIN=$PWD/../chrome-deb-159/root/opt/google/chrome/chrome \
  XARGS=--force-device-scale-factor=1.25 xvfb-run -a bun ../../../tools/oopif-click/click.mjs
# Bisect again (each step downloads one snapshot):
cd ../../.. && python3 -I tools/oopif-click/snapshot_bisect.py 1727671 1739117
```
