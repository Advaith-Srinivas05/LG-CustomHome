# LG Custom Home

A replacement Home screen for rooted LG webOS TVs: five scenes with a glass clock, an app dock, and your own app layout. It also hides LG's promotions and switches LG's own Home off. Every change is recorded so it can be undone.

![Home with the Night scene, the clock and the app dock](docs/screenshots/home.jpg)

## What you get

- **Home button:** opens this Home, whether pressed or held.
- **Power on:** Home opens when you turn the TV on with the remote.
- **Return to Home:** leaving an app comes back to Home instead of the last input.
- **Dock and More apps:** up to ten apps on the dock, the rest under More apps. Hold OK on an app to move, store or hide it.
- **Top-right buttons:** Bluetooth, Wi-Fi and Inputs. Press up from the dock.
- **Scenes:** follow the time of day, or pick one. 12 or 24 hour clock, or no clock.
- **LG Home off:** LG's Home stays installed but no longer starts or preloads.
- **Web inspector closed:** LG's web engine lets anyone on your network inspect apps on port 9998. Each boot closes it.
- **Cleanup:** hides advertising, Brand Shop and demo tiles, and turns off promotion settings.

No firmware is flashed and no LG app is deleted.

| | |
| --- | --- |
| ![Golden hour scene](docs/screenshots/scene-golden.jpg) | ![Waterline scene](docs/screenshots/scene-water.jpg) |
| ![Fog scene](docs/screenshots/scene-fog.jpg) | ![Rainforest dawn scene](docs/screenshots/scene-dawn.jpg) |
| ![More apps](docs/screenshots/more.jpg) | ![Appearance settings](docs/screenshots/appearance.jpg) |
| ![Apps settings](docs/screenshots/apps.jpg) | ![TV and cast settings](docs/screenshots/cast.jpg) |

## Before you start

Developed and used on one TV: webOS 5.6, 1 GB of RAM. Other webOS versions have different private settings; the installer skips what it does not recognise and refuses an unfamiliar Home-button setup. A full install from scratch on a second TV has not been tested. Keep SSH working so you can always undo.

You need:

- A rooted TV with [Homebrew Channel](https://github.com/webosbrew/webos-homebrew-channel). Check your model at [Can I Root My TV?](https://cani.rootmy.tv/) and follow the [rooting guide](https://www.webosbrew.org/rooting/). LG's Developer Mode alone is not enough.
- SSH turned on in Homebrew Channel's settings.
- A computer on the same network with Python 3.9+, Git, OpenSSH and LG's [webOS CLI](https://webostv.developer.lge.com/develop/tools/cli-installation). The setup script below installs them.

## 1. Set up

```sh
git clone https://github.com/Advaith-Srinivas05/LG-CustomHome.git
cd LG-CustomHome
```

Replace `tv` everywhere with your TV's IP address or SSH alias.

**Windows** (Administrator PowerShell):

```powershell
powershell -ExecutionPolicy Bypass -File .\requirements.ps1 --host tv --custom-home
```

**Linux** (Debian/Ubuntu, Fedora, Arch or openSUSE):

```sh
sh requirements.sh --host tv --custom-home
```

Both install the tools, check root SSH and print the next command. If SSH fails, choose `setup`: it creates a key, shows you the TV's fingerprint and adds the key without removing existing ones (Homebrew's default password is `alpine`). On a computer that already has the tools, run `python3 requirements.py --host tv --custom-home`.

On Windows use `py -3` instead of `python3` below. If the setup printed a key path, add `--identity KEY_PATH` to every command.

## 2. Download the scenes, fonts and icons

```sh
python3 tools/download-backgrounds.py
```

They come from a fixed couch-tv version and are checked against known hashes. The TV itself downloads nothing.

## 3. Preview

```sh
python3 lg-custom-home.py plan --host tv --profile minimal --custom-home
```

Nothing is changed. Read the list: it names every app it will hide and every setting it will change. Use `--keep APP_ID` to leave an app alone.

## 4. Install

Use the same options as the preview:

```sh
python3 lg-custom-home.py apply --host tv --profile minimal --custom-home
```

Then reboot the TV. Keep `private/universal-state.json`: it holds the original values and is the only way to undo. It is tied to your TV's SSH host key and is never overwritten.

## 5. Check or undo

```sh
python3 lg-custom-home.py status --host tv
python3 lg-custom-home.py restore --host tv --dry-run
python3 lg-custom-home.py restore --host tv
```

Reboot after a restore. If something else changed a value in the meantime, restore leaves it alone and tells you. LG may rewrite its own preload file after an update, which shows as `DRIFT` in status.

Once installed, `--custom-home` refuses to install again; restore first, then apply the new version with a new `--state` file.

## Options

| Option | Purpose |
| --- | --- |
| `--custom-home` | Install this Home and switch LG Home off. Without it only the cleanup runs. |
| `--profile minimal` | Also hide LG's music, photo, guide, help and assistant tiles. |
| `--keep APP_ID` | Leave an app visible and its preload unchanged. Repeat as needed. |
| `--dry-run` | Preview apply or restore. |
| `--state PATH` | Use a separate record for another TV or run. |
| `--identity PATH`, `--known-hosts PATH` | SSH key and trusted-host file. |
| `--region NAME` | Choose the app list when the TV has several. |
| `--disable-auto-power-sync` | Stop HDMI devices and the TV powering each other on. SIMPLINK is unchanged. |
| `--block-updates` | Turn on Homebrew's update blocking. This also stops LG's security fixes. |

## If something goes wrong

Over SSH, remove the startup hook and reboot, then run `restore`:

```sh
ssh root@tv 'rm /var/lib/webosbrew/init.d/41-lg-custom-home; reboot'
```

The hidden-apps list is locked with `chattr +i`, because LG's server otherwise replaces it. `restore` unlocks it.

## Development

| Path | Contents |
| --- | --- |
| `app/` | The Home app (ES5, for Chromium 68 and 1 GB of RAM) |
| `tv/` | The Home-button filter and the startup hook |
| `lg-custom-home.py` | The installer |
| `tools/`, `tests/` | Asset download, icon, privacy scan and checks |

```sh
sh tools/check.sh
```

It needs Python, Node.js, ShellCheck and shfmt, and is meant for Linux or macOS; on Windows a few installer tests fail because they call Unix tools. `private/` is ignored by Git: keep keys, records and backups there.

## Licence and credits

[MIT](LICENSE). The look, scenes and layout are adapted from [couch-tv](https://github.com/Seagey/couch-tv) by Seagey (MIT); the scenes were made for it with an AI image model. Inter and Antonio are under the SIL Open Font License 1.1, whose text ships in the app. LG, webOS and app names and icons belong to their owners; this project is not affiliated with them.
