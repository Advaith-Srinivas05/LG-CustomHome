(function () {
 'use strict';
 var STORE='com.webos.app.discovery', SELF='org.example.minimalhome', TV_SETTINGS='com.palm.app.settings', LIVE_TV='com.webos.app.livetv', DASHBOARD='com.webos.app.homeconnect';
 var VERSION='1.0.0', KEY='home.settings', CACHE='home.cache', DOCK_MAX=10, MORE_COLS=8, HOLD_MS=600;
 // LG keeps the app list internal, so Homebrew's service runs this one fixed query.
 var LIST="luna-send -w 8000 -n 1 luna://com.webos.applicationManager/listLaunchPoints '{}'";
 var INPUTS="luna-send -w 8000 -n 1 luna://com.webos.service.eim/getAllInputStatus '{}'";
 // Sharper pictures than the 130 px ones LG lists: couch-tv's, and ZEE5's own larger file.
 var ART={'youtube.leanback.v4':'youtube',netflix:'netflix',amazon:'prime','spotify-beehive':'spotify','tv.twitch.tv.starshot.lg':'twitch','com.apple.appletv':'appletv'};
 var SHARP={'com.zee5.app':'/media/cryptofs/apps/usr/palm/applications/com.zee5.app/icon_512x512.82f40924aa542d21b541e6a6c7dc9c68.png'};
 var DAYS=['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
 var MONTHS=['January','February','March','April','May','June','July','August','September','October','November','December'];
 var ICON={
  gear:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>',
  more:'<svg viewBox="0 0 24 24"><path stroke-width="3.4" d="M5 12h.01M12 12h.01M19 12h.01"/></svg>',
  input:'<svg viewBox="0 0 24 24"><rect x="2.5" y="4" width="19" height="13" rx="2.5"/><path d="M8 21h8M12 7.5v6M9.5 11l2.5 2.5 2.5-2.5"/></svg>',
  bluetooth:'<svg viewBox="0 0 24 24"><path d="M6.5 7.5l11 9-5.5 4.5v-18l5.5 4.5-11 9"/></svg>',
  network:'<svg viewBox="0 0 24 24"><path d="M2.5 9a14 14 0 0 1 19 0M5.7 12.5a9.5 9.5 0 0 1 12.6 0M8.9 16a4.8 4.8 0 0 1 6.2 0"/><circle cx="12" cy="19.3" r="1"/></svg>',
  cast:'<svg viewBox="0 0 24 24"><path d="M3 8V6.5A1.5 1.5 0 0 1 4.5 5h15A1.5 1.5 0 0 1 21 6.5v11a1.5 1.5 0 0 1-1.5 1.5H14M3 12a7 7 0 0 1 7 7M3 15.5A3.5 3.5 0 0 1 6.5 19M3 19h.01"/></svg>',
  look:'<svg viewBox="0 0 24 24"><rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M4 18l5.5-5 3.5 3 3-2.5 4.5 4"/></svg>',
  apps:'<svg viewBox="0 0 24 24"><rect x="4" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5"/><rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5"/><rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5"/></svg>',
  about:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="9"/><path d="M12 11v5.5M12 7.6v.01"/></svg>',
  tick:'<svg viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>'
 };
 var cache=readCache(), apps=cache.apps, bridges=[], busy=false, shown='';
 var view='dock', items={dock:[],top:[],more:[],menu:[],secs:[],rows:[]}, at={dock:0,top:0,more:0,menu:0,secs:0,rows:0};
 var back='dock', moving=null, section=0, confirmReset=false, scene='', clockText='', sayTimer, S=read();
 function $(id){return document.getElementById(id);}
 function el(tag,cls,text){var e=document.createElement(tag);e.className=cls||'';if(text!==undefined)e.textContent=text;return e;}

 // Saved choices.
 function defaults(){return {scene:'auto',clock24:true,showClock:true,dock:null,hidden:[]};}
 function ids(v){return Array.isArray(v)?v.filter(function(x){return typeof x==='string';}):null;}
 function sceneById(id){return homeScenes.filter(function(s){return s.id===id;})[0];}
 function read(){var s=defaults(),k={};
  try{k=JSON.parse(localStorage.getItem(KEY))||{};}catch(e){}
  if(sceneById(k.scene))s.scene=k.scene;
  if(typeof k.clock24==='boolean')s.clock24=k.clock24;
  if(typeof k.showClock==='boolean')s.showClock=k.showClock;
  s.dock=ids(k.dock);s.hidden=ids(k.hidden)||[];return s;}
 function save(){try{localStorage.setItem(KEY,JSON.stringify(S));}catch(e){say('Could not save that choice');}}

 // Homebrew's service can take seconds to start, so Home opens with the last list and icons, then refreshes.
 function readCache(){try{var c=JSON.parse(localStorage.getItem(CACHE));
   if(Array.isArray(c.apps)&&c.apps.every(function(a){return a&&typeof a.id==='string';})&&c.icons&&typeof c.icons==='object')return c;}catch(e){}
  return {apps:[],icons:{}};}
 function keepCache(){try{localStorage.setItem(CACHE,JSON.stringify(cache));}catch(e){}}

 // TV services.
 function call(uri,payload,done){var b=new PalmServiceBridge();bridges.push(b);b.onservicecallback=function(raw){var r;try{r=JSON.parse(raw);}catch(e){r={returnValue:false};}var n=bridges.indexOf(b);if(n!==-1)bridges.splice(n,1);done(r);};b.call(uri,JSON.stringify(payload));}
 function exec(command,done){call('luna://org.webosbrew.hbchannel.service/exec',{command:command},done);}
 function say(text,ms){var s=$('status');s.textContent='';clearTimeout(sayTimer);if(!text)return;s.appendChild(el('span','',text));
  if(ms!==0)sayTimer=setTimeout(function(){s.textContent='';},4000);}
 // LG's Settings is an overlay, so Home stays open under it; page says where it opens.
 function open(id,page){
  if(busy)return;
  if(typeof PalmServiceBridge==='undefined'){say('TV launch service unavailable',0);return;}
  busy=true;say('Opening...',0);
  // Request a normal close before webOS can reclaim and automatically reload Home.
  // Send the launch request in the same turn, while the Home page can still use Luna.
  if(!page)window.close();
  call('luna://com.webos.applicationManager/launch',page?{id:id,params:page}:{id:id},function(r){busy=false;if(r.returnValue)say('');else say('Could not open: '+(r.errorText||'please try again'));});
  setTimeout(function(){busy=false;},3000);
 }

 // Where each app lives: dock, More apps or hidden.
 function installed(points){var seen={}, list=[], store=[];for(var i=0;i<points.length;i++){var p=points[i];
  if(!p.id||p.id===SELF||seen[p.id])continue;
  if(p.id===STORE)store.push(p);else if(p.removable===true&&p.systemApp!==true)list.push(p);else continue;
  seen[p.id]=true;}return list.concat(store);}
 function name(app){return String(app.title||app.id).split(/: | - /)[0];}
 function byId(id){return apps.filter(function(a){return a.id===id;})[0];}
 function dockApps(){return (S.dock||[]).map(byId).filter(Boolean);}
 function place(id){return (S.dock||[]).indexOf(id)!==-1?'dock':S.hidden.indexOf(id)!==-1?'hidden':'more';}
 function inPlace(p){return apps.filter(function(a){return place(a.id)===p;});}
 function without(list,id){return list.filter(function(x){return x!==id;});}
 function setPlace(id,p){
  if(p==='dock'&&dockApps().length>=DOCK_MAX){say('The dock is full. Move an app out first.');return false;}
  S.dock=without(S.dock||[],id);S.hidden=without(S.hidden,id);
  if(p==='dock')S.dock.push(id);else if(p==='hidden')S.hidden.push(id);
  save();return true;}
 function firstDock(){if(!S.dock&&apps.length){S.dock=apps.slice(0,DOCK_MAX).map(function(a){return a.id;});save();}}
 // Swap with the next app actually on the TV, so a removed app keeps its place in case it returns.
 function shift(delta){var list=dockApps().map(function(a){return a.id;}),i=list.indexOf(moving),other=list[i+delta];
  if(i===-1||!other)return;
  var a=S.dock.indexOf(moving),b=S.dock.indexOf(other);S.dock[a]=other;S.dock[b]=moving;
  if(view==='rows')showRows(moving);else showDock(moving);}
 function drop(){moving=null;save();say('');if(view==='rows')showRows();else showDock();}

 // Focus.
 function paint(){Object.keys(items).forEach(function(v){items[v].forEach(function(it,i){
   it.el.className=it.base+(v===view&&i===at[v]?' selected':'')+(it.id&&it.id===moving?' moving':'')+(v==='secs'&&i===section?' on':'');});});
  var it=items[view][at[view]];if(it)it.el.focus();}
 function focus(v,i){view=v;at[v]=Math.max(0,Math.min(items[v].length-1,i));paint();}
 function settingsView(v){return v==='secs'||v==='rows';}
 function homeView(v){return v==='dock'||v==='top';}
 function add(v,parent,e,base,it){var n=items[v].length;it.el=e;it.base=base;e.setAttribute('tabindex','-1');
  e.onmouseover=function(){if(!moving&&(view===v||(settingsView(view)&&settingsView(v))||(homeView(view)&&homeView(v))))focus(v,n);};
  e.onmousedown=press;items[v].push(it);parent.appendChild(e);}
 function clear(v,parent){items[v]=[];parent.textContent='';}

 // App tiles.
 function icon(face,app){var img=el('img');img.alt='';
  if(!ART[app.id]){tvIcon(face,app,img,SHARP[app.id]);return;}
  img.onerror=function(){face.textContent='';tvIcon(face,app,el('img'));};
  face.style.backgroundColor='#111';img.src='icons/'+ART[app.id]+'-512.png';face.appendChild(img);}
 function tvIcon(face,app,img,sharp){var path=sharp||app.largeIcon||app.icon||'',kept=cache.icons[app.id];img.alt='';
  function word(){if(sharp)tvIcon(face,app,el('img'));else face.textContent=name(app);}
  img.onerror=word;
  face.style.backgroundColor=sharp?'#111':app.bgColor||'';
  if(kept&&kept.path===path){img.src=kept.data;face.appendChild(img);return;}
  // LG denies pages direct access to other apps' icons, so Homebrew reads them.
  // Only plain absolute icon paths from LG's own list reach the shell.
  if(!/^\/(media|usr|mnt)\/[\w.\/+ -]+$/.test(path)||path.indexOf('..')!==-1||typeof PalmServiceBridge==='undefined'){word();return;}
  exec("base64 '"+path+"'",function(r){if(r.returnValue!==true||!r.stdoutString){word();return;}
   face.textContent='';img.src='data:image/png;base64,'+r.stdoutString.replace(/\s/g,'');face.appendChild(img);
   cache.icons[app.id]={path:path,data:img.src};keepCache();});}
 function tile(v,parent,label,it,fill){var b=el('button'),face=el('span','face');fill(face);b.setAttribute('aria-label',label);
  b.appendChild(face);b.appendChild(el('span','label',label));add(v,parent,b,it.tool?'app tool':'app',it);}
 function appTile(v,parent,app){tile(v,parent,name(app),{id:app.id,ok:function(){open(app.id);},hold:function(){appMenu(v,app);}},function(f){icon(f,app);});}
 function svg(markup){return function(face){face.innerHTML=markup;};}
 function showDock(keep){var parent=$('dock'),old=items.dock[at.dock];if(!keep&&old)keep=old.id;clear('dock',parent);
  dockApps().forEach(function(a){appTile('dock',parent,a);});
  tile('dock',parent,'Settings',{id:'#gear',tool:true,ok:showSettings},svg(ICON.gear));
  tile('dock',parent,'More apps',{id:'#more',tool:true,ok:showMore},svg(ICON.more));
  for(var i=0;i<items.dock.length;i++)if(items.dock[i].id===keep)at.dock=i;
  at.dock=Math.min(at.dock,items.dock.length-1);paint();}
 function fillMore(){var parent=$('more'),list=inPlace('more');clear('more',parent);
  list.forEach(function(a){appTile('more',parent,a);});
  if(!list.length)parent.appendChild(el('p','','Every app is on the dock or hidden. Hold OK on a dock app to move it here.'));}
 function showMore(){fillMore();$('more').className='on';focus('more',0);}
 function closeMore(){$('more').className='';focus('dock',at.dock);}

 // Small menus.
 function showMenu(title,list){var parent=$('menu');back=view;clear('menu',parent);parent.appendChild(el('b','',title));
  list.forEach(function(m){add('menu',parent,el('button','',m[0]),'',{ok:function(){closeMenu();m[1]();}});});
  parent.className=back==='top'?'on top':'on';focus('menu',0);}
 function closeMenu(){$('menu').className='';focus(back,at[back]);}
 function showTop(){var parent=$('top');
  tile('top',parent,'Bluetooth',{tool:true,ok:function(){open(TV_SETTINGS,{target:'Bluetooth'});}},svg(ICON.bluetooth));
  tile('top',parent,'Wi-Fi',{tool:true,ok:function(){open(TV_SETTINGS,{target:'NetworkConnectionSettings'});}},svg(ICON.network));
  tile('top',parent,'Inputs',{tool:true,ok:inputMenu},svg(ICON.input));}
 function inputMenu(){
  if(typeof PalmServiceBridge==='undefined'){say('TV launch service unavailable',0);return;}
  say('Loading inputs...',0);
  exec(INPUTS,function(r){var list=null;try{list=JSON.parse(r.stdoutString).devices;}catch(e){}
   if(view!=='top'){say('');return;}
   say(Array.isArray(list)?'':'Could not load the HDMI inputs');
   showMenu('Inputs',(Array.isArray(list)?list:[]).filter(function(d){return d&&/^com\.webos\.app\.hdmi\d$/.test(d.appId);}).map(function(d){
    var port='HDMI '+d.port;return [d.label&&d.label!==port?d.label+' ('+port+')':port,function(){open(d.appId);}];})
    .concat([['Live TV',function(){open(LIVE_TV);}]]));});}
 function relocate(id,p){if(!setPlace(id,p))return;showDock();if(view==='more'){fillMore();focus('more',at.more);}}
 function appMenu(v,app){var list=[];
  if(v==='dock'){
   list.push(['Move',function(){moving=app.id;say('Left and right to move, OK to drop',0);paint();}]);
   list.push(['Send to More apps',function(){relocate(app.id,'more');}]);
  }else list.push(['Add to dock',function(){relocate(app.id,'dock');}]);
  list.push(['Hide',function(){relocate(app.id,'hidden');say('Hidden. Bring it back in Home settings, Apps.');}]);
  showMenu(name(app),list);}

 // Home settings.
 var SECTIONS=[
  {name:'Appearance',icon:'look',rows:function(){
   return [{head:'Clock'},
    {id:'24',label:'Format',value:S.clock24?'24 hour':'12 hour',ok:function(){S.clock24=!S.clock24;changed();}},
    {id:'show',label:'Show the clock',value:S.showClock?'On':'Off',ok:function(){S.showClock=!S.showClock;changed();}},
    {head:'Scene'},
    {id:'auto',label:'Follow the time of day',small:'Rainforest dawn, Waterline, Golden hour, then Night',tick:S.scene==='auto',ok:function(){pick('auto');}}]
    .concat(homeScenes.map(function(s){return {id:s.id,label:s.name,thumb:s.thumb,tick:S.scene===s.id,ok:function(){pick(s.id);}};}));}},
  {name:'Apps',icon:'apps',help:'OK to change, hold OK to move a dock app, Back to go back',rows:function(){
   var words={dock:'Dock',more:'More apps',hidden:'Hidden'};
   return dockApps().concat(inPlace('more'),inPlace('hidden')).map(function(a){var p=place(a.id);
    return {id:a.id,label:name(a),value:words[p],
     ok:function(){if(p==='dock')setPlace(a.id,'more');else if(p==='more')setPlace(a.id,'hidden');else if(!setPlace(a.id,'dock'))setPlace(a.id,'more');showRows(a.id);},
     hold:p==='dock'?function(){moving=a.id;say('Up and down to move, OK to drop',0);paint();}:null};});}},
  {name:'TV and cast',icon:'cast',help:'OK to open, Back to go back',rows:function(){return [
   {id:TV_SETTINGS,label:'TV settings',small:"LG's own picture, sound and other settings",ok:function(){open(TV_SETTINGS,{});}},
   {id:DASHBOARD,label:'Home Dashboard',small:'Connected phones, inputs and devices',ok:function(){open(DASHBOARD);}},
   {info:true,label:'Screen Share',small:'Start it on your phone or PC: pick this TV in its screen sharing menu'}];}},
  {name:'About',icon:'about',rows:function(){return [
   {info:true,label:'Home '+VERSION,small:'By Advaith Srinivas'},
   {head:'Credits'},
   {info:true,label:'Chris Titus',small:'LG webOS Debloat, the project this Home is built on (MIT)'},
   {info:true,label:'Seagey',small:'couch-tv, the look, scenes and layout (MIT)'},
   {info:true,label:'Inter and Antonio',small:'Fonts under the SIL Open Font Licence 1.1'},
   {id:'reset',label:confirmReset?'Press OK again to reset':'Reset to defaults',small:'Scene, clock, and where each app lives',ok:function(){
     if(!confirmReset){confirmReset=true;showRows('reset');return;}
     confirmReset=false;S=defaults();firstDock();changed();say('Reset');}}];}}
 ];
 function pick(id){S.scene=id;changed();}
 function changed(){save();tick();showRows();}
 function showSettings(){var parent=$('secs');clear('secs',parent);
  SECTIONS.forEach(function(s,i){var b=el('button'),ic=el('i');ic.innerHTML=ICON[s.icon];b.appendChild(ic);b.appendChild(el('span','',s.name));
   add('secs',parent,b,'sec',{ok:function(){pickSection(i);focus('rows',0);}});});
  $('settings').className='on';view='secs';at.secs=0;pickSection(0);}
 function pickSection(i){section=i;at.secs=i;at.rows=0;items.rows=[];confirmReset=false;showRows();}
 function showRows(keep){var parent=$('rows'),sec=SECTIONS[section],old=items.rows[at.rows];if(!keep&&old)keep=old.id;
  $('heading').textContent=sec.name;$('help').textContent=sec.help||'OK to change, Back to go back';clear('rows',parent);
  sec.rows().forEach(function(r){
   if(r.head){parent.appendChild(el('div','head',r.head));return;}
   var b=el(r.info?'div':'button',r.info?'row info':''),text=el('span','text');
   if(r.thumb){var img=el('img');img.alt='';img.src=r.thumb;b.appendChild(img);}
   text.appendChild(el('b','',r.label));if(r.small)text.appendChild(el('small','',r.small));b.appendChild(text);
   if(r.value)b.appendChild(el('span','value',r.value));
   if(r.tick){var t=el('span','tick');t.innerHTML=ICON.tick;b.appendChild(t);}
   if(r.info){parent.appendChild(b);return;}
   if(r.id===keep)at.rows=items.rows.length;
   add('rows',parent,b,'row',r);});
  at.rows=Math.max(0,Math.min(at.rows,items.rows.length-1));paint();}
 function closeSettings(){$('settings').className='';view='dock';showDock();}

 // Remote.
 var down=false, held=false, timer;
 function press(){if(down)return;down=true;held=false;timer=setTimeout(function(){var it=items[view][at[view]];
   if(!moving&&it&&it.hold){held=true;it.hold();}},HOLD_MS);}
 function release(){if(!down)return;down=false;clearTimeout(timer);if(held)return;
  if(moving){drop();return;}
  var it=items[view][at[view]];if(it&&it.ok)it.ok();}
 function move(code){var i=at[view],n=items[view].length,side=code===37?-1:code===39?1:0,vert=code===38?-1:code===40?1:0,next=i+vert;
  if(moving){shift(view==='rows'?vert:side);return;}
  if(view==='dock'&&vert===-1){focus('top',at.top);return;}
  if(view==='top'&&vert===1){focus('dock',at.dock);return;}
  if(homeView(view))next=i+side;
  else if(view==='more'){
   if((side===-1&&i%MORE_COLS===0)||(side===1&&i%MORE_COLS===MORE_COLS-1))return;
   next=i+side+vert*MORE_COLS;
   // Down from a full row onto a short last row lands on its last tile.
   if(vert===1&&next>=n&&Math.floor(i/MORE_COLS)<Math.floor((n-1)/MORE_COLS))next=n-1;
  }else if(view==='secs'&&side){if(side===1&&items.rows.length)focus('rows',at.rows);return;}
  else if(view==='rows'&&side){if(side===-1){confirmReset=false;showRows();focus('secs',section);}return;}
  if(next===i||next<0||next>=n)return;
  if(view==='secs'){pickSection(next);return;}
  if(view==='rows'&&confirmReset){confirmReset=false;showRows();}
  focus(view,next);}
 function goBack(){
  if(moving)drop();else if(view==='menu')closeMenu();else if(view==='rows')move(37);
  else if(view==='secs')closeSettings();else if(view==='more')closeMore();else if(view==='top')focus('dock',at.dock);else window.close();}
 document.addEventListener('keydown',function(e){var k=e.keyCode;if(k>=37&&k<=40){move(k);e.preventDefault();}else if(k===13){press();e.preventDefault();}else if(k===461||k===27){goBack();e.preventDefault();}});
 document.addEventListener('keyup',function(e){if(e.keyCode===13){release();e.preventDefault();}});
 document.addEventListener('mouseup',release);

 // Scene and clock.
 function setClock(text){['clock','under'].forEach(function(id){var c=$(id);c.textContent='';['fill','sheen','rim'].forEach(function(k){c.appendChild(el('span',k,text));});});}
 function tick(){var d=new Date(),h=d.getHours(),m=d.getMinutes(),id=S.scene==='auto'?homeSceneForHour(h):S.scene;
  var text=(S.clock24?(h<10?'0':'')+h:h%12||12)+':'+(m<10?'0':'')+m;
  if(text!==clockText){clockText=text;setClock(text);}
  $('date').textContent=DAYS[d.getDay()]+' '+d.getDate()+' '+MONTHS[d.getMonth()];
  $('scene').className=S.showClock?'':'no-clock';document.body.className='s-'+id;
  if(id===scene)return;
  scene=id;$('photo').src='backgrounds/scene-'+id+'.jpg';
  var front=$('front'),fg=sceneById(id).fg;front.style.display=fg?'':'none';
  if(fg)front.src='backgrounds/scene-'+id+'-fg.webp';else front.removeAttribute('src');}
 function nextTick(){setTimeout(function(){tick();nextTick();},60000-Date.now()%60000);}

 // Start.
 function load(){
  if(typeof PalmServiceBridge==='undefined'){say('TV launch service unavailable',0);return;}
  exec(LIST,function(r){var points;
   try{points=JSON.parse(r.stdoutString).launchPoints;}catch(e){}
   if(r.returnValue!==true||!points||!points.length){say('Could not load apps: '+(r.errorText||'no reply')+'. Press Home to try again.',0);return;}
   if(moving)return;
   var list=installed(points),key=JSON.stringify(list.map(function(a){return [a.id,a.title,a.largeIcon];}));if(key===shown)return;shown=key;
   var first=!apps.length;apps=cache.apps=list;keepCache();
   firstDock();
   showDock(first&&view==='dock'&&dockApps()[0]?dockApps()[0].id:null);
   if(view==='more'){fillMore();focus('more',at.more);}
   if(settingsView(view))showRows();});
 }
 function wake(){busy=false;down=false;clearTimeout(timer);say('');tick();load();}
 document.addEventListener('webOSRelaunch',function(){if(window.PalmSystem&&PalmSystem.activate)PalmSystem.activate();
  if(moving)drop();
  $('menu').className='';$('more').className='';$('settings').className='';view='dock';showDock();wake();});
 document.addEventListener('visibilitychange',function(){if(!document.hidden)wake();});
 tick();nextTick();showTop();showDock();load();
}());
