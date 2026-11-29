#!/usr/bin/env python3
"""Guided, read-only setup checklist for LG webOS Debloat."""

import argparse
import importlib.util
from pathlib import Path
import shutil
import sys


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--host', help='TV root SSH hostname, IP or alias')
    parser.add_argument('--identity', help='Root SSH private key path')
    parser.add_argument('--known-hosts', help='Trusted SSH known_hosts file')
    parser.add_argument('--custom-home', action='store_true',
                        help='Also check tools needed to package custom Home')
    parser.add_argument('--check-only', action='store_true',
                        help='Skip interactive setup prompts')
    args = parser.parse_args()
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
            input('Complete the TV setup above, then press Enter to check this computer: ')
        except (EOFError, KeyboardInterrupt):
            print('\nSetup cancelled.', file=sys.stderr)
            return 1
    print('\n3. Computer requirements')
    failed = sys.version_info < (3, 9)
    print(('MISSING' if failed else 'OK') + ': Python 3.9+')
    commands = ['git', 'ssh']
    if args.custom_home:
        commands += ['node', 'npm', 'ares-package']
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
