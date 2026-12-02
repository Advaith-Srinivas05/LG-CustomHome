const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
let calls = [];
const filter = {
  Qt: {Key_Super_L: 1}, KeyPolicy: {NextPolicy: 0, Accepted: 1},
  applicationManager: {launch: id => calls.push(id)}
};
vm.createContext(filter);
vm.runInContext(fs.readFileSync('tv/home-keyfilter.js', 'utf8'), filter);
assert.equal(filter.handleMinimalHome(2, true, false), 0);
filter.handleMinimalHome(1, true, false); filter.handleMinimalHome(1, true, true);
assert.deepEqual(calls, []);
assert.equal(filter.handleMinimalHome(1, false, false), 1);
assert.equal(calls.pop(), 'org.example.minimalhome');
filter.applicationManager.launch = () => { throw Error('simulated failure'); };
assert.equal(filter.handleMinimalHome(1, false, false), 0);

const homeScript = fs.readFileSync('app/home.js', 'utf8');
assert.equal(JSON.parse(fs.readFileSync('app/appinfo.json', 'utf8')).version, homeScript.match(/VERSION='([^']+)'/)[1]);
const points = [
  {id: 'youtube.leanback.v4', title: 'YouTube', removable: true, systemApp: false, largeIcon: '/media/app/yt.png'},
  {id: 'com.webos.app.discovery', title: 'LG Content Store', removable: false, systemApp: true},
  {id: 'com.webos.app.music', title: 'Music', removable: false, systemApp: true},
  {id: 'org.example.minimalhome', title: 'Home', removable: true, systemApp: false},
  {id: 'spotify-beehive', title: 'Spotify - Music and Podcasts', removable: true, systemApp: false},
  {id: 'youtube.leanback.v4', title: 'YouTube', removable: true, systemApp: false},
  ...['a', 'b', 'c'].map(id => ({id, title: id, removable: true, systemApp: false})),
];
class Element {
  constructor() { this.children = []; this.attributes = {}; this.style = {}; this.className = ''; this.text = ''; }
  set textContent(value) { this.children = []; this.text = value; }
  get textContent() { return this.text + this.children.map(child => child.textContent).join(''); }
  appendChild(child) { this.children.push(child); }
  setAttribute(name, value) { this.attributes[name] = value; }
  removeAttribute(name) { delete this[name]; }
  focus() {}
}
function startHome({reply, missing = '\0', bridge = true, saved, store, hour = 12} = {}) {
  const home = {params: [], inputs: {returnValue: false}, operations: [], listeners: {}, reply, missing, commands: [], store: {...store, ...(saved && {'home.settings': saved})}, timers: []};
  const elements = {};
  const get = id => elements[id] || (elements[id] = new Element());
  const app = {
    document: {
      getElementById: get, body: new Element(), createElement: () => new Element(),
      addEventListener: (event, listener) => { home.listeners[event] = listener; },
    },
    localStorage: {getItem: key => home.store[key] || null, setItem: (key, value) => { home.store[key] = value; }},
    window: {close: () => home.operations.push('close')},
    Date: class extends Date { constructor() { super(2026, 9, 27, hour, 7); } static now() { return 0; } },
    setTimeout: (run, ms) => { home.timers.push({run, ms}); return home.timers.length; },
    clearTimeout: id => { if (id) home.timers[id - 1].run = () => {}; },
  };
  if (bridge) {
    app.PalmServiceBridge = function () {
      this.call = (uri, params) => {
        const command = JSON.parse(params).command;
        if (uri.endsWith('/exec')) {
          home.commands.push(command);
          this.onservicecallback(JSON.stringify(command.includes('/getAllInputStatus') ? home.inputs : command.startsWith('luna-send') ? home.reply : command.includes(home.missing) ? {returnValue: false} : {returnValue: true, stdoutString: 'AA\nBB\n'}));
        } else {
          const sent = JSON.parse(params);
          home.operations.push([uri, sent.id]);
          if (sent.params) home.params.push(sent.params);
          this.onservicecallback('{"returnValue":true}');
        }
      };
    };
  }
  vm.createContext(app);
  vm.runInContext(fs.readFileSync('app/scenes.js', 'utf8'), app);
  vm.runInContext(homeScript, app);
  const key = (event, keyCode) => home.listeners[event]({keyCode, preventDefault() {}});
  home.press = code => { key('keydown', code); if (code === 13) key('keyup', 13); };
  home.hold = () => { key('keydown', 13); key('keydown', 13); home.timers.filter(t => t.ms === 600).pop().run(); key('keyup', 13); };
  home.get = get;
  home.body = app.document.body;
  home.label = tile => tile.children[1].textContent;
  home.dock = () => get('dock').children.map(home.label);
  home.selected = id => get(id).children.find(e => / selected/.test(e.className)).textContent;
  home.focused = () => home.label(get('dock').children.find(e => / selected/.test(e.className)));
  home.status = () => get('status').textContent;
  home.saved = () => JSON.parse(home.store['home.settings']);
  home.rows = () => get('rows').children.filter(e => /^row( |$)/.test(e.className)).map(e => e.textContent);
  return home;
}
const listed = list => ({returnValue: true, stdoutString: JSON.stringify({launchPoints: list})});
const launchUri = 'luna://com.webos.applicationManager/launch';
const LEFT = 37, UP = 38, RIGHT = 39, DOWN = 40, OK = 13, BACK = 461;

