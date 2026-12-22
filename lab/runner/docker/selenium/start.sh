#!/usr/bin/env bash
# Starts the image's own entry point (Xvfb, VNC, the grid), waits for the grid, then opens the page.
/opt/bin/entry_point.sh &
until curl -sf http://localhost:4444/status | grep -q '"ready": *true'; do sleep 1; done
exec python3 /fp/open.py
