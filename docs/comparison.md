# Comparison

Which captures may be compared, and how. The captures' format is `FORMAT.md` in the browser-dataset repository.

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

A visitor's reference is a capture related by noise. Failing that, by evolution at most two major versions
away, the nearest first, labelled as such. Failing that, there is none, and the report says so. Among equals,
in this order: the same channel (stable when the visit doesn't show it), not Playwright's build, fewer
`partial` sections, the newest.

WebRTC is compared from what the server saw (`session.webrtc`: STUN attributes and the DTLS hello) and from the codecs
and offer the page read. A visit whose network blocks the port has no `webrtc`, which is not a difference.

## Comparison API

`web/compare.js`, a classic script setting `self.fpCompare`, as `web/headers.js` does:

- `describe(session)` gives the `meta` a session shows by itself, null where it can't tell.
- `relate(metaA, metaB)` gives `{kind, reasons, caveats}`.
- `pick(meta, index)` gives `{entry, kind, caveats}`, or null.
- `compare(a, b, {force, fresh})` takes two captures and gives `{kind, reasons, caveats, counts, rows}`. Each row is
  `{id, layer, status, a, b, why}`.
- `selfCheck(session)` gives the contradictions a session shows with no reference: `[{id, what, values}]`.

Row `status`: `same`; `differs` (the only one highlighted or counted); `device` (hardware, locale, fonts,
window); `noise` (changes between runs); `setup` (follows the display, network, launch or click);
`skipped` (one side never measured it).

`fresh` says that both sides ran on fresh profiles, as in the lab: what a user or an extension could have
changed then counts.

Two visits of one version can differ by a setting that changes several fields at once, such as Firefox's cookie
protection. The engine then needs the setting's other effects before it puts them down to the user.

Which status a field can get comes from a table, `web/fields.js`, checked against repeat captures. A field that
differs between two genuine noise-related captures can't be `differs`.

`e2e/cases.json` lists real sessions and the relations they must have.