// Installed apps only, once each, without Home itself; the store, gear and More apps go last.
let home = startHome({reply: listed(points)});
assert.deepEqual(home.dock(), ['YouTube', 'Spotify', 'a', 'b', 'c', 'LG Content Store', 'Settings', 'More apps']);
home.press(LEFT); assert.equal(home.focused(), 'YouTube');
for (let i = 0; i < 5; i++) home.press(RIGHT);
home.press(OK);
assert.deepEqual(home.operations, ['close', [launchUri, 'com.webos.app.discovery']]);

// A newly installed app waits in More apps, and a refresh keeps the selection.
home = startHome({reply: listed(points)});
home.press(RIGHT);
home.reply = listed([{id: 'new', title: 'New', removable: true, systemApp: false}, ...points]);
home.listeners.webOSRelaunch();
assert.equal(home.dock().includes('New'), false);
assert.equal(home.focused(), 'Spotify');
for (let i = 0; i < 9; i++) home.press(RIGHT);
home.press(OK);
assert.deepEqual(home.get('more').children.map(home.label), ['New']);
home.hold(); home.press(OK);  // Add to dock
assert.equal(home.dock()[6], 'New');
home.press(BACK); assert.equal(home.get('more').className, '');
// A failed refresh keeps the working tiles.
home.reply = {returnValue: false, errorText: 'denied'};
home.listeners.webOSRelaunch();
assert.equal(home.dock().length, 9);
assert.match(home.status(), /Could not load apps: denied/);

// Holding OK never launches; it moves, stores and hides apps, and the choice is saved.
home = startHome({reply: listed(points)});
home.hold(); home.press(OK);  // Move
home.press(RIGHT); home.press(OK);
assert.deepEqual(home.dock().slice(0, 2), ['Spotify', 'YouTube']);
assert.deepEqual(home.saved().dock.slice(0, 2), ['spotify-beehive', 'youtube.leanback.v4']);
home.hold(); home.press(DOWN); home.press(DOWN); home.press(OK);  // Hide
assert.deepEqual(home.saved().hidden, ['youtube.leanback.v4']);
assert.deepEqual(home.operations, []);
home = startHome({reply: listed(points), saved: JSON.stringify(home.saved())});
assert.equal(home.dock().includes('YouTube'), false);
// A key release left over from before Home opened is ignored.
home.listeners.keyup({keyCode: OK, preventDefault() {}});
assert.deepEqual(home.operations, []);

// The dock holds ten apps; the rest start in More apps and cannot overfill it.
const many = Array.from({length: 12}, (_, i) => ({id: 'app' + i, title: 'App ' + i, removable: true, systemApp: false}));
home = startHome({reply: listed(many)});
assert.equal(home.dock().length, 12);
for (let i = 0; i < 11; i++) home.press(RIGHT);
home.press(OK); home.hold(); home.press(OK);
assert.match(home.status(), /dock is full/);
assert.equal(home.saved().dock.length, 10);

