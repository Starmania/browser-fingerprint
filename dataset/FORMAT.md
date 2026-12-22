# Capture format

The contract between collector, dataset, comparison and report. Change it here first.

## One file per capture

`dataset/captures/<id>.json`, where `id` is `<browser>-<major>-<os>-<yyyymmdd>-<machine>`, plus `-2`, `-3`
for repeats. A new capture never replaces an old one.

```json
{
  "format": 1,
  "id": "chrome-159-linux-20261219-laptop",
  "meta": {
    "browser": {"name": "chrome", "channel": "stable", "version": "159.0.8154.112"},
    "engine": {"name": "chromium", "version": "159.0.8154.112"},
    "os": {"name": "linux", "version": null},
    "form": "desktop",
    "device": null,
    "machine": "laptop",
    "display": "desktop",
    "network": "loopback",
    "launch": "manual",
    "click": "pointer",
    "captured": "2026-12-19",
    "partial": [],
    "caveats": [],
    "source": "where it came from: file and commit, or report id"
  },
  "session": {}
}
```

- `session` is `/api/session/<id>`, scrubbed: report id `:sid`, hosts `fp.example` and `fp-check.example`,
  no `ip`, no TCP addresses or ports, no `client_random` or `session_id`, no `run` tag in a path.
- Unknown is `null`, never a guess. The user agent is not a source for the OS version: it is frozen.
- `browser.name`: chrome, chromium, edge, brave, opera, vivaldi, firefox, safari, webview.
- `channel`: stable, beta, dev, nightly, esr, testing (Chrome for Testing).
- `os.name`: linux, android, windows, macos, ios. `form`: desktop, phone, tablet.
- `display`: desktop, phone, virtual (sway, Xvfb), headless.
- `network`: loopback, tunnel, lan, internet. TCP is comparable only on lan and internet.
- `launch`: manual or script (started plainly, no driver). Driven browsers don't belong here.
  A session with `navigator.webdriver` true or automation globals is refused.
- `click`: pointer, touch, keyboard, auto (sent without one, as a normal visit is), none (not recorded).
- `session.client.collector` is the version of the page's checks; absent means before version 2.
- `partial`: the sections a capture lacks (`tls`, `http2`, `tcpip`, ...), when only an old profile survives.

`dataset/index.json` is generated: a list of `{id, meta}`.

## What may be compared

Both sides need the same `os.name`, `form` and `engine.name`. Then:

- **noise**: same browser name and same major version.
- **evolution**: same browser name, another major version.
- **difference**: another browser name, same engine major version.
- **none** for the rest, with the reasons. A null needed for the decision gives none.

Channel `testing` counts as another browser: Chrome for Testing has its own TLS and brands. It relates to
stable Chrome of the same engine version by difference, never by noise or evolution. A null channel is not
known to be testing. Between other channels, another channel is only a caveat.

Another channel, full version, OS version or collector is allowed and listed as a caveat.

A visitor's reference is the newest capture related by noise, one of the same channel first, then one with
fewer `partial` sections. Failing that, by evolution one major version
away, labelled as such. Failing that, there is none, and the report says so.

## Comparison API

`web/compare.js`, a classic script setting `self.fpCompare`, as `web/headers.js` does:

- `describe(session)` gives the `meta` a session shows by itself, null where it can't tell.
- `relate(metaA, metaB)` gives `{kind, reasons, caveats}`.
- `pick(meta, index)` gives `{entry, kind, caveats}`, or null.
- `compare(a, b, {force, extensions})` takes two captures and gives `{kind, reasons, caveats, counts, rows}`. Each row is
  `{id, layer, status, a, b, why}`.
- `selfCheck(session)` gives the contradictions a session shows with no reference: `[{id, what, values}]`.

Row `status`: `same`; `differs` (the only one highlighted or counted); `device` (hardware, locale, fonts,
window); `noise` (changes between runs); `setup` (follows the display, network, launch or click);
`skipped` (one side never measured it).

Which status a field can get comes from a table, `web/fields.js`, checked against repeat captures. A field that
differs between two genuine noise-related captures can't be `differs`.

`dataset/cases.json` lists real sessions and the relations they must have.
