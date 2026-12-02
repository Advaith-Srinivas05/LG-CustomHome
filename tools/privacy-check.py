#!/usr/bin/env python3
"""Heuristic scan of staged blobs. Reports paths and rules, never matched values."""
import hashlib
import re
import subprocess
import sys

rules = {
    "private-key": re.compile(r"-----BEGIN (?:OPENSSH |RSA |EC |DSA )?PRIVATE KEY-----"),
    "private-ipv4": re.compile(r"\b(?:10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(?:1[6-9]|2\d|3[01])\.\d+\.\d+)\b"),
    "mac-address": re.compile(r"\b(?:[0-9a-fA-F]{2}:){5}[0-9a-fA-F]{2}\b"),
    "personal-home-path": re.compile(r"(?<![A-Za-z0-9_/])/(?:home|Users)/[A-Za-z0-9_.-]+/"),
    "github-token": re.compile(r"\b(?:gh[pousr]_[A-Za-z0-9]{30,}|github_pat_[A-Za-z0-9_]{30,})\b"),
    "aws-key": re.compile(r"\b(?:AKIA|ASIA)[A-Z0-9]{16}\b"),
    "jwt": re.compile(r"\beyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]+\b"),
    "credential-value": re.compile(r'''(?i)["']?(?:client[-_]?key|password|passphrase|access[-_]?token|refresh[-_]?token)["']?\s*[:=]\s*["'][A-Za-z0-9_+/=.-]{6,}["']'''),
    "credential-url": re.compile(r"https?://[^\s/@]+:[^\s/@]+@"),
    "email-address": re.compile(r"\b[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}\b"),
}
# Only these exact, visually reviewed documentation captures are allowed.
reviewed_screenshots = {
    "docs/screenshots/appearance.jpg": "860fa8d2e65f7e660100a32219451f25cd76f200cee123c8d386df0615de5d22",
    "docs/screenshots/apps.jpg": "7d014a741ed0023baad115eb8aae20ec56efdabea09954a241e3287822174f30",
    "docs/screenshots/cast.jpg": "5a8f817670e227723fd117b3ab1310517b031e7edc8e20349ff13544afafe3d3",
    "docs/screenshots/home.jpg": "9b7a8e64446746aab1e7bf399d588b17f410426ee31e251f34ec6b884cfe82b2",
    "docs/screenshots/more.jpg": "c9970c07657944148e4353bcf5852cb281140037c8890987644f51f0309ee20c",
    "docs/screenshots/scene-dawn.jpg": "cdaab712e530f3ffa66a717097e04dbd186285931f9d1519a72cefb20cd5fe60",
    "docs/screenshots/scene-fog.jpg": "480617e23fcd8b635cc3a5f4a66afce586c60f554a3aa626d9a819ccfcbe9735",
    "docs/screenshots/scene-golden.jpg": "f94ff867f23167c2455d2285ae1c2b1e7a42c83a8229c4a7c4a85dd959760bef",
    "docs/screenshots/scene-water.jpg": "817e2084a1ffa313702175759fb6993f9d5624756164b4c6e834093b8ec1b9d2",
}

paths = subprocess.check_output(["git", "diff", "--cached", "--name-only", "--diff-filter=ACMR", "-z"]).split(b"\0")
issues = []
count = 0
for raw in filter(None, paths):
    path = raw.decode()
    count += 1
    data = subprocess.check_output(["git", "show", ":" + path])
    if path in reviewed_screenshots:
        if hashlib.sha256(data).hexdigest() != reviewed_screenshots[path]:
            issues.append((path, "unreviewed-screenshot-content"))
        continue
    if path.startswith(("private/", "backups/", "logs/", "dist/")) or path.endswith((".ipk", ".pem", ".key", ".tar", ".gz", ".png", ".jpg", ".jpeg")):
        issues.append((path, "private-or-binary-artifact"))
    try:
        text = data.decode("utf-8")
    except UnicodeDecodeError:
        issues.append((path, "non-text-blob"))
        continue
    for name, pattern in rules.items():
        if pattern.search(text):
            issues.append((path, name))
for path, reason in issues:
    print(f"REVIEW {path}: {reason}")
print(f"Scanned {count} staged files; {len(issues)} findings.")
sys.exit(bool(issues))
