#!/bin/sh
set -eu
cd "$(dirname "$0")/.."
find tv tools requirements.sh -name '*.sh' -exec sh -c 'for script do sh -n "$script" || exit; done' sh {} +
find tv tools requirements.sh -name '*.sh' -exec shellcheck {} +
find tv tools requirements.sh -name '*.sh' -exec shfmt -d {} +
node --check app/home.js
node --check app/scenes.js
node --check tv/home-keyfilter.js
node tests/home.test.cjs
sh tests/power-home.test.sh
python3 lg-custom-home.py --help >/dev/null
python3 -m unittest discover -s tests -p 'test_*.py'
python3 tools/privacy-check.py
