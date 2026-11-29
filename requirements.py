#!/usr/bin/env python3
"""Guided, read-only setup checklist for LG webOS Debloat."""

import argparse
import importlib.util
from pathlib import Path
import shutil
import re
import sys
import subprocess
import webbrowser


ROOTING_GUIDE = "https://www.webosbrew.org/rooting/"


def open_rooting_guide():
    """Open the upstream fallback, retaining a usable URL on headless systems."""
    print("Rooting instructions: " + ROOTING_GUIDE)
    try:
        opened = webbrowser.open(ROOTING_GUIDE, new=2)
    except (webbrowser.Error, OSError):
        opened = False
    if not opened:
        print("Could not open a browser. Open the URL above on your computer.")


def tv_setup(version):
    """Guide compatibility checks without treating a version as proof of rootability."""
    match = re.fullmatch(r"(\d+)(?:\.\d+)*", version)
    if not match or int(match[1]) < 2:
        raise ValueError('Enter a webOS version of 2 or newer, such as 2.0 or 4.5.')
    print('\nLG webOS ' + version + ' setup')
    print('Find the exact model and software/firmware version in TV Settings > About.')
    print('Firmware version and webOS version are different; record both.')
    print('Check your exact model and firmware at https://cani.rootmy.tv/')
    print('Follow the method linked by that checker: https://www.webosbrew.org/rooting/')
    if int(match[1]) < 3 or version.startswith('3.0') or version == '3':
        print('Older webOS: historical software methods have been patched. Do not assume')
        print('GetMeNow or RootMy.TV works. If no method is listed, stop setup here.')
    else:
        print('The rooting guide lists DejaVuln for 3.5+ and faultmanager for 4.0+.')
        print('These are candidates only; verify exact firmware compatibility first.')
    print('Supported rooting tools commonly install Homebrew Channel automatically.')
    print('Complete any USB or TV-screen steps required by that method, then open')
    print('Homebrew Channel and confirm root status OK before continuing.')
    print('There is no universal automatic rooting method for all LG webOS 2+ TVs.')


def setup_developer_key():
    """Let the LG CLI handle device configuration and secret entry directly."""
    tools = [shutil.which(name) for name in ('ares-setup-device', 'ares-novacom')]
    if not all(tools):
        raise ValueError('Install webOS CLI first: npm install -g @webos-tools/cli')
    print('Sign up at https://webostv.developer.lge.com/ and sign into the TV Developer Mode app.')
    print('Enable Developer Mode, reboot if requested, then reopen the app.')
    print('In the CLI choose add (or modify your existing device), use the TV IP,')
    print('port 9922 and user prisoner. Keep a separate device name for root SSH.')
    subprocess.run([tools[0]], check=True)
    device = input('Device name you configured in the CLI: ').strip()
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_-]*', device):
        raise ValueError('Use a device name containing only letters, numbers, underscores or hyphens.')
    input('Enable Key Server in the TV Developer Mode app, then press Enter: ')
    print('Enter the TV passphrase directly into the LG CLI prompt. Do not share it.')
    subprocess.run([tools[1], '--device', device, '--getkey'], check=True)
    print('Developer Mode key retrieved. This is prisoner:9922 access, not root SSH.')
    print('Homebrew root:22 needs a separate authorized key; use --identity for that key.')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', help='TV root SSH hostname, IP or alias')
    parser.add_argument('--identity', help='Root SSH private key path')
    parser.add_argument('--known-hosts', help='Trusted SSH known_hosts file')
    parser.add_argument('--custom-home', action='store_true',
                        help='Also check tools needed to package custom Home')
    parser.add_argument('--check-only', action='store_true',
                        help='Skip prompts and never open a browser')
    parser.add_argument('--webos', help='LG webOS version, such as 2.0 or 4.5')
    args = parser.parse_args()
    version = args.webos
    if not version and not args.check_only:
        try:
            version = input('TV webOS version (2 or newer): ').strip()
        except (EOFError, KeyboardInterrupt):
            print('\nSetup cancelled.', file=sys.stderr)
            return 1
    if version:
        try:
            tv_setup(version)
        except ValueError as exc:
            parser.error(str(exc))
    print('LG webOS Debloat requirements\n')
    print('1. TV access and Developer Mode')
    print('Developer Mode is for restricted app development; debloat requires root SSH.')
    print('For an unrooted TV, follow LG Developer Mode setup when your chosen')
    print('Homebrew installation method requires it:')
    print('https://webostv.developer.lge.com/develop/getting-started/developer-mode-app')
    print('Check the Developer Mode app on the TV and follow its setup instructions.')
    print('On an already rooted TV, do not reinstall Developer Mode just for debloat.\n')
    print('2. Homebrew Channel and root access')
    print('Follow the installation instructions appropriate to your model and firmware:')
    print('https://github.com/webosbrew/webos-homebrew-channel')
    print('Install Homebrew on the TV using those instructions, then check its settings:')
    print('root status OK and SSH enabled. Configure key-authenticated root SSH and')
    print('verify the host key through a trusted source before accepting it.')
    print('This wizard does not root the TV or install TV software automatically.\n')
    if not args.check_only:
        try:
            rooted = input('Is your TV already rooted with Homebrew root status OK? [y/N]: ')
            if rooted.strip().lower() not in ('y', 'yes'):
                dev_setup = input('Does your chosen rooting method need Developer Mode key setup? [y/N]: ')
                if dev_setup.strip().lower() in ('y', 'yes'):
                    setup_developer_key()
                print('Automatic rooting is unavailable in this wizard. Opening the upstream guide.')
                open_rooting_guide()
            input('Complete the TV setup above, then press Enter to check this computer: ')
        except (EOFError, KeyboardInterrupt):
            print('\nSetup cancelled.', file=sys.stderr)
            return 1
        except (ValueError, OSError, subprocess.CalledProcessError) as exc:
            print('Developer Mode setup failed: ' + str(exc), file=sys.stderr)
            return 1
    print('\n3. Computer requirements')
    failed = sys.version_info < (3, 9)
    print(('MISSING' if failed else 'OK') + ': Python 3.9+')
    commands = ['git', 'ssh', 'node', 'npm', 'ares-setup-device', 'ares-novacom']
    if args.custom_home:
        commands += ['ares-package']
    for command in commands:
        found = shutil.which(command)
        print(('OK' if found else 'MISSING') + ': ' + command)
        failed |= found is None
    print('Install missing Python, Git and OpenSSH using your OS package manager.')
    if args.custom_home:
        print('Install Node.js/npm, then install the webOS CLI:')
        print('  npm install -g @webos-tools/cli')
    if not args.host:
        print('\nRoot SSH has not been verified. Rerun with --host TV_HOST after setup.')
        return 1
    if failed:
        print('\nInstall the missing requirements and rerun this wizard.')
        return 1
    spec = importlib.util.spec_from_file_location(
        'lg_debloat', Path(__file__).resolve().with_name('lg-debloat.py'))
    module = importlib.util.module_from_spec(spec)
    sys.modules[spec.name] = module
    spec.loader.exec_module(module)
    try:
        with module.SSH(args.host, args.identity, args.known_hosts):
            print('\nOK: trusted, key-authenticated root SSH (UID 0).')
    except (module.Failure, OSError, TimeoutError) as exc:
        print('Root SSH check failed: ' + str(exc), file=sys.stderr)
        return 1
    print('Requirements checked. Next: python3 lg-debloat.py plan --host TV_HOST')
    return 0


if __name__ == '__main__':
    sys.exit(main())
