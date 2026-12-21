#!/usr/bin/env python3
"""Open the local game only after the HTTP server is accepting connections."""
import socket
import sys
import time
import webbrowser

HOST = sys.argv[1] if len(sys.argv) > 1 else "127.0.0.1"
PORT = int(sys.argv[2]) if len(sys.argv) > 2 else 8765
URL = f"http://{HOST}:{PORT}/index.html"
deadline = time.monotonic() + 20.0

while time.monotonic() < deadline:
    try:
        with socket.create_connection((HOST, PORT), timeout=0.5):
            webbrowser.open(URL)
            raise SystemExit(0)
    except OSError:
        time.sleep(0.2)

print(f"HTTP-сервер не запустился: {HOST}:{PORT}", file=sys.stderr)
raise SystemExit(1)
