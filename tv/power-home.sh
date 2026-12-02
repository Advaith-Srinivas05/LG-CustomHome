#!/bin/sh
# Homebrew startup hook: open Home when the remote turns the TV on, and when
# leaving an app drops back to the input that was on before. It also stops LG
# Home, turns off the browser preload and closes the web inspector, which every
# boot brings back.
# Quick Start+ resumes without a boot, so this keeps watching.
sam=luna://com.webos.applicationManager
power=luna://com.webos.service.tvpower/power
# luna-send stops when its input closes; a pipe nobody writes to stays open.
pipe=/tmp/lg-custom-home
[ -p "$pipe" ] || mkfifo -m 600 "$pipe" || exit 0
ask() { luna-send -w 5000 -n 1 "$1" "$2" <>"$pipe"; }
follow() {
	while :; do
		luna-send -i "$1" '{"subscribe":true}' <>"$pipe"
		sleep 5
	done
}
launch_home() { ask "$sam/launch" '{"id":"org.example.minimalhome"}'; }
close_inspector() {
	# LG's web engine lets anyone on the network inspect apps on port 9998, and
	# picks a random port when that flag is missing. It may not bind port 1.
	script=/etc/systemd/system/scripts/webapp-mgr.sh
	grep -q -e '--remote-debugging-port=9998 ' "$script" || return 0
	copy=$(mktemp /tmp/lg-home-webapp-mgr.XXXXXX) || return 0
	sed 's/--remote-debugging-port=9998 /--remote-debugging-port=1 /' "$script" >"$copy"
	sh -n "$copy" && chmod 755 "$copy" && mount --bind "$copy" "$script" || return 0
	front=$(ask "$sam/getForegroundAppInfo" '{}')
	systemctl restart webapp-mgr || {
		umount "$script"
		systemctl restart webapp-mgr
	}
	case $front in *'"org.example.minimalhome"'*) sleep 5 && launch_home ;; esac
}
stop_preloads() {
	for id in com.webos.app.home com.webos.app.fullhome com.webos.app.browser; do
		# LG's preload manager starts late, so try for two minutes.
		tries=24
		until ask luna://com.webos.service.preloadmanager/setPreloadPolicy '{"application":{"id":"'$id'","isEnabled":false}}' | grep -q '"returnValue": *true'; do
			tries=$((tries - 1))
			[ "$tries" -gt 0 ] || break
			sleep 5
		done
		# The browser may be in use; only LG Home is stopped.
		[ "$id" = com.webos.app.browser ] || { pid=$(pidof "$id") && kill "$pid"; }
	done
}
power_on() {
	# A console or box that wakes the TV keeps its picture.
	ask "$power/getPowerOnReason" '{}' | grep -q '"remoteKey"' || return 0
	# LG restores the last input a moment after waking; never cover anything else.
	for _ in 1 2 3 4 5 6; do
		ask "$sam/getForegroundAppInfo" '{}' |
			grep -q '"appId": *"\("\|com\.webos\.app\.\(hdmi\|livetv\|externalinput\|inputcommon\)\)' &&
			launch_home
		sleep 2
	done
}
watch() {
	# Started in the middle of a session, wait for the next power-on.
	on=yes
	[ "$(cut -d. -f1 /proc/uptime)" -ge 300 ] || on=no
	was='' input=''
	while read -r line; do
		case $line in
		*'"state": "Suspend"'* | *'"state": "Active Standby"'* | *'"state": "Power Off"'*) on=no was='' ;;
		*'"state": "Active"'*)
			[ "$on" = no ] || continue
			on=yes
			power_on &
			;;
		*'"event":"launch","reason":"boot"'*) was='' ;;
		*'"event":"foreground"'*)
			id=${line#*'"appId":"'}
			id=${id%%'"'*}
			case $id in
			org.example.minimalhome) was=home ;;
			com.webos.app.livedmost | com.webos.app.livehbbtv) ;; # parts of Live TV
			com.webos.app.hdmi* | com.webos.app.livetv | com.webos.app.externalinput.*)
				# An app's exit returns to the last input; another input was chosen.
				[ "$was" != app ] || [ "$id" != "${input:-$id}" ] || launch_home
				was=input input=$id
				;;
			com.webos.app.homeconnect)
				# The Input button opens this to choose an input.
				if [ "$was" = home ]; then was=app; else was=input; fi
				;;
			*) case $line in *_WINDOW_TYPE_CARD*) was=app ;; esac ;;
			esac
			;;
		esac
	done
}
{
	close_inspector
	stop_preloads &
	{
		follow "$power/getPowerState" &
		follow "$sam/getAppLifeEvents"
	} | watch
} </dev/null >/dev/null 2>&1 &