// Icons are read through Homebrew once, then kept; odd paths never reach the shell.
const face = h => h.get('dock').children[0].children[0];
const plex = {id: 'plex', title: 'Plex', removable: true, systemApp: false, largeIcon: '/media/app/plex.png'};
home = startHome({reply: listed([plex])});
assert.ok(home.commands.includes("base64 '/media/app/plex.png'"));
assert.equal(face(home).children[0].src, 'data:image/png;base64,AABB');
// Known apps use the packaged picture, and fall back to LG's own if it is missing.
home = startHome({reply: listed(points)});
assert.equal(face(home).children[0].src, 'icons/youtube-512.png');
assert.equal(home.commands.some(c => c.includes('yt.png')), false);
face(home).children[0].onerror();
assert.deepEqual(face(home).children.map(i => i.src), ['data:image/png;base64,AABB']);
// ZEE5's sharper file can go away in an app update.
const zee = {...plex, id: 'com.zee5.app', title: 'ZEE5', largeIcon: '/media/app/zee.png'};
home = startHome({reply: listed([zee])});
assert.match(home.commands[1], /icon_512x512/);
home = startHome({reply: listed([zee]), missing: 'icon_512x512'});
assert.equal(home.commands[2], "base64 '/media/app/zee.png'");
assert.equal(face(home).children[0].src, 'data:image/png;base64,AABB');
for (const largeIcon of ["/media/a';reboot;'.png", '/media/../etc/x.png', '/etc/x.png', undefined]) {
  home = startHome({reply: listed([{...plex, largeIcon}])});
  assert.equal(home.commands.length, 1);
  assert.equal(face(home).textContent, 'Plex');
}
// The last app list and icons show at once, even while Homebrew cannot answer.
const kept = startHome({reply: listed([plex])}).store;
home = startHome({reply: {returnValue: false}, store: kept});
assert.equal(home.dock().length, 3);
assert.equal(home.focused(), 'Plex');
assert.equal(face(home).children[0].src, 'data:image/png;base64,AABB');
for (const damaged of ['x', 'null', '{"apps":[null],"icons":{}}', '{"apps":[]}']) {
  assert.equal(startHome({reply: listed(points), store: {'home.cache': damaged}}).dock().length, 8);
}

// Scene by time of day, pinned scene, clock format, and reset.
for (const [hour, scene] of [[4, 'night'], [5, 'dawn'], [8, 'water'], [17, 'golden'], [19, 'night'], [23, 'night']]) {
  assert.equal(startHome({reply: listed(points), hour}).body.className, 's-' + scene);
}
home = startHome({reply: listed(points), hour: 20});
assert.equal(home.get('clock').children[0].textContent, '20:07');
assert.equal(home.get('date').textContent, 'Tuesday 27 October');
for (let i = 0; i < 6; i++) home.press(RIGHT);
home.press(OK); assert.equal(home.get('settings').className, 'on');
assert.deepEqual(home.get('secs').children.map(e => e.textContent), ['Appearance', 'Apps', 'TV and cast', 'About']);
home.press(RIGHT); home.press(OK);
assert.equal(home.get('clock').children[0].textContent, '8:07');
home.press(DOWN); home.press(OK);
assert.equal(home.get('scene').className, 'no-clock');
home.press(DOWN); home.press(DOWN); home.press(DOWN); home.press(OK);
assert.equal(home.body.className, 's-golden');
home.press(BACK); home.press(DOWN); home.press(RIGHT);
assert.equal(home.rows()[0], 'YouTubeDock');
home.hold(); home.press(DOWN); home.press(OK);
assert.deepEqual(home.rows().slice(0, 2), ['SpotifyDock', 'YouTubeDock']);
home.press(OK); home.press(OK);
assert.ok(home.rows().includes('YouTubeHidden'));
assert.match(home.selected('rows'), /YouTube/);
home.press(BACK); home.press(DOWN); home.press(DOWN); home.press(RIGHT);
assert.match(home.get('rows').textContent, /Advaith Srinivas.*Chris Titus.*Seagey/);
home.press(OK); assert.deepEqual(home.saved().hidden, ['youtube.leanback.v4']);
home.press(OK);
assert.equal(home.saved().scene, 'auto');
assert.deepEqual(home.saved().hidden, []);
home.press(BACK); home.press(BACK);
assert.equal(home.get('settings').className, '');
assert.equal(home.dock()[0], 'YouTube');
home.press(BACK); assert.deepEqual(home.operations, ['close']);

