#!/usr/bin/env python3
"""Download the checksum-pinned couch-tv scenes, fonts and app icons; never upload local files."""
import hashlib
import json
from pathlib import Path
import urllib.request

root = Path(__file__).resolve().parents[1]
allowed = (root / "app/backgrounds", root / "app/fonts", root / "app/icons")
for item in json.loads((root / "assets/landscapes.json").read_text()):
    destination = root / "app" / item["file"]
    if destination.parent not in allowed:
        raise SystemExit("Unexpected destination in manifest")
    if not item["image"].startswith("https://raw.githubusercontent.com/Seagey/couch-tv/"):
        raise SystemExit("Unexpected image source")
    if destination.exists() and hashlib.sha256(destination.read_bytes()).hexdigest() == item["sha256"]:
        print("Already verified:", destination.name)
        continue
    with urllib.request.urlopen(item["image"], timeout=60) as response:
        data = response.read(20 * 1024 * 1024 + 1)
    if len(data) > 20 * 1024 * 1024 or hashlib.sha256(data).hexdigest() != item["sha256"]:
        raise SystemExit("File changed; review source before updating checksum: " + item["file"])
    destination.parent.mkdir(parents=True, exist_ok=True)
    temporary = destination.with_suffix(".part")
    temporary.write_bytes(data)
    temporary.replace(destination)
    print("Downloaded:", item["file"])
