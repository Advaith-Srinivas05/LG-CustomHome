// Home only. Other keys continue through LG's original filter chain.
function handleMinimalHome(key, pressed, autoRepeat) {
    try {
        if (key !== Qt.Key_Super_L) return KeyPolicy.NextPolicy;
        if (!pressed)
            applicationManager.launch('org.example.minimalhome',
                JSON.stringify({activateType: 'home', launchType: 'homeKey'}));
        return KeyPolicy.Accepted;
    } catch (e) {
        return KeyPolicy.NextPolicy;
    }
}