// TV and cast: LG's Settings opens over Home; the dashboard opens like any app; Screen Share is only a note.
const openTvTab = h => { for (let i = 0; i < 6; i++) h.press(RIGHT); h.press(OK); h.press(DOWN); h.press(DOWN); h.press(RIGHT); };
home = startHome({reply: listed(points)});
openTvTab(home);
assert.deepEqual(home.rows().length, 3);
home.press(OK);
assert.deepEqual(home.operations, [[launchUri, 'com.palm.app.settings']]);
assert.deepEqual(home.params, [{}]);
home = startHome({reply: listed(points)});
openTvTab(home); home.press(DOWN); home.press(DOWN); home.press(OK);
assert.deepEqual(home.operations, ['close', [launchUri, 'com.webos.app.homeconnect']]);

// Top right: up from the dock, Bluetooth and Wi-Fi open LG's pages over Home.
home = startHome({reply: listed(points)});
home.press(RIGHT); home.press(UP); home.press(OK);
home.press(RIGHT); home.press(OK);
assert.deepEqual(home.params, [{target: 'Bluetooth'}, {target: 'NetworkConnectionSettings'}]);
assert.equal(home.operations.includes('close'), false);
home.press(DOWN); assert.equal(home.focused(), 'Spotify');
home.press(UP); home.press(BACK); assert.equal(home.focused(), 'Spotify');
// Inputs: HDMI from the TV's own list, plus Live TV, which stays if the list cannot be read.
const menu = h => h.get('menu').children.slice(1).map(e => e.textContent);
const openInputs = h => { h.press(UP); h.press(RIGHT); h.press(RIGHT); h.press(OK); };
home = startHome({reply: listed(points)});
openInputs(home);
assert.deepEqual(menu(home), ['Live TV']);
assert.match(home.status(), /Could not load the HDMI inputs/);
home = startHome({reply: listed(points)});
home.inputs = {returnValue: true, stdoutString: JSON.stringify({devices: [
  {appId: 'com.webos.app.externalinput.av1', label: 'AV', port: 1},
  {appId: 'com.webos.app.hdmi1', label: 'HDMI 1', port: 1}, {appId: 'com.webos.app.hdmi2', label: 'Console', port: 2}]})};
openInputs(home);
assert.deepEqual(menu(home), ['HDMI 1', 'Console (HDMI 2)', 'Live TV']);
assert.equal(home.status(), '');
home.press(DOWN); home.press(OK);
assert.deepEqual(home.operations, ['close', [launchUri, 'com.webos.app.hdmi2']]);

// Damaged saved choices fall back to defaults.
for (const saved of ['x', 'null', '{"dock":5,"hidden":"a","scene":"nope","clock24":"yes"}']) {
  home = startHome({reply: listed(points), saved});
  assert.equal(home.dock().length, 8);
  assert.equal(home.body.className, 's-water');
}

for (const reply of [{returnValue: false}, {returnValue: true, stdoutString: 'x'}, listed([])]) {
  home = startHome({reply});
  assert.match(home.status(), /Could not load apps/);
  assert.deepEqual(home.dock(), ['Settings', 'More apps']);
  home.press(RIGHT); home.press(OK); home.press(DOWN);
  assert.deepEqual(home.operations, []);
}
assert.equal(startHome({bridge: false}).status(), 'TV launch service unavailable');
console.log('Home-key routing, dock, settings, scenes and app list passed.');
