#!/bin/sh
# Install Linux workstation dependencies, then launch the shared TV wizard.
set -eu
for argument; do
	case "$argument" in
	--help | -h)
		printf '%s\n' 'Usage: sh requirements.sh [requirements.py options]' 'Installs Python, Git, OpenSSH client, Node/npm and webOS CLI.'
		exit 0
		;;
	esac
done
if [ "$(id -u)" -eq 0 ]; then
	run_admin() { "$@"; }
elif command -v sudo >/dev/null 2>&1; then
	run_admin() { sudo "$@"; }
else
	printf '%s\n' 'Install sudo or run this installer as root.' >&2
	exit 1
fi
if command -v apt-get >/dev/null 2>&1; then
	run_admin apt-get update
	run_admin apt-get install -y python3 git openssh-client
	run_admin apt-get install -y nodejs npm
elif command -v dnf >/dev/null 2>&1; then
	run_admin dnf install -y python3 git openssh-clients
	run_admin dnf install -y nodejs npm
elif command -v pacman >/dev/null 2>&1; then
	run_admin pacman -S --needed --noconfirm python git openssh
	run_admin pacman -S --needed --noconfirm nodejs npm
elif command -v zypper >/dev/null 2>&1; then
	run_admin zypper --non-interactive install python3 git openssh-clients
	run_admin zypper --non-interactive install nodejs npm
else
	printf '%s\n' 'Unsupported package manager. Install Python 3.9+, Git and OpenSSH client manually.' >&2
	exit 1
fi
python3 -c 'import sys; sys.exit(0 if sys.version_info >= (3, 9) else 1)' || {
	printf '%s\n' 'Python 3.9+ is required; upgrade your distribution Python.' >&2
	exit 1
}
node -e 'process.exit(Number(process.versions.node.split(".")[0]) >= 20 ? 0 : 1)' || {
	printf '%s\n' 'webOS CLI requires Node.js 20+. Upgrade Node.js (or your distribution), then rerun.' >&2
	exit 1
}
if ! command -v ares-setup-device >/dev/null 2>&1 || ! command -v ares-novacom >/dev/null 2>&1 || ! command -v ares-package >/dev/null 2>&1; then
	run_admin npm install -g @webos-tools/cli
fi
exec python3 "$(dirname "$0")/requirements.py" "$@"
