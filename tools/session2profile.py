#!/usr/bin/env python3
"""Turns a saved session (/api/session/<id>) into a baseline profile for reference/.

  python3 tools/session2profile.py SESSION.json > reference/<name>.json

It builds what /api/profile/<id> would have served (store.go, Session.Profile), then makes the
result safe to publish: the report id becomes ":sid", the test hosts become fp.example and
fp-check.example, and captures made before the page's own headers were renamed get the new names
(cf-chl -> x-fp-token, cf-chl-ra -> x-fp-attempt).
"""
import json
import re
import sys

RENAMED = [("cf-chl-ra", "x-fp-attempt"), ("cf-chl", "x-fp-token")]


def urgency(value):
    for part in value.split(","):
        part = part.strip()
        if re.fullmatch(r"u=[0-7]", part):
            return part[2]
    return "3"


def profile(s):
    orders, weights, identity = {}, {}, {}
    for kind, c in s["requests"].items():
        orders[kind] = c.get("order") or []
        if c.get("priority"):
            for h in c.get("headers") or []:
                name, _, value = h.partition(": ")
                if name == "priority":
                    weights[urgency(value)] = c["priority"]["weight"]
    for h in (s["requests"].get("navigation") or {}).get("headers") or []:
        name, _, value = h.partition(": ")
        if name == "user-agent" or name.startswith("sec-ch-"):
            identity["User-Agent" if name == "user-agent" else name] = value
    transport = {"headers": identity, "requests": {"headers": orders, "weights": weights}}
    client = s.get("client") or {}
    transport.update(client.get("transport") or {})
    out = {"transport": transport, "answers": None, "challenge_page_answers": None}
    out.update({k: v for k, v in client.items() if k != "transport"})
    return out


def scrub(text, s):
    text = text.replace(s["id"], ":sid")
    hosts = {}
    nav, frame = s["requests"].get("navigation"), s["requests"].get("iframe")
    if nav and nav.get("host"):
        hosts[nav["host"]] = "fp.example"
    if frame and frame.get("host"):
        hosts[frame["host"]] = "fp-check.example"
    for real, public in sorted(hosts.items(), key=lambda kv: -len(kv[0])):
        text = text.replace(real, public)
    for old, new in RENAMED:
        text = re.sub(rf"\b{old}\b", new, text)
    return text


if __name__ == "__main__":
    session = json.load(open(sys.argv[1]))
    print(scrub(json.dumps(profile(session), indent=2, ensure_ascii=False), session))
