#!/bin/sh
# Runs the hook's real watch() on recorded TV events.
eval "$(sed -n '/^watch() {/,/^}/p' tv/power-home.sh)"
launch_home() { echo HOME; }; power_on() { echo POWER; }
f() { echo "{\"event\":\"foreground\",\"appId\":\"$1\",\"windowType\":\"_WEBOS_WINDOW_TYPE_${2:-CARD}\"}"; }
t() { got=$(printf '%s\n' "$3" | watch | tr '\n' ' '); [ "$got" = "$2" ] && echo "ok $1" || { echo "FAIL $1: $got"; exit 1; }; }
H=$(f org.example.minimalhome); Y=$(f youtube); L=$(f com.webos.app.livetv); D=$(f com.webos.app.hdmi1); D2=$(f com.webos.app.hdmi2); C=$(f com.webos.app.homeconnect); O=$(f com.palm.app.settings OVERLAY)
S='{ "returnValue": true, "state": "Suspend" }'; A='{ "returnValue": true, "state": "Active" }'
n='
'
t exit "HOME " "$L$n$H$n$Y$n$L$n$L"
t exit-settings-over "HOME " "$L$n$Y$n$O$n$L"
t chose-other-input "" "$L$n$Y$n$D2"
t home-then-input "" "$L$n$Y$n$H$n$L"
t settings-over-input "" "$L$n$O$n$L"
t dashboard-from-app "" "$L$n$Y$n$C$n$L"
t dashboard-from-home "HOME " "$L$n$H$n$C$n$L"
t off-in-app "POWER " "$L$n$Y$n$S$n$A$n$L"
t dash-other "" "$L$n$H$n$C$n$D"
