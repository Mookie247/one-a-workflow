/* ONE.A Workflow app — real mode: Supabase Auth + RLS tables.
   Demo mode (config placeholders): localStorage only, visibly labelled. */
"use strict";
const CFG = window.APP_CONFIG || {};
const DEMO = !CFG.SUPABASE_URL || CFG.SUPABASE_URL.includes("YOUR-PROJECT-REF")
          || !CFG.SUPABASE_ANON_KEY || CFG.SUPABASE_ANON_KEY.includes("YOUR_");
const ROLES = {owner:"Owner",hr:"HR",account:"Account",content:"Content",graphic:"Graphic"};
/* TEMPORARY (user request 2026-12-17): demo sign-in removed for now —
   opening the site goes straight into the workspace as Admin (Owner).
   Flip to false to restore the demo login screen; all login code and
   demo accounts below stay intact. Real Supabase mode always requires
   sign-in regardless of this flag. */
const DEMO_SIGN_IN_DISABLED = true;
/* DEMO mode only: clearly-labelled demo accounts, role from email.
   Never used in real mode — real sign-in goes through Supabase Auth.
   NOTE: demo-mode frontend auth is NOT real security (anyone can read
   this file); real per-person accounts come with Supabase Auth + RLS.
   The Admin account therefore stores only a SHA-256 hash of its
   password — the plaintext is never in code, files, or the UI. */
const DEMO_ACCOUNTS = [
  {email:"owner@onea.demo",   password:"owner123",   role:"owner",   profileId:"demo-owner"},
  {email:"hr@onea.demo",      password:"hr123",      role:"hr",      profileId:"demo-hr"},
  {email:"account@onea.demo", password:"account123", role:"account", profileId:"demo-account"},
  {email:"content@onea.demo", password:"content123", role:"content", profileId:"demo-content"},
  {email:"graphic@onea.demo", password:"graphic123", role:"graphic", profileId:"demo-graphic"}];
const DEMO_ADMIN = {email:"admin@oneagencymm.com", role:"owner",
  profileId:"demo-admin", display_name:"Admin",
  passwordHash:"0f2d8fc69747173d1dbce0011fd9972dc242f20df3ea777eee37701105063262"};
async function sha256Hex(text){
  const buf=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(text||"")));
  return [...new Uint8Array(buf)].map(b=>b.toString(16).padStart(2,"0")).join("");
}
async function findDemoAccount(email,password){
  const e=String(email||"").trim().toLowerCase();
  if(e===DEMO_ADMIN.email)
    return (await sha256Hex(password))===DEMO_ADMIN.passwordHash ? DEMO_ADMIN : null;
  return DEMO_ACCOUNTS.find(a=>a.email===e&&a.password===String(password||""))||null;
}
function renderDemoAccounts(){
  const list=$("demoAccountList");if(!list)return;
  list.innerHTML=
    `<button type="button" class="demo-account" data-email="${DEMO_ADMIN.email}" data-admin="1">
       <span class="demo-account-role">Admin</span>
       <span class="demo-account-cred">${DEMO_ADMIN.email} · ${t("demo_type_password")}</span>
     </button>`+
    DEMO_ACCOUNTS.map(a=>
      `<button type="button" class="demo-account" data-email="${a.email}">
        <span class="demo-account-role">${ROLES[a.role]}</span>
        <span class="demo-account-cred">${a.email} · ${a.password}</span>
      </button>`).join("");
  list.querySelectorAll("button").forEach(b=>b.onclick=()=>{
    $("loginError").textContent="";
    list.querySelectorAll("button").forEach(x=>x.classList.toggle("selected",x===b));
    if(b.dataset.admin){ // email only — password is typed by the user, never autofilled/shown
      $("loginEmail").value=DEMO_ADMIN.email;$("loginPassword").value="";
      $("loginPassword").focus();return;}
    const a=DEMO_ACCOUNTS.find(x=>x.email===b.dataset.email);if(!a)return;
    $("loginEmail").value=a.email;$("loginPassword").value=a.password;
    $("loginBtn").focus();});
}
const STATUSES = ["brief","content","graphic","review","revise","approve","posted","done"];
const statusLabel = v => t("status_"+v);
const priLabel = v => t("pri_"+(v||"normal"));
const VIEW_TITLES = {dashboard:"nav_dashboard",tasks:"nav_tasks",clients:"nav_clients",
  attendance:"nav_attendance",activity:"nav_activity",chat:"nav_chat",room:"nav_room",
  games:"nav_games",team:"nav_team"};
let currentView = "dashboard";
const MORE_VIEWS = ["clients","activity","team","games","room"]; /* views inside the mobile More sheet */
function showView(view){
  currentView=view;
  document.querySelectorAll("#mainNav [data-view], #moreSheet [data-view]").forEach(x=>
    x.classList.toggle("active",x.dataset.view===view));
  const moreBtn=$("navMoreBtn");
  if(moreBtn)moreBtn.classList.toggle("active",MORE_VIEWS.includes(view));
  document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));
  const viewEl=$("view-"+view);viewEl.classList.remove("hidden");
  viewEl.classList.remove("anim-in");void viewEl.offsetWidth;viewEl.classList.add("anim-in");
  if(view==="dashboard")animateCounters();
  $("pageTitle").textContent=t(VIEW_TITLES[view]||"nav_dashboard");
  if(view==="games")exitGameRoom();
  if(view==="room")renderRoom();
  if(view==="attendance")refreshLocation();
  if(view==="chat")markChatNotificationsRead(currentChannel);
}
let currentGame=null;
const GAME_TITLES={chess:"game_chess",uno:"game_uno",shan:"game_shan"};
function enterGame(game){
  if(!GAME_TITLES[game]||!window.Games)return;
  currentGame=game;
  document.querySelectorAll("#view-games .lounge-only")
    .forEach(el=>el.classList.add("hidden"));
  const room=$("gameRoom");
  room.className="game-room room-"+game;
  $("roomTitle").textContent=t(GAME_TITLES[game]);
  $("roomDifficulty").textContent=t("bot_level",
    {level:t("diff_"+Games.getDifficulty())});
  $("gameArea").innerHTML=""; // entering a room always starts that game clean
  if(game==="chess")Games.renderChess($("gameArea"),saveScore);
  if(game==="uno")Games.renderUno($("gameArea"),saveScore);
  if(game==="shan")Games.renderShan($("gameArea"),saveScore);
  room.classList.remove("room-in");void room.offsetWidth;room.classList.add("room-in");
  window.scrollTo({top:0,behavior:"smooth"});
}
function exitGameRoom(){
  currentGame=null;
  const room=$("gameRoom");if(room)room.classList.add("hidden");
  const area=$("gameArea");if(area)area.innerHTML="";
  document.querySelectorAll("#view-games .lounge-only")
    .forEach(el=>el.classList.remove("hidden"));
}
function openMoreSheet(){
  $("moreSheet").classList.remove("hidden");
  $("navMoreBtn").setAttribute("aria-expanded","true");
}
function closeMoreSheet(){
  const sheet=$("moreSheet");if(!sheet||sheet.classList.contains("hidden"))return;
  sheet.classList.add("hidden");
  $("navMoreBtn").setAttribute("aria-expanded","false");
}
window.onLangChange=()=>{ applyI18n(); if(DEMO)renderDemoAccounts();
  renderNotifications(); renderNotifPerm(); fillStatusOptions();
  $("pageTitle").textContent=t(VIEW_TITLES[currentView]||"nav_dashboard");
  if(me){renderAll(); fillPriorityOptions();
    if(!$("taskModal").classList.contains("hidden")){renderTaskModalMeta();renderRevisionHistory();renderQcPanel();renderFinalPanel();}
    if(currentReport&&!$("reportModal").classList.contains("hidden"))renderDailyReport();}
  if(currentGame&&currentView==="games")enterGame(currentGame); };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
function emptyState(text,icon="spark"){
  const paths={
    spark:'<path d="M12 3l1.7 5.3L19 10l-5.3 1.7L12 17l-1.7-5.3L5 10l5.3-1.7z"/><path d="M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z"/>',
    activity:'<path d="M3 12h4l3 8 4-16 3 8h4"/>',
    final:'<path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
    birthday:'<path d="M4 21h16M5 21v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6"/><path d="M12 9V6"/><circle cx="12" cy="4" r="1.4"/>',
    score:'<path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M7 6H4a2 2 0 0 0 2 4h1M17 6h3a2 2 0 0 1-2 4h-1"/>'};
  return `<div class="empty-state" role="status"><span class="empty-state-icon" aria-hidden="true"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${paths[icon]||paths.spark}</svg></span><p>${esc(text)}</p></div>`;}
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-"+Date.now()+"-"+Math.random().toString(16).slice(2));
const nowISO = () => new Date().toISOString();
function yangonDate(d=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:CFG.TIMEZONE||"Asia/Yangon"}).format(d);}
function yangonTime(d=new Date()){return new Intl.DateTimeFormat("en-GB",{timeZone:CFG.TIMEZONE||"Asia/Yangon",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(d);}
function fmtDT(iso){if(!iso)return"—";return new Intl.DateTimeFormat(window.I18N&&I18N.lang==="my"?"my-MM":"en-GB",{timeZone:CFG.TIMEZONE||"Asia/Yangon",
  day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hour12:true}).format(new Date(iso));}
function toast(t){const el=$("toast");el.textContent=t;el.classList.remove("hidden");
  el.classList.remove("toast-in");void el.offsetWidth;el.classList.add("toast-in");
  clearTimeout(el._hideTimer);
  el._hideTimer=setTimeout(()=>el.classList.add("hidden"),2600);}
const reducedMotion=()=>window.matchMedia&&matchMedia("(prefers-reduced-motion: reduce)").matches;
function animateCounters(){
  document.querySelectorAll("#dashCards .stat b[data-count]").forEach(el=>{
    const target=Number(el.dataset.count)||0;
    if(reducedMotion()||!window.requestAnimationFrame||target===0){el.textContent=target;return;}
    const start=performance.now(),dur=750;
    const tick=now=>{const p=Math.min(1,(now-start)/dur);
      el.textContent=Math.round(target*(1-Math.pow(1-p,3)));
      if(p<1)requestAnimationFrame(tick);};
    requestAnimationFrame(tick);});}
function celebrate(){
  if(reducedMotion()||!document.body)return;
  const colours=["#EF4303","#FF7A3C","#FFB300","#FFF3E8","#FFD0B3","#C93602"];
  const wrap=document.createElement("div");wrap.className="celebrate";wrap.setAttribute("aria-hidden","true");
  for(let i=0;i<42;i++){const p=document.createElement("i");
    p.style.left=(8+Math.random()*84)+"%";
    p.style.background=colours[i%colours.length];
    p.style.animationDelay=(Math.random()*0.25)+"s";
    p.style.setProperty("--drift",(Math.random()*160-80)+"px");
    p.style.setProperty("--spin",(Math.random()*540-270)+"deg");
    wrap.appendChild(p);}
  document.body.appendChild(wrap);
  setTimeout(()=>wrap.remove(),2800);}

let sb=null, me=null;
let profiles=[],tasks=[],comments=[],attendance=[],activity=[],channels=[],messages=[],scores=[];
let clients=[],calendarEntries=[],presenceRows=[];
let openComposer=null, composerDraft="", dragTaskId=null, suppressCardClick=false;
let currentChannel=null, editingTask=null, pendingTaskLink={};
let pendingChatImages=[], channelPreviews={}, demoMemoryMessages=[];
let lightboxUrls=[], lightboxIndex=0, chatSending=false;
let memeTemplate="sunset", memeBgImage=null;
let officeSettings=null;
let notifications=[];          // {latitude, longitude, radius_m} — set by Owner/HR, never hardcoded
let myPos=null, geoError="", geoBusy=false, officeFormDirty=false;

/* ---- geofence helpers ----
   Location is read ONLY when the user taps Location / Check-in / Check-out
   (or opens the Check In/Out tab). No continuous tracking. */
function haversineM(lat1,lng1,lat2,lng2){
  const R=6371000,toRad=d=>d*Math.PI/180;
  const dLat=toRad(lat2-lat1),dLng=toRad(lng2-lng1);
  const a=Math.sin(dLat/2)**2+Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLng/2)**2;
  return 2*R*Math.asin(Math.sqrt(a));
}
function officeReady(){return !!(officeSettings&&officeSettings.latitude!=null&&officeSettings.longitude!=null);}
function officeRadius(){return Number(officeSettings?.radius_m)||CFG.DEFAULT_OFFICE_RADIUS_M||200;}
function myDistanceM(){return (myPos&&officeReady())
  ? haversineM(myPos.lat,myPos.lng,Number(officeSettings.latitude),Number(officeSettings.longitude)) : null;}
function insideOffice(){const d=myDistanceM();return d!=null&&d<=officeRadius();}
function getPosition(){
  return new Promise((resolve,reject)=>{
    if(!navigator.geolocation){
      reject(new Error(t("geo_unsupported")));return;}
    navigator.geolocation.getCurrentPosition(
      p=>resolve({lat:p.coords.latitude,lng:p.coords.longitude,
                  accuracy:Math.round(p.coords.accuracy||0),at:Date.now()}),
      e=>reject(new Error(
        e.code===1?t("geo_denied"):e.code===3?t("geo_timeout"):t("geo_unavailable"))),
      {enableHighAccuracy:true,timeout:15000,maximumAge:30000});
  });
}
async function refreshLocation(){
  if(geoBusy)return; geoBusy=true; geoError=""; renderAttendance();
  try{myPos=await getPosition();}
  catch(e){myPos=null;geoError=e.message;}
  geoBusy=false; renderAttendance();
}

/* ---------------- DEMO STORE ---------------- */
const DEMO_KEY="onea_workflow_demo_v1";
/* Confirmed ONE.A agency clients only — names + Active status.
   Every other field starts blank/TBD for the team to fill in;
   no contacts, packages or prices are invented here. */
const SEED_CLIENT_NAMES=["MoMoney","RECCI Myanmar","Global Connect Asia",
  "Pix Box MM","ANSTY Myanmar","ACEFAST","Career Link"];
function blankClient(name,id){
  return {id:id||uid(),name:name||"",industry:"",logo_url:"",brand_colour:"",
    contact_person:"",phone:"",email:"",facebook_url:"",tiktok_url:"",
    website:"",package_name:"",monthly_quota:null,account_manager_id:null,
    start_date:null,status:"active",notes:"",guideline_url:"",drive_url:"",
    assets:[],created_at:nowISO(),updated_at:nowISO()};}
function seedClients(){
  return SEED_CLIENT_NAMES.map(name=>blankClient(name,
    "client-"+name.toLowerCase().replace(/[^a-z0-9]+/g,"-").replace(/^-|-$/g,"")));}
function demoSeed(){
  const P=[{id:DEMO_ADMIN.profileId,email:DEMO_ADMIN.email,
      display_name:DEMO_ADMIN.display_name,role:DEMO_ADMIN.role,active:true,is_head:true},
    ...Object.keys(ROLES).map(r=>({id:"demo-"+r,email:r+"@onea.demo",
      display_name:ROLES[r]+" (demo)",role:r,active:true,
      birthday:({owner:"1995-03-14",hr:"1998-07-02",account:"1997-11-20",
        content:"1999-01-25",graphic:"2000-09-09"})[r]||null}))];
  const t=Date.now(),day=864e5;
  return {profiles:P,
    tasks:[
      {id:uid(),title:"Demo: Christmas static post",client_name:"Demo Client A",visual_caption:"Merry Christmas — 20% off (demo)",content_directions:"Warm festive visual, product in centre (demo)",
       status:"content",priority:"high",assignee_id:"demo-content",created_by:"demo-account",
       deadline:new Date(t+2*day).toISOString(),attachment_url:"",revision_count:0,final_result:null,final_history:[],created_at:nowISO()},
      {id:uid(),title:"Demo: Product carousel design",client_name:"Demo Client B",visual_caption:"5 slides (demo)",content_directions:"Carousel: hook, benefits, CTA (demo)",
       status:"graphic",priority:"normal",assignee_id:"demo-graphic",created_by:"demo-account",
       deadline:new Date(t+3*day).toISOString(),attachment_url:"",revision_count:1,final_result:null,final_history:[],created_at:nowISO()},
      {id:uid(),title:"Demo: Monthly report deck",client_name:"Demo Client A",visual_caption:"",content_directions:"Monthly results summary (demo)",
       status:"review",priority:"urgent",assignee_id:"demo-account",created_by:"demo-owner",
       deadline:new Date(t+day).toISOString(),attachment_url:"",revision_count:0,final_result:null,final_history:[],created_at:nowISO()}],
    comments:[],attendance:[],scores:[],daily_reports:[],birthday_wishes:[],
    clients:seedClients(),calendar:[],presence:seedDemoPresence(P),
    presence_log:[],
    notifications:[{id:uid(),type:"welcome",title_key:"notif_welcome_title",
      body_key:"notif_welcome_body",view:"dashboard",read:false,created_at:nowISO()}],
    office_settings:null, // demo: Owner/HR role sets it from the Check In/Out tab
    channels:[["general","team"],["content","team"],["graphic","team"],["account","team"]]
      .map(([name,kind])=>({id:"ch-"+name,name,kind,client_name:""})),
    messages:[{id:uid(),channel_id:"ch-general",sender_id:"demo-owner",
      body:"DEMO channel ပါ — real account ချိတ်ပြီးမှ team message အစစ်တွေ လာပါမယ်။",created_at:nowISO()}],
    activity:[{id:uid(),actor_id:"demo-owner",action:"demo",entity_type:"",entity_id:"",
      client_name:"",detail:"Demo workspace စတင်ထားပါတယ်",created_at:nowISO()}]};
}
function demoDB(){try{const d=JSON.parse(localStorage.getItem(DEMO_KEY));
  if(d&&d.profiles){if(!("office_settings" in d))d.office_settings=null;
    d.profiles.forEach(p=>{const a=DEMO_ACCOUNTS.find(x=>x.profileId===p.id);
      if(a)p.email=a.email;
      if(p.is_head==null)p.is_head=p.role==="owner";});
    if(!Array.isArray(d.daily_reports))d.daily_reports=[];
    if(!Array.isArray(d.birthday_wishes))d.birthday_wishes=[];
    d.profiles.forEach(p=>{if(p.birthday==null)
      p.birthday=({"demo-owner":"1995-03-14","demo-hr":"1998-07-02",
        "demo-account":"1997-11-20","demo-content":"1999-01-25",
        "demo-graphic":"2000-09-09"})[p.id]||null;});
    (d.tasks||[]).forEach(x=>{
      if(x.visual_caption==null)x.visual_caption="";
      if(x.content_directions==null)x.content_directions=x.brief||x.description||"";
      if(!Array.isArray(x.revisions))x.revisions=[];
      if(x.revision_count==null)x.revision_count=x.revisions.length;
      if(!x.qc_status)x.qc_status="pending";
      if(!x.created_by)x.created_by=d.profiles.some(p=>p.id==="demo-account")
        ?"demo-account":DEMO_ADMIN.profileId;
      if(x.final_result===undefined)x.final_result=null;
      if(!Array.isArray(x.final_history))x.final_history=[];});
    if(!Array.isArray(d.presence))d.presence=seedDemoPresence(d.profiles);
    if(!Array.isArray(d.presence_log))d.presence_log=[];
    ensureDemoPresenceDay(d);
    if(!Array.isArray(d.clients))d.clients=seedClients();
    if(!Array.isArray(d.calendar))d.calendar=[];
    d.clients.forEach(c=>{const b=blankClient(c.name||"",c.id);
      Object.keys(b).forEach(k=>{if(c[k]===undefined)c[k]=b[k];});
      if(!Array.isArray(c.assets))c.assets=[];});
    (d.tasks||[]).forEach(x=>{
      if(x.client_id===undefined){
        const match=d.clients.find(c=>c.name&&x.client_name
          &&c.name.toLowerCase()===String(x.client_name).trim().toLowerCase());
        x.client_id=match?match.id:null;}
      if(x.calendar_entry_id===undefined)x.calendar_entry_id=null;});
    if(!Array.isArray(d.notifications))d.notifications=
      [{id:uid(),type:"welcome",title_key:"notif_welcome_title",
        body_key:"notif_welcome_body",view:"dashboard",read:false,created_at:nowISO()}];
    if(!d.profiles.some(p=>p.id===DEMO_ADMIN.profileId))
      d.profiles.unshift({id:DEMO_ADMIN.profileId,email:DEMO_ADMIN.email,
        display_name:DEMO_ADMIN.display_name,role:DEMO_ADMIN.role,active:true});
    return d;}}
  catch(e){} const s=demoSeed();demoSave(s);return s;}
function demoSave(d){try{localStorage.setItem(DEMO_KEY,JSON.stringify(d));return true;}
  catch(e){return false;}}


/* ---------------- NOTIFICATIONS ----------------
   Demo: persisted in the demo localStorage store, generated on local actions.
   Real mode: generated from realtime events by OTHER users (never on initial
   load), persisted with read state in localStorage. Future Web Push will
   reuse the same payload shape {title, body, url}. */
const NOTIF_KEY="onea_workflow_notifications_v1";
const NOTIF_ICONS={
  welcome:'<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  chat:'<path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z"/>',
  meeting:'<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 7-3.5v11L15 14"/>',
  task:'<rect x="3" y="4" width="5" height="16" rx="1.5"/><rect x="10" y="4" width="5" height="10" rx="1.5"/><rect x="17" y="4" width="5" height="13" rx="1.5"/>',
  attendance:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  report:'<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/><path d="m9 15 2 2 4-4"/>',
  final:'<path d="m21 8-9-5-9 5v8l9 5 9-5z"/><path d="m3 8 9 5 9-5"/><path d="M12 13v8"/>',
  final_received:'<circle cx="12" cy="12" r="9"/><path d="m8.5 12.5 2.5 2.5 5-5.5"/>',
  birthday:'<path d="M4 21h16M5 21v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6"/><path d="M12 9V6"/><circle cx="12" cy="4" r="1.4"/>',
  birthday_wish:'<path d="M4 21h16M5 21v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6"/><path d="M12 9V6"/><circle cx="12" cy="4" r="1.4"/>'};
function notifIcon(type){
  const paths=NOTIF_ICONS[type]||NOTIF_ICONS.welcome;
  return `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths}</svg>`;}
function loadNotifications(){
  if(DEMO){notifications=demoDB().notifications||[];}
  else{try{notifications=JSON.parse(localStorage.getItem(NOTIF_KEY))||[];}
       catch(e){notifications=[];}}
  if(!Array.isArray(notifications))notifications=[];
  renderNotifications();
}
function saveNotifications(){
  notifications=notifications.slice(0,100);
  if(DEMO){const d=demoDB();d.notifications=notifications;demoSave(d);}
  else{try{localStorage.setItem(NOTIF_KEY,JSON.stringify(notifications));}catch(e){}}
}
function notifTitle(n){return n.title_key?t(n.title_key,n.title_vars||{}):(n.title||"ONE.A Workflow");}
function notifBody(n){return n.body_key?t(n.body_key,n.body_vars||{}):(n.body||"");}
function relTime(iso){
  const sec=Math.max(0,(Date.now()-new Date(iso).getTime())/1000);
  if(sec<60)return t("time_just_now");
  if(sec<3600)return t("time_min_ago",{n:Math.floor(sec/60)});
  if(sec<86400)return t("time_hour_ago",{n:Math.floor(sec/3600)});
  return t("time_day_ago",{n:Math.floor(sec/86400)});}
function unreadCount(){return notifications.filter(n=>!n.read).length;}
function addNotification(n,opts={}){
  if(n.source_id&&notifications.some(x=>x.source_id===n.source_id))return null;
  const row={id:uid(),read:false,created_at:nowISO(),view:"dashboard",...n};
  notifications.unshift(row);saveNotifications();renderNotifications();
  const bell=$("notifBtn");
  if(bell&&!reducedMotion()){bell.classList.remove("bell-shake");
    void bell.offsetWidth;bell.classList.add("bell-shake");}
  if(opts.system!==false)showSystemNotification(row);
  return row;
}
function renderNotifications(){
  const badge=$("notifBadge"),chatBadge=$("chatNavBadge"),list=$("notifList");
  if(!badge||!list)return;
  const unread=unreadCount();
  badge.textContent=unread>99?"99+":String(unread);
  badge.classList.toggle("hidden",unread===0);
  const chatUnread=notifications.filter(n=>!n.read&&(n.type==="chat"||n.type==="meeting")).length;
  if(chatBadge){chatBadge.textContent=chatUnread>99?"99+":String(chatUnread);
    chatBadge.classList.toggle("hidden",chatUnread===0);}
  list.innerHTML=notifications.length?notifications.map(n=>`
    <button type="button" class="notif-item ${n.read?"":"unread"}" data-notif="${n.id}">
      <span class="notif-icon notif-${esc(n.type||"welcome")}">${notifIcon(n.type)}</span>
      <span class="notif-text"><strong>${esc(notifTitle(n))}</strong>
      ${notifBody(n)?`<span class="notif-body">${esc(notifBody(n))}</span>`:""}
      <small>${esc(relTime(n.created_at))}</small></span>
      ${n.read?"":'<span class="notif-dot" aria-hidden="true"></span>'}
    </button>`).join("")
    :emptyState(t("notif_none"),"spark");
  list.querySelectorAll("[data-notif]").forEach(b=>b.onclick=()=>openNotification(b.dataset.notif));
}
async function openNotification(id){
  const n=notifications.find(x=>x.id===id);if(!n)return;
  n.read=true;saveNotifications();renderNotifications();
  $("notifPanel").classList.add("hidden");
  $("notifBtn").setAttribute("aria-expanded","false");
  if(n.type==="report"){openDailyReport(n.report_slot);return;}
  if(n.type==="birthday"||n.type==="birthday_wish"){showView("dashboard");await loadAll();return;}
  if(n.type==="final"||n.type==="final_received"){
    showView("dashboard");await loadAll();
    const panel=$("finalInboxPanel");
    if(panel){panel.scrollIntoView?.({behavior:"smooth",block:"start"});
      const item=n.task_id&&panel.querySelector(`[data-final-item="${n.task_id}"]`);
      if(item){item.classList.add("highlight");
        setTimeout(()=>item.classList.remove("highlight"),2400);}}
    return;}
  if(n.type==="chat"||n.type==="meeting"){
    if(n.channel_id)currentChannel=n.channel_id;
    showView("chat");await loadAll();return;}
  showView(n.view||"dashboard");
  if(n.view==="tasks"&&n.task_id){
    const task=tasks.find(x=>x.id===n.task_id);if(task)openTask(task);}
}
function markAllNotificationsRead(){
  notifications.forEach(n=>n.read=true);saveNotifications();renderNotifications();}
function markChatNotificationsRead(channelId){
  let changed=false;
  notifications.forEach(n=>{
    if(!n.read&&(n.type==="chat"||n.type==="meeting")
       &&(!channelId||n.channel_id===channelId)){n.read=true;changed=true;}});
  if(changed){saveNotifications();renderNotifications();}
}
/* Browser (system) notifications */
function notifPermission(){
  return ("Notification" in window)?Notification.permission:"unsupported";}
function renderNotifPerm(){
  const btn=$("notifEnableBtn"),state=$("notifPermState"),hint=$("notifIosHint");
  if(!btn||!state)return;
  const perm=notifPermission();
  state.textContent=t("notif_perm_"+perm);
  btn.classList.toggle("hidden",perm!=="default");
  if(hint)hint.classList.toggle("hidden",perm!=="unsupported");
}
async function enableBrowserNotifications(){
  if(!("Notification" in window)){renderNotifPerm();return;}
  try{await Notification.requestPermission();}catch(e){}
  renderNotifPerm();
}
function showSystemNotification(n){
  if(notifPermission()!=="granted")return;
  const title=notifTitle(n),body=notifBody(n);
  const opts={body,icon:"icon-192.png",badge:"icon-192.png",tag:n.id,
    data:{url:"./",notif_id:n.id}};
  const fallback=()=>{try{
      const sys=new Notification(title,opts);
      sys.onclick=()=>{window.focus();openNotification(n.id);sys.close();};
    }catch(e){}};
  if("serviceWorker" in navigator&&navigator.serviceWorker.ready){
    navigator.serviceWorker.ready
      .then(reg=>reg.showNotification(title,opts)).catch(fallback);
  }else fallback();
}
function registerServiceWorker(){
  if(!("serviceWorker" in navigator))return;
  navigator.serviceWorker.register("sw.js").catch(()=>{});
  navigator.serviceWorker.addEventListener("message",e=>{
    if(e.data&&e.data.type==="notification-click")showView(currentView);});
}

/* ---------------- MY PROFILE ---------------- */
const PROFILE_STATUSES=["available","busy","meeting","leave"];
let pendingAvatar=null; // data URL chosen in the editor, saved on Save
function statusOf(p){return PROFILE_STATUSES.includes(p&&p.status)?p.status:"available";}
function avatarInner(p){
  if(p&&p.avatar_url)return `<img src="${esc(p.avatar_url)}" alt="">`;
  return esc(initials(p?p.display_name:"?"));}
function renderMe(){
  if(!me)return;
  $("meName").textContent=me.display_name;
  $("meRole").textContent=ROLES[me.role]+(DEMO?" · DEMO":"");
  [$("meAvatar"),$("meAvatarTop")].forEach(el=>{if(el)el.innerHTML=avatarInner(me);});
  [$("meStatusDot"),$("meStatusDotTop")].forEach(el=>{
    if(el)el.className="status-dot st-"+statusOf(me);});
}
function fillStatusOptions(){
  const sel=$("pStatus");if(!sel)return;
  const cur=sel.value||statusOf(me);
  sel.innerHTML=PROFILE_STATUSES.map(v=>
    `<option value="${v}">${esc(t("status_"+v))}</option>`).join("");
  sel.value=PROFILE_STATUSES.includes(cur)?cur:"available";
  const dot=$("pStatusDot");if(dot)dot.className="status-dot st-"+sel.value;
}
function openProfile(){
  if(!me)return;
  pendingAvatar=me.avatar_url||"";
  $("pAvatarPreview").innerHTML=avatarInner(me);
  $("pName").value=me.display_name||"";$("pTitle").value=me.title||"";
  $("pEmail").value=me.email||"";$("pEmail").disabled=!DEMO;
  $("pEmailHint").textContent=DEMO?"":t("email_readonly_hint");
  $("pPhone").value=me.phone||"";$("pDepartment").value=me.department||"";
  $("pBio").value=me.bio||"";$("pBirthday").value=me.birthday||"";
  const soc=me.socials||{};
  $("pFacebook").value=soc.facebook||"";$("pTiktok").value=soc.tiktok||"";
  $("pTelegram").value=soc.telegram||"";
  $("pStatusMsg").value=me.status_msg||"";
  $("pRoleText").value=ROLES[me.role]||me.role;
  $("pError").textContent="";
  fillStatusOptions();$("pStatus").value=statusOf(me);fillStatusOptions();
  $("profileModal").classList.remove("hidden");
}
function closeProfile(){$("profileModal").classList.add("hidden");}
async function processProfilePhoto(file){
  if(!file)throw new Error(t("err_photo_type"));
  if(!/^image\//.test(file.type||""))throw new Error(t("err_photo_type"));
  if(file.size>5*1024*1024)throw new Error(t("err_photo_size"));
  const dataUrl=await new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onload=()=>resolve(r.result);r.onerror=()=>reject(new Error(t("err_photo_read")));
    r.readAsDataURL(file);});
  // Resize/crop to a small square JPEG so localStorage / profiles row stays tiny.
  try{
    const img=await Promise.race([
      new Promise((resolve,reject)=>{
        const i=new Image();i.onload=()=>resolve(i);
        i.onerror=()=>reject(new Error(t("err_photo_read")));i.src=dataUrl;}),
      new Promise((_,reject)=>setTimeout(
        ()=>reject(new Error(t("err_photo_read"))),2000))]);
    const size=256,canvas=document.createElement("canvas");
    canvas.width=size;canvas.height=size;
    const ctx=canvas.getContext("2d");
    if(!ctx)throw new Error(t("err_photo_read"));
    const side=Math.min(img.width,img.height);
    ctx.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,size,size);
    return canvas.toDataURL("image/jpeg",0.85);
  }catch(e){
    if(e&&e.message===t("err_photo_read")&&String(dataUrl).length<180000)return dataUrl;
    throw e;
  }
}
async function saveProfile(){
  const name=$("pName").value.trim(),email=$("pEmail").value.trim(),
        phone=$("pPhone").value.trim();
  const fail=msg=>{$("pError").textContent=msg;};
  if(!name)return fail(t("err_name_required"));
  if(email&&!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))return fail(t("err_email_format"));
  if(phone&&!/^[+0-9][0-9\s\-()]{5,}$/.test(phone))return fail(t("err_phone_format"));
  $("pError").textContent="";
  const payload={
    display_name:name,title:$("pTitle").value.trim(),phone,
    department:$("pDepartment").value.trim(),bio:$("pBio").value.trim(),
    birthday:$("pBirthday").value||null,
    socials:{facebook:$("pFacebook").value.trim(),
             tiktok:$("pTiktok").value.trim(),
             telegram:$("pTelegram").value.trim()},
    status:$("pStatus").value,status_msg:$("pStatusMsg").value.trim(),
    avatar_url:pendingAvatar||""};
  if(DEMO){
    const d=demoDB();const row=d.profiles.find(p=>p.id===me.id);
    if(row){Object.assign(row,payload);if(email)row.email=email;}
    demoSave(d);Object.assign(me,payload);if(email)me.email=email;
  }else{
    // No storage bucket in schema yet: avatar is a small resized data URL.
    const{error}=await sb.from("profiles").update(payload).eq("id",me.id);
    if(error)return fail(error.message);
    Object.assign(me,payload);
  }
  closeProfile();renderMe();toast(t("profile_saved"));await loadAll();
}
function socialHref(v){
  v=String(v||"").trim();if(!v)return "";
  return /^https?:\/\//i.test(v)?v:"https://"+v.replace(/^\/+/,"");}
function openMemberProfile(id){
  const p=profiles.find(x=>x.id===id);if(!p)return;
  if(me&&p.id===me.id){openProfile();return;}
  const soc=p.socials||{};
  const rows=[];
  if(p.title)rows.push([t("f_job_title"),esc(p.title)]);
  if(p.department)rows.push([t("f_department"),esc(p.department)]);
  rows.push([t("email"),`<a href="mailto:${esc(p.email)}">${esc(p.email)}</a>`]);
  if(p.phone)rows.push([t("f_phone"),`<a href="tel:${esc(p.phone.replace(/\s/g,""))}">${esc(p.phone)}</a>`]);
  if(p.birthday)rows.push([t("f_birthday"),esc(fmtDT(p.birthday+"T00:00:00").split(",")[0])+(isBirthdayToday(p)?` <span class="label-chip birthday-chip">${CAKE_SVG} ${esc(t("birthday_badge"))}</span>`:"")]);
  if(p.status_msg)rows.push([t("f_status"),esc(p.status_msg)]);
  [["Facebook",soc.facebook],["TikTok",soc.tiktok],["Telegram",soc.telegram]]
    .forEach(([label,v])=>{if(v)rows.push([label,
      `<a href="${esc(socialHref(v))}" target="_blank" rel="noopener">${esc(v)}</a>`]);});
  $("memberProfileBody").innerHTML=`
    <div class="member-head">
      <span class="avatar-wrap"><span class="avatar profile-avatar">${avatarInner(p)}</span>
      <span class="status-dot st-${statusOf(p)}" aria-hidden="true"></span></span>
      <div><strong class="member-name">${esc(p.display_name)}</strong>
      <div><span class="role-pill">${esc(ROLES[p.role]||p.role)}</span>
      <span class="muted small">${esc(t("status_"+statusOf(p)))}</span></div></div>
    </div>
    ${p.bio?`<p class="member-bio">${esc(p.bio)}</p>`:""}
    ${rows.length?`<dl class="member-rows">${rows.map(([k,v])=>
      `<div><dt>${esc(k)}</dt><dd>${v}</dd></div>`).join("")}</dl>`
      :`<p class="muted">${esc(t("profile_no_details"))}</p>`}`;
  $("memberModal").classList.remove("hidden");
}

/* ---------------- DATA LAYER ---------------- */
async function loadAll(){
  if(DEMO){const d=demoDB();
    profiles=d.profiles;tasks=d.tasks;comments=d.comments||[];attendance=d.attendance;activity=d.activity;
    channels=d.channels;scores=d.scores;officeSettings=d.office_settings||null;
    birthdayWishes=d.birthday_wishes||[];
    clients=d.clients||[];calendarEntries=d.calendar||[];
    presenceRows=d.presence||[];
    if(!currentChannel&&channels.length)currentChannel=channels[0].id;
    const allMsgs=[...(d.messages||[]),
      ...demoMemoryMessages.filter(m=>!(d.messages||[]).some(x=>x.id===m.id))];
    channelPreviews=computeChannelPreviews(allMsgs);
    messages=allMsgs.filter(m=>m.channel_id===currentChannel)
      .sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
  }else{
    const q=async(p)=>{const{data,error}=await p;if(error)throw error;return data||[];};
    [profiles,tasks,comments,attendance,activity,channels,scores]=await Promise.all([
      q(sb.from("profiles").select("*").order("display_name")),
      q(sb.from("tasks").select("*").order("sort_order",{ascending:true,nullsFirst:false})
        .order("created_at",{ascending:false})),
      q(sb.from("task_comments").select("id,task_id,author_id,body,created_at").order("created_at").limit(1000)),
      q(sb.from("attendance").select("*").order("work_date",{ascending:false}).limit(200)),
      q(sb.from("activity_log").select("*").order("created_at",{ascending:false}).limit(300)),
      q(sb.from("channels").select("*").order("created_at")),
      q(sb.from("game_scores").select("*").order("created_at",{ascending:false}).limit(50))]);
    if(!currentChannel&&channels.length)currentChannel=channels[0].id;
    messages=currentChannel?await q(sb.from("messages").select("*")
      .eq("channel_id",currentChannel).order("created_at").limit(200)):[];
    const recent=await q(sb.from("messages").select("*")
      .order("created_at",{ascending:false}).limit(300));
    channelPreviews=computeChannelPreviews(recent);
    birthdayWishes=await q(sb.from("birthday_wishes").select("*")
      .order("created_at",{ascending:false}).limit(200));
    const qOpt=async(promise)=>{try{const{data,error}=await promise;
      return error?[]:(data||[]);}catch(e){return[];}};
    clients=await qOpt(sb.from("clients").select("*").order("name"));
    calendarEntries=await qOpt(sb.from("content_calendar").select("*")
      .order("entry_date").order("entry_time",{nullsFirst:true}).limit(2000));
    presenceRows=await qOpt(sb.from("presence").select("*"));
    const {data:office}=await sb.from("office_settings").select("*").eq("id",1).maybeSingle();
    officeSettings=office||null;
  }
  renderAll();
}
async function logActivity(action,detail,clientName="",entityType="",entityId=""){
  const row={id:uid(),actor_id:me.id,action,detail,client_name:clientName,
             entity_type:entityType,entity_id:String(entityId||""),created_at:nowISO()};
  if(DEMO){const d=demoDB();d.activity.unshift(row);demoSave(d);}
  else await sb.from("activity_log").insert({actor_id:me.id,action,detail,
    client_name:clientName,entity_type:entityType,entity_id:String(entityId||"")});
}
const nameOf=id=>(profiles.find(p=>p.id===id)||{}).display_name||"—";
const roleOf=id=>(profiles.find(p=>p.id===id)||{}).role||"";

/* ---------------- AUTH ---------------- */
async function init(){
  if(DEMO){
    $("demoBanner").classList.remove("hidden");$("demoBadgeTop").classList.remove("hidden");
    $("noAccountHint").classList.add("hidden");
    if(DEMO_SIGN_IN_DISABLED){
      /* Sign-in temporarily removed: enter straight away as Admin (Owner),
         overriding any saved demo session for another role. Logout buttons
         are hidden so nobody can get stuck on a login screen. */
      $("loginView").classList.add("hidden");
      $("logoutBtn").classList.add("hidden");
      $("logoutBtnTop").classList.add("hidden");
      const d=demoDB();
      me=d.profiles.find(p=>p.id===DEMO_ADMIN.profileId)
        ||{id:DEMO_ADMIN.profileId,email:DEMO_ADMIN.email,
           display_name:DEMO_ADMIN.display_name,role:DEMO_ADMIN.role,active:true};
      localStorage.setItem("onea_workflow_demo_me",me.id);
      await enterApp();
    }else{
      $("loginView").classList.remove("hidden");
      $("demoAccounts").classList.remove("hidden");
      $("loginEmail").placeholder="owner@onea.demo";
      renderDemoAccounts();
      $("loginBtn").onclick=async()=>{
        const email=$("loginEmail").value,password=$("loginPassword").value;
        if(!email.trim()||!password){
          $("loginError").textContent=t("demo_login_required");return;}
        const account=await findDemoAccount(email,password);
        if(!account){$("loginError").textContent=t("demo_login_failed");return;}
        $("loginError").textContent="";
        const d=demoDB();me=d.profiles.find(p=>p.id===account.profileId);
        if(!me){$("loginError").textContent=t("demo_login_failed");return;}
        localStorage.setItem("onea_workflow_demo_me",me.id);await enterApp();};
      const saved=localStorage.getItem("onea_workflow_demo_me");
      if(saved){const d=demoDB();me=d.profiles.find(p=>p.id===saved);if(me)await enterApp();}
    }
  }else{
    $("loginView").classList.remove("hidden");
    sb=window.supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY);
    const{data:{session}}=await sb.auth.getSession();
    if(session)await afterLogin(session.user);
    $("loginBtn").onclick=async()=>{
      $("loginError").textContent="";
      const{data,error}=await sb.auth.signInWithPassword(
        {email:$("loginEmail").value.trim(),password:$("loginPassword").value});
      if(error){$("loginError").textContent=t("login_failed",{msg:error.message});return;}
      await afterLogin(data.user);
    };
  }
  ["loginEmail","loginPassword"].forEach(id=>$(id).addEventListener("keydown",e=>{
    if(e.key==="Enter"){e.preventDefault();$("loginBtn").click();}}));
  const doLogout=async()=>{
    if(DEMO&&DEMO_SIGN_IN_DISABLED)return; /* no login screen to return to */
    if(DEMO)localStorage.removeItem("onea_workflow_demo_me");
    else if(sb)await sb.auth.signOut();
    location.reload();};
  $("logoutBtn").onclick=doLogout;$("logoutBtnTop").onclick=doLogout;
  bindUI();
  setInterval(()=>{const c=$("clock");if(c)c.textContent=yangonTime()+" (Yangon)";},1000);
}
async function afterLogin(user){
  const{data,error}=await sb.from("profiles").select("*").eq("id",user.id).single();
  if(error||!data){$("loginError").textContent=t("no_profile");await sb.auth.signOut();return;}
  if(!data.active){$("loginError").textContent=t("inactive");
    await sb.auth.signOut();return;}
  me=data;await enterApp();
  sb.channel("wf-realtime")
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},async payload=>{
      const m=payload.new;
      if(m&&me&&m.sender_id!==me.id
         &&!(currentView==="chat"&&currentChannel===m.channel_id)){
        const ch=channels.find(c=>c.id===m.channel_id);
        const isMeeting=String(m.body||"").includes("meet.jit.si/");
        addNotification({type:isMeeting?"meeting":"chat",
          title_key:isMeeting?"notif_meeting_title":"notif_chat_title",
          title_vars:{channel:ch?ch.name:"general"},
          body:chatNotifBody(m,nameOf(m.sender_id)),
          view:"chat",channel_id:m.channel_id,source_id:"msg-"+m.id});
      }
      await loadAll();})
    .on("postgres_changes",{event:"*",schema:"public",table:"tasks"},async payload=>{
      const row=payload.new,oldRow=payload.old;
      if(row&&me&&payload.eventType==="INSERT"&&row.created_by!==me.id){
        addNotification(row.assignee_id===me.id
          ?{type:"task",title_key:"notif_task_assigned",
            title_vars:{name:me.display_name},body:row.title,
            view:"tasks",task_id:row.id,source_id:"task-new-"+row.id}
          :{type:"task",title_key:"notif_task_created",body:row.title,
            view:"tasks",task_id:row.id,source_id:"task-new-"+row.id});
      }else if(row&&me&&payload.eventType==="UPDATE"){
        const cached=tasks.find(x=>x.id===row.id);
        const prevStatus=(oldRow&&oldRow.status)||(cached&&cached.status);
        const prevAssignee=(oldRow&&"assignee_id" in oldRow)?oldRow.assignee_id:(cached&&cached.assignee_id);
        const prevFinal=(cached&&cached.final_result)||null;
        const newFinal=row.final_result||null;
        if(newFinal&&newFinal.delivered_to===me.id
           &&newFinal.delivered_at&&newFinal.delivered_at!==(prevFinal&&prevFinal.delivered_at))
          addNotification({type:"final",title_key:"notif_final_title",
            title_vars:{brand:row.client_name||row.title},
            body:row.title+(newFinal.note?" — "+newFinal.note:""),
            view:"dashboard",task_id:row.id,recipient_id:me.id,
            source_id:"final-"+row.id+"-"+newFinal.delivered_at});
        else if(newFinal&&newFinal.delivered_by===me.id&&newFinal.received_at
           &&newFinal.received_at!==(prevFinal&&prevFinal.received_at))
          addNotification({type:"final_received",title_key:"notif_final_received_title",
            title_vars:{brand:row.client_name||row.title},body:row.title,
            view:"dashboard",task_id:row.id,recipient_id:me.id,
            source_id:"final-received-"+row.id+"-"+newFinal.received_at});
        else if(prevStatus&&row.status!==prevStatus)
          addNotification({type:"task",title_key:"notif_task_status",
            title_vars:{status:statusLabel(row.status)},body:row.title,
            view:"tasks",task_id:row.id,
            source_id:"task-status-"+row.id+"-"+row.status+"-"+(row.updated_at||"")});
        else if(row.assignee_id===me.id&&prevAssignee!==me.id)
          addNotification({type:"task",title_key:"notif_task_assigned",
            title_vars:{name:me.display_name},body:row.title,
            view:"tasks",task_id:row.id,
            source_id:"task-assign-"+row.id+"-"+(row.updated_at||"")});
      }
      await loadAll();})
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"activity_log"},async payload=>{
      const a=payload.new;
      if(a&&me&&a.actor_id!==me.id&&(a.action==="check_in"||a.action==="check_out"))
        addNotification({type:"attendance",
          title_key:a.action==="check_in"?"notif_check_in":"notif_check_out",
          title_vars:{name:nameOf(a.actor_id)},body:a.detail||"",
          view:"attendance",source_id:"act-"+a.id});
      await loadAll();})
    .on("postgres_changes",{event:"*",schema:"public",table:"birthday_wishes"},async payload=>{
      const w=payload.new;
      if(w&&me&&w.birthday_user_id===me.id&&w.from_user_id!==me.id)
        addNotification({type:"birthday_wish",
          title_key:"notif_birthday_wish_title",
          title_vars:{name:nameOf(w.from_user_id)},body:w.message||"",
          view:"dashboard",recipient_id:me.id,
          source_id:"wish-"+w.id+"-"+(w.created_at||"")});
      await loadAll();})
    .on("postgres_changes",{event:"*",schema:"public",table:"clients"},
      async()=>{await loadAll();})
    .on("postgres_changes",{event:"*",schema:"public",table:"content_calendar"},
      async()=>{await loadAll();})
    .on("postgres_changes",{event:"*",schema:"public",table:"presence"},
      async()=>{await loadAll();})
    .subscribe();
}
async function enterApp(){
  $("loginView").classList.add("hidden");$("appView").classList.remove("hidden");
  renderMe();loadNotifications();renderNotifPerm();
  const canTeam=["owner","hr"].includes(me.role);
  $("navTeam").style.display=canTeam?"":"none";
  const navTeamSheet=$("navTeamSheet");
  if(navTeamSheet)navTeamSheet.style.display=canTeam?"":"none";
  $("officeSettingsPanel").classList.toggle("hidden",!["owner","hr"].includes(me.role));
  $("newTaskBtn").style.display=["owner","account"].includes(me.role)?"":"none";
  $("newChannelBtn").style.display=["owner","account","hr"].includes(me.role)?"":"none";
  const addClientBtn=$("addClientBtn");
  if(addClientBtn)addClientBtn.style.display=
    ["owner","account","hr"].includes(me.role)?"":"none";
  await loadAll();
  startReportScheduler();
}

/* ---------------- RENDER ---------------- */
function renderAll(){if(!me)return;renderMe();renderNotifications();
  renderDashboard();renderBoard();renderClients();renderRoom();renderAttendance();
  renderActivity();renderChat();renderTeam();renderScores();}
/* ---------------- BIRTHDAYS ----------------
   Profile birthday (My Profile) drives a dashboard banner on the day
   (Asia/Yangon month/day), team wishes, and an upcoming list. */
let birthdayWishes=[], birthdayPreview=false;
const birthdayCelebrated=new Set();
const CAKE_SVG='<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 21h16M5 21v-6a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v6"/><path d="M5 17c1.5 1.2 3 1.2 4.5 0s3-1.2 4.5 0 3 1.2 5 0"/><path d="M12 9V6"/><circle cx="12" cy="4" r="1.4" fill="currentColor"/></svg>';
function birthdayParts(p){
  const m=String(p&&p.birthday||"").match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m?{month:Number(m[2]),day:Number(m[3])}:null;
}
function nextBirthdayDate(p,todayStr){
  const bp=birthdayParts(p);if(!bp)return null;
  const [y]=todayStr.split("-").map(Number);
  const make=year=>{
    const leap=(year%4===0&&year%100!==0)||year%400===0;
    const day=(bp.month===2&&bp.day===29&&!leap)?28:bp.day;
    return `${year}-${String(bp.month).padStart(2,"0")}-${String(day).padStart(2,"0")}`;};
  let next=make(y);
  if(next<todayStr)next=make(y+1);
  return next;
}
function daysUntilBirthday(p,todayStr){
  const next=nextBirthdayDate(p,todayStr);if(!next)return null;
  return Math.round((Date.parse(next+"T00:00:00Z")
    -Date.parse(todayStr+"T00:00:00Z"))/864e5);
}
function isBirthdayToday(p,todayStr){
  return daysUntilBirthday(p,todayStr||yangonDate())===0;
}
function wishesFor(personId,dateStr){
  return birthdayWishes.filter(w=>w.birthday_user_id===personId
    &&w.wish_date===dateStr)
    .sort((a,b)=>String(a.created_at).localeCompare(String(b.created_at)));
}
function birthdayBannerHtml(person,todayStr,isPreview){
  const mine=person.id===me.id;
  const wishes=wishesFor(person.id,todayStr);
  const own=wishes.find(w=>w.from_user_id===me.id);
  const balloons='<span class="balloon b1" aria-hidden="true"></span>'
    +'<span class="balloon b2" aria-hidden="true"></span>'
    +'<span class="balloon b3" aria-hidden="true"></span>'
    +'<span class="balloon b4" aria-hidden="true"></span>';
  return `<div class="birthday-card" data-birthday-person="${person.id}">
    ${balloons}
    ${isPreview?`<p class="birthday-preview-label">${esc(t("birthday_preview_label"))}</p>`:""}
    <div class="birthday-head">
      <span class="birthday-avatar">${avatarHtml(person.id)}</span>
      <div>
        <h3>${esc(t(mine?"birthday_yours":"birthday_happy",{name:person.display_name}))}</h3>
        <p>${esc(t(mine?"birthday_yours_sub":"birthday_sub",{name:person.display_name}))}
          <span class="role-pill">${esc(ROLES[person.role]||"")}</span></p>
      </div>
      <span class="birthday-count">${esc(t("birthday_wishes_count",{n:wishes.length}))}</span>
    </div>
    ${mine?"":`<div class="birthday-composer">
      <div class="birthday-chips">
        ${[1,2,3].map(i=>`<button type="button" class="wish-chip"
          data-wish-chip="${person.id}" data-wish-text="${esc(t("birthday_chip_"+i))}">${esc(t("birthday_chip_"+i))}</button>`).join("")}
      </div>
      <div class="row gap">
        <input id="wishInput-${person.id}" class="grow"
          placeholder="${esc(t("birthday_wish_ph"))}" value="${esc(own?own.message:"")}">
        <button type="button" class="btn primary" data-send-wish="${person.id}">${esc(t(own?"birthday_wish_update":"birthday_wish_send"))}</button>
        ${own?`<button type="button" class="btn ghost" data-delete-wish="${person.id}">${esc(t("birthday_wish_delete"))}</button>`:""}
      </div>
    </div>`}
    <div class="birthday-wishes">
      ${wishes.length?wishes.map(w=>`<div class="birthday-wish">
        ${avatarHtml(w.from_user_id)}
        <span><b>${esc(nameOf(w.from_user_id))}</b> ${esc(w.message)}
        <small>${fmtDT(w.created_at)}</small></span></div>`).join("")
        :`<p class="birthday-no-wishes">${esc(t("birthday_no_wishes"))}</p>`}
    </div>
  </div>`;
}
function renderBirthdays(){
  const banner=$("birthdayBanner"),upcoming=$("upcomingBirthdays");
  if(!banner||!me)return;
  const todayStr=yangonDate();
  const todays=profiles.filter(p=>p.active!==false&&isBirthdayToday(p,todayStr));
  let people=todays,isPreview=false;
  if(birthdayPreview&&DEMO){
    const person=profiles.find(p=>p.id==="demo-content")
      ||profiles.find(p=>p.id!==me.id)||me;
    people=[person];isPreview=true;
  }
  banner.classList.toggle("hidden",!people.length);
  banner.innerHTML=people.map(p=>birthdayBannerHtml(p,todayStr,isPreview)).join("");
  banner.querySelectorAll("[data-wish-chip]").forEach(b=>b.onclick=()=>{
    const input=$("wishInput-"+b.dataset.wishChip);
    if(input){input.value=b.dataset.wishText;input.focus();}});
  banner.querySelectorAll("[data-send-wish]").forEach(b=>
    b.onclick=()=>sendBirthdayWish(b.dataset.sendWish));
  banner.querySelectorAll("[data-delete-wish]").forEach(b=>
    b.onclick=()=>deleteBirthdayWish(b.dataset.deleteWish));
  if(!isPreview&&todays.length){
    todays.forEach(p=>{
      const key="wf_birthday_notified_"+todayStr+"_"+p.id;
      if(currentView==="dashboard"&&!localStorage.getItem(key)){
        try{localStorage.setItem(key,"1");}catch(e){}
        addNotification({type:"birthday",
          title_key:p.id===me.id?"notif_birthday_yours_title":"notif_birthday_title",
          title_vars:{name:p.display_name},body:t("birthday_sub",{name:p.display_name}),
          view:"dashboard",source_id:"birthday-"+todayStr+"-"+p.id});
      }
      if(!birthdayCelebrated.has(todayStr+"-"+p.id)){
        birthdayCelebrated.add(todayStr+"-"+p.id);celebrate();}
    });
  }
  const previewBtn=$("previewBirthdayBtn");
  if(previewBtn)previewBtn.classList.toggle("hidden",!DEMO);
  if(upcoming){
    const list=profiles.filter(p=>p.active!==false&&birthdayParts(p))
      .map(p=>({p,days:daysUntilBirthday(p,todayStr),
        date:nextBirthdayDate(p,todayStr)}))
      .filter(x=>x.days!=null&&x.days<=30)
      .sort((a,b)=>a.days-b.days);
    upcoming.innerHTML=list.length?list.map(({p,days,date})=>{
      const label=days===0?t("birthday_today_label")
        :days===1?t("birthday_tomorrow"):t("birthday_in_days",{n:days});
      const dateLabel=new Intl.DateTimeFormat(
        window.I18N&&I18N.lang==="my"?"my-MM":"en-GB",
        {day:"numeric",month:"short",timeZone:"UTC"})
        .format(new Date(date+"T00:00:00Z"));
      return `<div class="upcoming-row">${avatarHtml(p.id)}
        <span class="upcoming-name"><b>${esc(p.display_name)}</b>
        <small>${esc(ROLES[p.role]||"")}</small></span>
        <span class="upcoming-date">${esc(dateLabel)}</span>
        <span class="upcoming-days ${days===0?"today":""}">${esc(label)}</span></div>`;
    }).join(""):emptyState(t("birthday_none_upcoming"),"birthday");
  }
}
async function sendBirthdayWish(personId){
  const input=$("wishInput-"+personId);
  const message=(input?input.value:"").trim();
  if(!message){toast(t("birthday_wish_required"));return;}
  const todayStr=yangonDate();
  const existing=birthdayWishes.find(w=>w.birthday_user_id===personId
    &&w.from_user_id===me.id&&w.wish_date===todayStr);
  if(DEMO){
    const d=demoDB();
    if(!Array.isArray(d.birthday_wishes))d.birthday_wishes=[];
    const row=d.birthday_wishes.find(w=>w.birthday_user_id===personId
      &&w.from_user_id===me.id&&w.wish_date===todayStr);
    if(row){row.message=message;row.created_at=nowISO();}
    else d.birthday_wishes.push({id:uid(),birthday_user_id:personId,
      from_user_id:me.id,message,wish_date:todayStr,created_at:nowISO()});
    demoSave(d);
    addNotification({type:"birthday_wish",
      title_key:"notif_birthday_wish_title",
      title_vars:{name:me.display_name},body:message,view:"dashboard",
      recipient_id:personId,
      source_id:"wish-"+personId+"-"+me.id+"-"+todayStr+"-"+message});
  }else{
    const{error}=await sb.from("birthday_wishes").upsert(
      {birthday_user_id:personId,from_user_id:me.id,message,wish_date:todayStr},
      {onConflict:"from_user_id,birthday_user_id,wish_date"});
    if(error){toast(t("save_failed",{msg:error.message}));return;}
  }
  toast(t("birthday_wish_sent"));
  await loadAll();
}
async function deleteBirthdayWish(personId){
  const todayStr=yangonDate();
  if(DEMO){
    const d=demoDB();
    d.birthday_wishes=(d.birthday_wishes||[]).filter(w=>
      !(w.birthday_user_id===personId&&w.from_user_id===me.id
        &&w.wish_date===todayStr));
    demoSave(d);
  }else{
    const{error}=await sb.from("birthday_wishes").delete()
      .eq("birthday_user_id",personId).eq("from_user_id",me.id)
      .eq("wish_date",todayStr);
    if(error){toast(t("save_failed",{msg:error.message}));return;}
  }
  await loadAll();
}
function renderDashboard(){
  const today=yangonDate();
  const mine=tasks.filter(t=>t.assignee_id===me.id&&!["done","posted"].includes(t.status));
  const overdue=tasks.filter(t=>t.deadline&&new Date(t.deadline)<new Date()
    &&!["done","posted"].includes(t.status));
  const inToday=attendance.filter(a=>a.work_date===today&&a.check_in);
  const hg=$("heroGreeting"),hd=$("heroDate");
  if(hg)hg.textContent=t("hero_greeting",{name:(me.display_name||"ONE.A").split(" ")[0]});
  if(hd)hd.textContent=new Intl.DateTimeFormat(window.I18N&&I18N.lang==="my"?"my-MM":"en-GB",
    {timeZone:CFG.TIMEZONE||"Asia/Yangon",weekday:"long",day:"numeric",month:"long",year:"numeric"}).format(new Date());
  const statIcons=["◐","★","◷","✓"];
  $("dashCards").innerHTML=[
    [tasks.filter(x=>!["done","posted"].includes(x.status)).length,t("stat_open")],
    [mine.length,t("stat_mine")],[overdue.length,t("stat_overdue")],
    [inToday.length,t("stat_checked")]].map(([n,l],i)=>
    `<div class="stat stat-${i+1}" aria-label="${esc(l)}: ${n}"><span class="stat-icon" aria-hidden="true">${statIcons[i]}</span><b data-count="${n}">${n}</b><span class="stat-label">${esc(l)}</span></div>`).join("");
  const myAtt=attendance.find(a=>a.user_id===me.id&&a.work_date===today);
  $("dashToday").innerHTML=myAtt&&myAtt.check_in
    ?`${t("dash_checked_in",{time:"<b>"+fmtDT(myAtt.check_in)+"</b>"})}${myAtt.is_late?' <span class="late">('+t("dash_late")+')</span>':""}
      ${myAtt.check_out?" · "+t("dash_checked_out",{time:"<b>"+fmtDT(myAtt.check_out)+"</b>"}):" · "+t("dash_working")}`
    :t("dash_not_in");
  $("dashActivity").innerHTML=activity.slice(0,8).map(actHtml).join("")||emptyState(t("no_activity"),"activity");
  renderFinalInbox();renderBirthdays();renderClientsDashboard();renderRoomDashboard();
}
function actHtml(a){return `<article class="act"><span class="act-dot" aria-hidden="true"></span>
  <div class="act-copy"><p><b>${esc(nameOf(a.actor_id))}</b>
  <span class="role-pill">${esc(ROLES[roleOf(a.actor_id)]||"")}</span> ${esc(a.detail)}
  ${a.client_name?`· <i>${esc(a.client_name)}</i>`:""}</p>
  <small>${fmtDT(a.created_at)}</small></div></article>`;}

const LABEL_COLOURS=["#C93602","#8A4B12","#6B4A2F","#4A4038","#12805C","#0F766E","#7A2E05","#9A3412"];
function hashColour(str){let h=0;for(const c of String(str||""))h=(h*31+c.charCodeAt(0))>>>0;
  return LABEL_COLOURS[h%LABEL_COLOURS.length];}
function initials(name){return String(name||"?").trim().split(/\s+/).slice(0,2)
  .map(w=>w.charAt(0).toUpperCase()).join("")||"?";}
function avatarHtml(id,cls=""){const p=profiles.find(x=>x.id===id);
  if(!p)return `<span class="mini-avatar unassigned ${cls}" title="${esc(t("unassigned"))}">?</span>`;
  return `<span class="avatar-wrap mini-wrap"><span class="mini-avatar ${cls}" style="background:${hashColour(p.display_name)}"
    title="${esc(p.display_name)} (${esc(ROLES[p.role]||"")})">${avatarInner(p)}</span><span class="status-dot st-${statusOf(p)}" aria-hidden="true"></span></span>`;}
function dueBadge(task){
  if(!task.deadline)return "";
  const due=new Date(task.deadline),today=yangonDate();
  const dueDay=yangonDate(due),done=["done","posted"].includes(task.status);
  const cls=done?"due-done":dueDay<today?"due-overdue":dueDay===today?"due-today":"";
  const label=dueDay===today&&!done?t("due_today")
    :new Intl.DateTimeFormat(window.I18N&&I18N.lang==="my"?"my-MM":"en-GB",
      {timeZone:CFG.TIMEZONE||"Asia/Yangon",day:"numeric",month:"short"}).format(due);
  const title=dueDay<today&&!done?t("due_overdue")+" · "+fmtDT(task.deadline):fmtDT(task.deadline);
  return `<span class="card-badge ${cls}" title="${esc(title)}">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></svg>${esc(label)}</span>`;
}
function sortedTasks(list){return [...list].sort((a,b)=>
  ((a.sort_order??1e9)-(b.sort_order??1e9)) ||
  (new Date(b.created_at||0)-new Date(a.created_at||0)));}
function fillBoardFilters(){
  const keep=(id,html)=>{const el=$(id),v=el.value;el.innerHTML=html;el.value=v;};
  const clientNames=[...new Set([...clients.map(c=>c.name),
    ...tasks.map(x=>x.client_name)].filter(Boolean))].sort();
  keep("boardClientFilter",`<option value="">${t("filter_client")}</option>`+
    clientNames.map(c=>`<option value="${esc(c)}">${esc(c)}</option>`).join(""));
  const dl=$("clientNameList");
  if(dl)dl.innerHTML=clients.map(c=>`<option value="${esc(c.name)}"></option>`).join("");
  keep("boardAssigneeFilter",`<option value="">${t("filter_assignee")}</option>`+
    profiles.filter(p=>p.active).map(p=>
      `<option value="${p.id}">${esc(p.display_name)}</option>`).join(""));
  keep("boardPriorityFilter",`<option value="">${t("filter_priority")}</option>`+
    ["low","normal","high","urgent"].map(v=>
      `<option value="${v}">${priLabel(v)}</option>`).join(""));
  $("boardMembers").innerHTML=profiles.filter(p=>p.active).slice(0,8)
    .map(p=>avatarHtml(p.id)).join("")+
    (profiles.filter(p=>p.active).length>8
      ?`<span class="mini-avatar more">+${profiles.filter(p=>p.active).length-8}</span>`:"");
  $("boardMembers").title=t("board_members");
}
function cardHtml(task){
  const nComments=comments.filter(c=>c.task_id===task.id).length;
  return `<article class="task board-card pri-edge-${esc(task.priority||"normal")}" draggable="true" data-task="${task.id}" tabindex="0" aria-label="${esc(task.title)} — ${esc(statusLabel(task.status))}">
    <div class="card-labels">
      ${task.client_name?`<span class="label-chip" style="background:${hashColour(task.client_name)}">${esc(task.client_name)}</span>`:""}
      <span class="label-chip pri-chip pri-${esc(task.priority||"normal")}">${esc(priLabel(task.priority))}</span>
      ${task.status==="review"?`<span class="label-chip qc-chip qc-pending">QC</span>`
        :task.qc_status==="passed"?`<span class="label-chip qc-chip qc-passed">QC ✓</span>`
        :task.qc_status==="failed"?`<span class="label-chip qc-chip qc-failed">QC ✕</span>`:""}
      ${(task.status==="revise"||task.revision_count)?`<span class="label-chip revision-chip">${esc(t("revision_badge",{n:task.revision_count||0}))}</span>`:""}
      ${task.final_result?(task.final_result.received_at
        ?`<span class="label-chip final-chip received">${esc(t("final_received_badge"))}</span>`
        :`<span class="label-chip final-chip">${esc(t("final_badge"))}</span>`):""}
    </div>
    <div class="card-title">${esc(task.title)}</div>
    ${task.visual_caption?`<div class="card-visual-caption">${esc(task.visual_caption)}</div>`:""}
    ${task.status==="revise"&&latestRevision(task)?.note?`<div class="card-revision-note">${esc(latestRevision(task).note)}</div>`:""}
    <div class="card-footer">
      <div class="card-badges">${dueBadge(task)}${calendarBadge(task)}
        ${nComments?`<span class="card-badge" title="${esc(t("comments_count",{n:nComments}))}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M21 11.5a8.5 8.5 0 0 1-8.5 8.5c-1.5 0-3-.4-4.2-1.1L3 20l1.1-5.3A8.5 8.5 0 1 1 21 11.5z"/></svg>${nComments}</span>`:""}
        ${task.final_result?.link?`<a class="card-badge final-link-badge" href="${esc(task.final_result.link)}"
          target="_blank" rel="noopener" data-final-link="${task.id}" title="${esc(t("final_open"))}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 17 17 7"/><path d="M8 7h9v9"/></svg>${esc(t("final_result"))}</a>`:""}
        ${task.attachment_url?`<span class="card-badge" title="${esc(t("attachment"))}">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m21.4 11.05-9.19 9.19a6 6 0 0 1-8.49-8.49l8.57-8.57A4 4 0 1 1 18 8.84l-8.59 8.57a2 2 0 0 1-2.83-2.83l8.49-8.48"/></svg></span>`:""}
      </div>
      ${avatarHtml(task.assignee_id)}
    </div></article>`;
}
function renderBoard(){
  fillBoardFilters();
  const q=($("taskSearch").value||"").toLowerCase(),mineOnly=$("taskFilterMine").value==="mine";
  const fClient=$("boardClientFilter").value,fAssignee=$("boardAssigneeFilter").value,
        fPriority=$("boardPriorityFilter").value;
  $("board").innerHTML=STATUSES.map(status=>{
    const list=sortedTasks(tasks.filter(x=>x.status===status
      &&(!mineOnly||x.assignee_id===me.id)
      &&(!fClient||x.client_name===fClient)
      &&(!fAssignee||x.assignee_id===fAssignee)
      &&(!fPriority||(x.priority||"normal")===fPriority)
      &&(!q||(x.title+" "+(x.client_name||"")+" "+(x.visual_caption||"")+" "
        +(x.content_directions||"")+" "+nameOf(x.assignee_id)).toLowerCase().includes(q))));
    const composer=openComposer===status
      ?`<form class="card-composer" data-composer="${status}">
          <textarea rows="3" data-composer-input placeholder="${esc(t("add_card_ph"))}">${esc(composerDraft)}</textarea>
          <div class="row gap">
            <button type="submit" class="btn primary composer-add">${t("add_card")}</button>
            <button type="button" class="btn ghost composer-cancel" aria-label="${esc(t("cancel"))}">✕</button>
          </div></form>`
      :`<button type="button" class="add-card-btn" data-add-card="${status}">
          <span aria-hidden="true">＋</span> ${t("add_card")}</button>`;
    return `<section class="col board-list" data-list="${status}" aria-label="${esc(statusLabel(status))}">
      <header class="list-head"><h4>${statusLabel(status)}</h4>
        <span class="count">${list.length}</span>
        <span class="list-menu" title="${esc(t("list_menu"))}" aria-hidden="true">•••</span></header>
      <div class="list-cards" data-cards="${status}">
        ${list.map(cardHtml).join("")||`<p class="list-empty">${t("no_cards")}</p>`}
      </div>${composer}</section>`;
  }).join("");
  bindBoard();
}
function bindBoard(){
  const board=$("board");
  board.querySelectorAll("[data-task]").forEach(el=>{
    el.onclick=()=>{if(suppressCardClick)return;
      openTask(tasks.find(x=>x.id===el.dataset.task));};
    el.onkeydown=e=>{if(e.key==="Enter")openTask(tasks.find(x=>x.id===el.dataset.task));};
    el.addEventListener("dragstart",e=>{
      dragTaskId=el.dataset.task;suppressCardClick=true;
      e.dataTransfer.effectAllowed="move";
      try{e.dataTransfer.setData("text/plain",dragTaskId);}catch(_){}
      requestAnimationFrame(()=>el.classList.add("dragging"));
    });
    el.addEventListener("dragend",()=>{
      el.classList.remove("dragging");dragTaskId=null;
      board.querySelectorAll(".drop-placeholder").forEach(x=>x.remove());
      board.querySelectorAll(".drag-over").forEach(x=>x.classList.remove("drag-over"));
      setTimeout(()=>{suppressCardClick=false;},50);
    });
  });
  board.querySelectorAll("[data-list]").forEach(listEl=>{
    const cardsEl=listEl.querySelector("[data-cards]");
    listEl.addEventListener("dragover",e=>{
      if(!dragTaskId)return;e.preventDefault();
      e.dataTransfer.dropEffect="move";
      listEl.classList.add("drag-over");
      let ph=board.querySelector(".drop-placeholder");
      if(!ph){ph=document.createElement("div");ph.className="drop-placeholder";}
      const after=[...cardsEl.querySelectorAll("[data-task]:not(.dragging)")]
        .find(card=>{const r=card.getBoundingClientRect();
          return e.clientY<r.top+r.height/2;});
      if(after)cardsEl.insertBefore(ph,after);else cardsEl.appendChild(ph);
      ph.dataset.beforeId=after?after.dataset.task:"";
    });
    listEl.addEventListener("dragleave",e=>{
      if(!listEl.contains(e.relatedTarget))listEl.classList.remove("drag-over");});
    listEl.addEventListener("drop",async e=>{
      e.preventDefault();
      const id=dragTaskId||e.dataTransfer.getData("text/plain");
      const ph=board.querySelector(".drop-placeholder");
      const beforeId=ph?.dataset.beforeId||null;
      listEl.classList.remove("drag-over");ph?.remove();
      if(id)await moveTask(id,listEl.dataset.list,beforeId);
    });
  });
  board.querySelectorAll("[data-final-link]").forEach(a=>a.onclick=e=>{
    e.stopPropagation();
    const task=tasks.find(x=>x.id===a.dataset.finalLink);
    if(task)markFinalOpened(task);});
  board.querySelectorAll("[data-add-card]").forEach(btn=>btn.onclick=()=>{
    openComposer=btn.dataset.addCard;composerDraft="";renderBoard();
    const input=board.querySelector("[data-composer-input]");input?.focus();
  });
  board.querySelectorAll("[data-composer]").forEach(form=>{
    const input=form.querySelector("[data-composer-input]");
    input.oninput=()=>{composerDraft=input.value;};
    input.onkeydown=e=>{
      if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();form.requestSubmit();}
      if(e.key==="Escape"){openComposer=null;composerDraft="";renderBoard();}
    };
    form.querySelector(".composer-cancel").onclick=()=>{
      openComposer=null;composerDraft="";renderBoard();};
    form.onsubmit=async e=>{
      e.preventDefault();
      const title=input.value.trim();if(!title){input.focus();return;}
      const created=await createTask({title,client_name:"",visual_caption:"",content_directions:"",
        status:form.dataset.composer,priority:"normal",assignee_id:null,
        deadline:null,attachment_url:""});
      openComposer=null;composerDraft="";
      if(created){toast(t("card_added"));await loadAll();
        openTask(tasks.find(x=>x.id===created.id)||created);}
    };
  });
  const input=board.querySelector("[data-composer-input]");
  if(input&&document.activeElement!==input){input.focus();
    input.setSelectionRange(input.value.length,input.value.length);}
}
/* Single task write path — modal save, drag & drop and add-card all use it,
   so demo localStorage, Supabase update and activity logging stay in one place. */
async function updateTaskFields(task,payload,detail,opts={}){
  if(payload.status==="done"&&task.status!=="done"&&!payload.completed_at)
    payload={...payload,completed_at:nowISO()};
  if(payload.status==="posted"&&task.status!=="posted"&&!payload.posted_at)
    payload={...payload,posted_at:nowISO()};
  if(payload.status==="revise"&&task.final_result&&!("final_result" in payload)){
    const revs=payload.revisions||task.revisions||[];
    payload={...payload,...supersededFinalPayload(task,revs.length?revs[revs.length-1].note:"")};}
  if(DEMO){const d=demoDB();const row=d.tasks.find(x=>x.id===task.id);
    if(!row)return false;
    const oldStatus=row.status,oldAssignee=row.assignee_id;
    Object.assign(row,payload);demoSave(d);
    if(!opts.silentNotif&&payload.status&&payload.status!==oldStatus)
      addNotification({type:"task",title_key:"notif_task_status",
        title_vars:{status:statusLabel(payload.status)},body:row.title,
        view:"tasks",task_id:row.id});
    else if(!opts.silentNotif&&payload.assignee_id!==undefined&&payload.assignee_id!==oldAssignee&&payload.assignee_id)
      addNotification({type:"task",title_key:"notif_task_assigned",
        title_vars:{name:nameOf(payload.assignee_id)},body:row.title,
        view:"tasks",task_id:row.id});
    if(detail)await logActivity("task_updated",detail,
      payload.client_name??task.client_name,"task",task.id);
  }else{
    const{error}=await sb.from("tasks").update(payload).eq("id",task.id);
    if(error){toast(t("save_failed",{msg:error.message}));return false;}
    // status changes are logged by the DB trigger; other edits log here
    if(detail&&payload.status===undefined)
      await logActivity("task_updated",detail,
        payload.client_name??task.client_name,"task",task.id);
  }
  return true;
}
async function createTask(payload){
  const sortOrder=Math.max(0,...tasks.filter(x=>x.status===payload.status)
    .map(x=>Number(x.sort_order)||0))+1000;
  if(DEMO){const d=demoDB();
    const row={id:uid(),client_id:null,calendar_entry_id:null,...payload,
      sort_order:sortOrder,created_by:me.id,
      revision_count:0,revisions:[],final_result:null,final_history:[],
      final_delivered_at:null,final_received_at:null,final_received_by:null,
      created_at:nowISO()};
    d.tasks.push(row);demoSave(d);
    addNotification(payload.assignee_id&&payload.assignee_id!==me.id
      ?{type:"task",title_key:"notif_task_assigned",
        title_vars:{name:nameOf(payload.assignee_id)},body:payload.title,
        view:"tasks",task_id:row.id}
      :{type:"task",title_key:"notif_task_created",body:payload.title,
        view:"tasks",task_id:row.id});
    await logActivity("task_created","Task အသစ်: "+payload.title,
      payload.client_name,"task",row.id);
    return row;
  }
  const{data,error}=await sb.from("tasks")
    .insert({...payload,sort_order:sortOrder,created_by:me.id}).select().single();
  if(error){toast(t("save_failed",{msg:error.message}));return null;}
  return data;
}
async function moveTask(id,newStatus,beforeId){
  const task=tasks.find(x=>x.id===id);if(!task)return;
  const siblings=sortedTasks(tasks.filter(x=>x.status===newStatus&&x.id!==id));
  const idx=beforeId?siblings.findIndex(x=>x.id===beforeId):siblings.length;
  const prev=idx>0?Number(siblings[idx-1].sort_order):null;
  const next=idx<siblings.length?Number(siblings[idx].sort_order):null;
  const sortOrder=prev!=null&&next!=null?(prev+next)/2
    :prev!=null?prev+1000:next!=null?next-1000:1000;
  const statusChanged=task.status!==newStatus;
  let qcPayload={};
  if(newStatus==="approve"&&task.qc_status!=="passed"){
    if(!isHead()){toast(t("qc_required"));await loadAll();return false;}
    qcPayload={qc_status:"passed",qc_by:me.id,qc_at:nowISO(),
      qc_checklist:Object.fromEntries(QC_CHECKS.map(k=>[k,true]))};
  }
  const ok=await updateTaskFields(task,{status:newStatus,sort_order:sortOrder,...qcPayload},
    statusChanged?"Task ရွှေ့: "+task.title+" → "+statusLabel(newStatus):null);
  if(ok&&statusChanged)toast(t("moved_to",{list:statusLabel(newStatus)}));
  await loadAll(); // re-render (also reverts the card if RLS rejected the move)
  return ok;
}

/* ---------------- TASK MODAL ---------------- */
async function openTask(task,prefill={}){
  editingTask=task||null;
  pendingTaskLink=task?{client_id:task.client_id||null,
    calendar_entry_id:task.calendar_entry_id||null}
    :{client_id:prefill.client_id||null,
      calendar_entry_id:prefill.calendar_entry_id||null};
  $("taskModalTitle").textContent=task?t("task_edit"):t("task_new");
  $("tTitle").value=task?.title||prefill.title||"";
  $("tClient").value=task?.client_name||prefill.client_name||"";
  $("tVisualCaption").value=task?.visual_caption||prefill.visual_caption||"";
  $("tContentDirections").value=task?.content_directions||task?.brief||task?.description||prefill.content_directions||"";$("tPriority").value=task?.priority||prefill.priority||"normal";
  $("tLink").value=task?.attachment_url||prefill.attachment_url||"";
  $("tStatus").innerHTML=STATUSES.map(v=>
    `<option value="${v}" ${(task?.status||prefill.status||"brief")===v?"selected":""}>${statusLabel(v)}</option>`).join("");
  fillPriorityOptions();
  $("tAssignee").innerHTML=`<option value="">${t("unassigned")}</option>`+
    profiles.filter(p=>p.active).map(p=>
    `<option value="${p.id}" ${(task?.assignee_id||prefill.assignee_id)===p.id?"selected":""}>${esc(p.display_name)} (${ROLES[p.role]})</option>`).join("");
  const dlValue=task?.deadline||prefill.deadline;
  $("tDeadline").value=dlValue?new Date(dlValue).toISOString().slice(0,16):"";
  renderTaskModalMeta(task);
  $("deleteTaskBtn").style.display=task&&(me.role==="owner"||task.created_by===me.id)?"":"none";
  $("revisionForm").classList.add("hidden");$("revNote").value="";$("revError").textContent="";
  renderRevisionHistory(task);renderQcPanel(task);renderFinalPanel(task);
  $("taskModal").classList.remove("hidden");
  await renderComments();
}
function renderTaskModalMeta(task=editingTask){
  $("taskModalTitle").textContent=task?t("task_edit"):t("task_new");
  const status=task?.status||$("tStatus").value||"brief";
  $("taskModalMeta").innerHTML=
    `<span class="in-list">${esc(t("in_list",{list:statusLabel(status)}))}</span>`;
  $("taskModalLabels").innerHTML=
    `${task?.client_name?`<span class="label-chip" style="background:${hashColour(task.client_name)}">${esc(task.client_name)}</span>`:""}
     <span class="label-chip pri-chip pri-${esc(task?.priority||"normal")}">${esc(priLabel(task?.priority))}</span>`;
  const creatorEl=$("taskModalCreator");
  if(creatorEl)creatorEl.innerHTML=task?.created_by
    ?`<span class="member-line">${avatarHtml(task.created_by)} ${esc(nameOf(task.created_by))}
       <span class="role-pill">${esc(ROLES[roleOf(task.created_by)]||"")}</span></span>
       ${task.client_name?`<div class="muted small">${esc(task.client_name)}</div>`:""}
       ${calendarEntryForTask(task)?`<div class="muted small">${esc(t("task_calendar_date",{date:calendarEntryForTask(task).entry_date}))}</div>`:""}`
    :`<span class="muted small">—</span>`;
  $("taskModalMember").innerHTML=task?.assignee_id
    ?`<span class="member-line">${avatarHtml(task.assignee_id)} ${esc(nameOf(task.assignee_id))}</span>`
    :`<span class="muted small">${t("unassigned")}</span>`;
  $("taskModalDue").innerHTML=task?.deadline
    ?dueBadge(task)+` <span class="muted small">${fmtDT(task.deadline)}</span>`
    :`<span class="muted small">—</span>`;
}
async function renderComments(){
  let list=[];
  if(editingTask){
    if(DEMO)list=demoDB().comments.filter(c=>c.task_id===editingTask.id);
    else{const{data}=await sb.from("task_comments").select("*")
      .eq("task_id",editingTask.id).order("created_at");list=data||[];}
  }
  if(editingTask)comments=[...comments.filter(c=>c.task_id!==editingTask.id),...list];
  $("taskComments").innerHTML=list.map(c=>
    `<div class="act"><b>${esc(nameOf(c.author_id))}</b> ${esc(c.body)}<br><small>${fmtDT(c.created_at)}</small></div>`
    ).join("")||"<p class='muted small'>"+t("no_comments")+"</p>";
}
async function saveTask(){
  const payload={title:$("tTitle").value.trim(),client_name:$("tClient").value.trim(),
    visual_caption:$("tVisualCaption").value.trim(),
    content_directions:$("tContentDirections").value.trim(),
    status:$("tStatus").value,priority:$("tPriority").value,
    assignee_id:$("tAssignee").value||null,
    deadline:$("tDeadline").value?new Date($("tDeadline").value).toISOString():null,
    attachment_url:$("tLink").value.trim(),
    client_id:pendingTaskLink.client_id
      ||(clients.find(c=>c.name.toLowerCase()
        ===$("tClient").value.trim().toLowerCase())||{}).id||null,
    calendar_entry_id:pendingTaskLink.calendar_entry_id||null};
  if(!payload.title){toast(t("title_required"));return;}
  if(payload.status==="approve"&&editingTask&&editingTask.qc_status!=="passed"){
    if(!isHead()){toast(t("qc_required"));return;}
    payload.qc_status="passed";payload.qc_by=me.id;payload.qc_at=nowISO();
    payload.qc_checklist=Object.fromEntries(QC_CHECKS.map(k=>[k,true]));}
  const ok=editingTask
    ?await updateTaskFields(editingTask,payload,"Task ပြင်: "+payload.title)
    :!!await createTask(payload);
  if(!ok)return;
  $("taskModal").classList.add("hidden");toast(t("saved"));await loadAll();
}

/* ---------------- ATTENDANCE ---------------- */
function hoursBetween(a,b){if(!a||!b)return"—";
  const h=(new Date(b)-new Date(a))/36e5;return t("hours",{h:h.toFixed(1)});}
function fmtDist(m){if(m==null||isNaN(m))return"—";
  return m<1000?Math.round(m)+" m":(m/1000).toFixed(2)+" km";}
function renderAttendance(){
  const today=yangonDate();
  const mine=attendance.find(a=>a.user_id===me.id&&a.work_date===today);
  $("attStatus").innerHTML=mine&&mine.check_in
    ?`${t("att_in",{time:"<b>"+fmtDT(mine.check_in)+"</b>"})} ${mine.is_late?'<span class="late">'+t("att_late")+'</span>':'<span class="ok">'+t("att_ontime")+'</span>'}
      ${mine.check_in_distance_m!=null?" · "+t("att_from_office",{dist:fmtDist(Number(mine.check_in_distance_m))}):""}
      ${mine.check_out?" · "+t("att_out",{time:"<b>"+fmtDT(mine.check_out)+"</b>"})+" · "+hoursBetween(mine.check_in,mine.check_out)+(mine.check_out_outside?' <span class="late">('+t("att_outside_out")+')</span>':""):""}`
    :t("att_not_in",{time:CFG.WORK_START_TIME||"09:00"});
  // geofence status
  const geo=$("geoStatus"),dist=myDistanceM(),inside=insideOffice();
  geo.className="geo-status "+(inside?"inside":(myPos&&officeReady()?"outside":"muted"));
  if(!officeReady()) geo.textContent=t("geo_no_office");
  else if(geoBusy) geo.textContent=t("geo_checking");
  else if(geoError) geo.textContent=geoError;
  else if(!myPos) geo.textContent=t("geo_prompt",{radius:officeRadius()});
  else geo.innerHTML=(inside?t("geo_inside",{dist:"<b>"+fmtDist(dist)+"</b>",radius:officeRadius(),acc:myPos.accuracy})
                             :t("geo_outside",{dist:"<b>"+fmtDist(dist)+"</b>",radius:officeRadius()}))
                     +(DEMO?" · DEMO":"");
  // Check-in only inside the geofence with a known location.
  $("checkInBtn").disabled=!!(mine&&mine.check_in)||geoBusy||!inside;
  // Check-out anywhere (client meetings), flagged when outside — see README.
  $("checkOutBtn").disabled=!(mine&&mine.check_in&&!mine.check_out)||geoBusy;
  $("refreshGeoBtn").disabled=geoBusy;
  // office settings form (Owner/HR) — don't overwrite while typing
  if(!officeFormDirty){
    $("officeLat").value=officeSettings?.latitude??"";
    $("officeLng").value=officeSettings?.longitude??"";
    $("officeRadius").value=officeRadius();
  }
  $("officeSettingsStatus").textContent=officeReady()
    ?t("office_pin",{lat:Number(officeSettings.latitude).toFixed(6),
        lng:Number(officeSettings.longitude).toFixed(6),radius:officeRadius()})+(DEMO?" (DEMO)":"")
    :t("office_no_pin");
  const canSeeAll=["owner","hr"].includes(me.role);
  $("attListTitle").textContent=canSeeAll?t("att_list_team"):t("att_list_mine");
  const rows=attendance.filter(a=>canSeeAll?a.work_date===today:a.user_id===me.id).slice(0,60);
  $("attList").innerHTML=rows.length?`<table class="data-table"><thead><tr><th scope="col">${t("th_person")}</th><th scope="col">${t("th_day")}</th><th scope="col">${t("th_in")}</th><th scope="col">${t("th_out")}</th><th scope="col">${t("th_duration")}</th><th scope="col">${t("th_location")}</th><th scope="col"><span class="sr-only">${t("th_active")}</span></th></tr></thead><tbody>${
    rows.map(a=>`<tr><td><span class="table-person">${avatarHtml(a.user_id)}<strong>${esc(nameOf(a.user_id))}</strong></span></td><td>${a.work_date}</td>
      <td>${fmtDT(a.check_in)}</td><td>${fmtDT(a.check_out)}</td>
      <td>${hoursBetween(a.check_in,a.check_out)}</td>
      <td>${a.check_in_distance_m!=null?fmtDist(Number(a.check_in_distance_m)):"—"}${a.check_out_outside?'<br><span class="late">'+t("outside_out_short")+'</span>':""}</td>
      <td>${a.is_late?'<span class="status-pill is-late">'+t("att_late")+'</span>':'<span class="status-pill is-ok">'+t("att_ontime")+'</span>'}</td></tr>`).join("")}</tbody></table>`
    :emptyState(t("no_records"),"activity");
}
async function checkInOut(kind){
  const today=yangonDate(),isLate=yangonTime().slice(0,5)>(CFG.WORK_START_TIME||"09:00");
  if(kind==="in"){
    await refreshLocation(); // fresh fix at the tap moment
    if(!officeReady()){toast(t("no_office_yet"));return;}
    if(!myPos){toast(t("no_location_checkin"));return;}
    if(!insideOffice()){toast(t("outside_checkin",{dist:fmtDist(myDistanceM())}));return;}
  }else{
    // check-out: try for a fix, but never block leaving
    try{myPos=await getPosition();geoError="";}catch(e){myPos=null;geoError=e.message;}
  }
  const dist=myDistanceM();
  if(DEMO){const d=demoDB();let row=d.attendance.find(a=>a.user_id===me.id&&a.work_date===today);
    if(kind==="in"){
      if(row&&row.check_in){toast(t("already_in"));return;}
      if(!row){row={id:uid(),user_id:me.id,work_date:today,check_in:null,check_out:null,is_late:false};d.attendance.unshift(row);}
      Object.assign(row,{check_in:nowISO(),is_late:isLate,
        check_in_lat:myPos.lat,check_in_lng:myPos.lng,
        check_in_distance_m:Math.round(dist),check_in_accuracy_m:myPos.accuracy});
    }else{
      if(!row||!row.check_in||row.check_out){toast(t("nothing_checkout"));return;}
      Object.assign(row,{check_out:nowISO(),
        check_out_lat:myPos?.lat??null,check_out_lng:myPos?.lng??null,
        check_out_distance_m:dist==null?null:Math.round(dist),
        check_out_accuracy_m:myPos?.accuracy??null,
        check_out_outside:!insideOffice()});
    }
    demoSave(d);
    addNotification({type:"attendance",
      title_key:kind==="in"?"notif_check_in":"notif_check_out",
      title_vars:{name:me.display_name},view:"attendance"});
    await logActivity(kind==="in"?"check_in":"check_out",
      kind==="in"?("Check-in ဝင်ပြီ"+(isLate?" (Late)":"")+` · ရုံးကနေ ${fmtDist(dist)} (DEMO)`)
                 :("Check-out ထွက်ပြီ"+(insideOffice()?"":" (ရုံးအပြင်)")));
  }else{
    // Real mode: server RPC re-validates the geofence — the button state
    // above is UX only, the database is the enforcement.
    const {error}=await sb.rpc(kind==="in"?"check_in":"check_out",{
      p_lat:myPos?.lat??null,p_lng:myPos?.lng??null,p_accuracy:myPos?.accuracy??null});
    if(error){toast(t("save_failed",{msg:error.message}));await loadAll();return;}
    // activity log row is written by the RPC itself
  }
  toast(kind==="in"?t("checked_in_toast"):t("checked_out_toast"));
  const attBtn=$(kind==="in"?"checkInBtn":"checkOutBtn");
  if(attBtn&&!reducedMotion()){attBtn.classList.remove("success-pulse");
    void attBtn.offsetWidth;attBtn.classList.add("success-pulse");}
  await loadAll();
  /* Virtual office: walk in to the desk / walk out through the door. */
  await setRoomMode(kind==="in"?"desk":"out",{force:true,fromAttendance:true});
}
async function saveOfficeSettings(lat,lng,radius){
  radius=Math.min(5000,Math.max(20,Number(radius)||200));
  if(!(lat>=-90&&lat<=90&&lng>=-180&&lng<=180)){toast(t("bad_coords"));return false;}
  if(DEMO){const d=demoDB();
    d.office_settings={id:1,latitude:lat,longitude:lng,radius_m:radius,updated_by:me.id};
    demoSave(d);
  }else{
    const {error}=await sb.from("office_settings").upsert(
      {id:1,latitude:lat,longitude:lng,radius_m:radius,updated_by:me.id,updated_at:nowISO()});
    if(error){toast(t("save_failed",{msg:error.message}));return false;}
  }
  officeFormDirty=false;
  await logActivity("office_settings",`ရုံး location သတ်မှတ် (radius ${radius} m)`);
  toast(t("office_saved"));await loadAll();await refreshLocation();
  return true;
}

/* ---------------- ACTIVITY / CHAT / TEAM / SCORES ---------------- */
function renderActivity(){
  const sel=$("actPerson"),cur=sel.value;
  sel.innerHTML=`<option value="">${t("act_all_people")}</option>`+profiles.map(p=>
    `<option value="${p.id}">${esc(p.display_name)}</option>`).join("");
  sel.value=cur;
  const client=($("actClient").value||"").toLowerCase(),date=$("actDate").value;
  const list=activity.filter(a=>(!sel.value||a.actor_id===sel.value)
    &&(!client||(a.client_name||"").toLowerCase().includes(client))
    &&(!date||yangonDate(new Date(a.created_at))===date));
  $("activityList").innerHTML=list.map(actHtml).join("")||emptyState(t("no_activity_filter"),"activity");
}
/* ---- chat images / stickers / memes ---- */
function messageImages(m){
  if(Array.isArray(m.image_urls)&&m.image_urls.length)return m.image_urls.filter(Boolean);
  return m.image_url?[m.image_url]:[];
}
function messageKind(m){
  if(m.kind)return m.kind;
  if(m.sticker_id)return "sticker";
  if(messageImages(m).length)return "image";
  return "text";
}
function messagePreview(m){
  const kind=messageKind(m),caption=String(m.body||"").trim();
  if(kind==="sticker")return t("chat_sticker");
  if(kind==="meme")return t("chat_meme")+(caption?" · "+caption:"");
  if(messageImages(m).length)return t("chat_photo")+(caption?" · "+caption:"");
  return caption;
}
function chatNotifBody(m,senderName){
  const kind=messageKind(m),caption=String(m.body||"").trim();
  if(kind==="sticker")return t("chat_sent_sticker",{name:senderName});
  if(kind==="meme")return caption||t("chat_sent_meme",{name:senderName});
  const imgs=messageImages(m);
  if(imgs.length)return caption||(imgs.length>1
    ?t("chat_sent_photos",{name:senderName,n:imgs.length})
    :t("chat_sent_photo",{name:senderName}));
  return senderName+": "+caption;
}
function computeChannelPreviews(all){
  const out={};
  (all||[]).forEach(m=>{
    if(!out[m.channel_id]
       ||String(m.created_at)>String(out[m.channel_id].created_at))
      out[m.channel_id]=m;});
  return out;
}
/* Original sticker pack — inline SVG art, no external/copyrighted images. */
const STICKERS=[
  {id:"laugh",bg:"#ffe066",kw:"laugh haha funny ရယ် ဟား"},
  {id:"wow",bg:"#a5d8ff",kw:"wow amazing ဝါး အံ့ဩ"},
  {id:"facepalm",bg:"#ffc9c9",kw:"facepalm oops mistake မှား"},
  {id:"thumbsup",bg:"#b2f2bb",kw:"thumbs up good ok like ကောင်း"},
  {id:"clap",bg:"#ffdeeb",kw:"clap bravo congrats လက်ခုပ်"},
  {id:"fire",bg:"#ffd8a8",kw:"fire hot great မီး"},
  {id:"coffee",bg:"#e7d3b3",kw:"coffee morning ကော်ဖီ"},
  {id:"deadline",bg:"#ffa8a8",kw:"deadline panic hurry urgent အမြန်"},
  {id:"approved",bg:"#c3fae8",kw:"approved stamp yes အတည်ပြု"},
  {id:"revise",bg:"#ffe3e3",kw:"revise again redo ပြင်"},
  {id:"qcpass",bg:"#d3f9d8",kw:"qc pass quality စစ်"},
  {id:"posted",bg:"#d0ebff",kw:"posted live publish တင်"},
  {id:"meeting",bg:"#e5dbff",kw:"meeting call အစည်းအဝေး"},
  {id:"sleepy",bg:"#dbe4ff",kw:"sleepy tired sleep အိပ်"},
  {id:"genius",bg:"#fff3bf",kw:"genius idea smart အကြံ"},
  {id:"oops",bg:"#f3d9fa",kw:"oops sorry mistake မှား"},
  {id:"celebrate",bg:"#ffe8cc",kw:"celebrate party win အောင်ပွဲ"},
  {id:"heart",bg:"#ffc9c9",kw:"heart love like ချစ် ကြိုက်"},
  {id:"ok",bg:"#c5f6fa",kw:"ok okay fine အိုကေ"},
  {id:"thinking",bg:"#e7f5ff",kw:"thinking hmm စဉ်းစား"},
  {id:"shocked",bg:"#fff0f6",kw:"shocked surprise အံ့ဩ လန့်"},
  {id:"party",bg:"#f8d7ff",kw:"party fun celebrate ပျော်"},
  {id:"strong",bg:"#d8f5a2",kw:"strong we got this fight အားတင်း"},
  {id:"money",bg:"#fff3bf",kw:"money payday salary လစာ ပိုက်ဆံ"}];
function stickerSvg(id){
  const s=STICKERS.find(x=>x.id===id)||STICKERS[0];
  const eyes={
    happy:'<path d="M38 58q6-7 12 0M70 58q6-7 12 0" stroke="#333" stroke-width="4" fill="none" stroke-linecap="round"/>',
    dots:'<circle cx="44" cy="56" r="4" fill="#333"/><circle cx="76" cy="56" r="4" fill="#333"/>',
    wide:'<circle cx="44" cy="56" r="8" fill="#fff"/><circle cx="76" cy="56" r="8" fill="#fff"/><circle cx="44" cy="57" r="3.5" fill="#333"/><circle cx="76" cy="57" r="3.5" fill="#333"/>',
    closed:'<path d="M37 57h14M69 57h14" stroke="#333" stroke-width="4" stroke-linecap="round"/>',
    hearts:'<path d="M44 62c-7-6-12-2-12 3 0 6 7 9 12 13 5-4 12-7 12-13 0-5-5-9-12-3zM76 62c-7-6-12-2-12 3 0 6 7 9 12 13 5-4 12-7 12-13 0-5-5-9-12-3z" fill="#e03131" transform="translate(0,-14) scale(.92)"/>',
    side:'<circle cx="48" cy="56" r="4" fill="#333"/><circle cx="80" cy="56" r="4" fill="#333"/>'};
  const mouths={
    laugh:'<ellipse cx="60" cy="78" rx="15" ry="11" fill="#7a2e1d"/><path d="M48 82q12 8 24 0" stroke="#ff8787" stroke-width="5" fill="none" stroke-linecap="round"/>',
    o:'<circle cx="60" cy="80" r="8" fill="#7a2e1d"/>',
    smile:'<path d="M45 74q15 13 30 0" stroke="#333" stroke-width="4.5" fill="none" stroke-linecap="round"/>',
    flat:'<path d="M48 80h24" stroke="#333" stroke-width="4.5" stroke-linecap="round"/>',
    grin:'<rect x="44" y="72" width="32" height="13" rx="6" fill="#fff" stroke="#333" stroke-width="3"/><path d="M52 72v13M60 72v13M68 72v13" stroke="#333" stroke-width="2"/>',
    wavy:'<path d="M44 80q8-7 16 0t16 0" stroke="#333" stroke-width="4" fill="none" stroke-linecap="round"/>',
    small:'<circle cx="60" cy="79" r="4.5" fill="#333"/>'};
  const faceMap={laugh:["happy","laugh"],wow:["wide","o"],facepalm:["closed","flat"],
    thumbsup:["happy","grin"],clap:["happy","laugh"],fire:["dots","grin"],
    coffee:["closed","smile"],deadline:["wide","wavy"],approved:["happy","grin"],
    revise:["side","wavy"],qcpass:["happy","smile"],posted:["happy","laugh"],
    meeting:["dots","smile"],sleepy:["closed","small"],genius:["side","smile"],
    oops:["wide","small"],celebrate:["happy","laugh"],heart:["hearts","smile"],
    ok:["happy","smile"],thinking:["side","flat"],shocked:["wide","o"],
    party:["happy","laugh"],strong:["dots","grin"],money:["happy","grin"]};
  const extras={
    thumbsup:'<g transform="translate(84,66)"><rect x="4" y="14" width="20" height="24" rx="7" fill="#ffd9a0" stroke="#333" stroke-width="3"/><path d="M12 14V4a6 6 0 0 1 12 1v9" fill="#ffd9a0" stroke="#333" stroke-width="3"/></g>',
    clap:'<circle cx="18" cy="72" r="13" fill="#ffd9a0" stroke="#333" stroke-width="3"/><circle cx="102" cy="72" r="13" fill="#ffd9a0" stroke="#333" stroke-width="3"/><path d="M14 44l-5-9M26 42l-1-11M106 44l5-9M94 42l1-11" stroke="#f08c00" stroke-width="4" stroke-linecap="round"/>',
    fire:'<path d="M60 2c4 14 18 18 18 34a18 18 0 1 1-36 0c0-10 6-14 9-22 3 5 5 7 9 8-2-7-1-13 0-20z" fill="#f76707"/><path d="M60 22c3 7 9 9 9 16a9 9 0 1 1-18 0c0-6 5-9 9-16z" fill="#ffd43b"/>',
    coffee:'<g transform="translate(78,74)"><path d="M2 6h30l-4 30H6z" fill="#fff" stroke="#333" stroke-width="3"/><path d="M32 12h6a7 7 0 0 1 0 14h-8" fill="none" stroke="#333" stroke-width="3"/><path d="M12-4q4-6 0-11M23-4q4-6 0-11" stroke="#868e96" stroke-width="3" fill="none" stroke-linecap="round"/></g>',
    deadline:'<circle cx="94" cy="30" r="21" fill="#fff" stroke="#e03131" stroke-width="5"/><path d="M94 18v12l9 6" stroke="#e03131" stroke-width="4" fill="none" stroke-linecap="round"/>',
    approved:'<g transform="rotate(-14 60 96)"><rect x="16" y="84" width="88" height="24" rx="5" fill="none" stroke="#0ca678" stroke-width="4"/><text x="60" y="101" text-anchor="middle" font-size="14" font-weight="900" fill="#0ca678" font-family="Arial">APPROVED</text></g>',
    revise:'<path d="M96 22a26 26 0 1 1-8 20" fill="none" stroke="#e03131" stroke-width="6" stroke-linecap="round"/><path d="M98 8v16H82" fill="none" stroke="#e03131" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"/>',
    qcpass:'<circle cx="94" cy="92" r="19" fill="#2f9e44"/><path d="m84 92 7 7 14-15" stroke="#fff" stroke-width="5" fill="none" stroke-linecap="round" stroke-linejoin="round"/>',
    posted:'<path d="M14 30 108 8 76 104 60 66z" fill="#4dabf7" stroke="#1971c2" stroke-width="3" stroke-linejoin="round"/><path d="M60 66 108 8" stroke="#1971c2" stroke-width="3"/>',
    meeting:'<path d="M70 8h38v26H84l-10 10V34h-4z" fill="#fff" stroke="#7048e8" stroke-width="3.5" stroke-linejoin="round"/><circle cx="82" cy="21" r="3" fill="#7048e8"/><circle cx="90" cy="21" r="3" fill="#7048e8"/><circle cx="98" cy="21" r="3" fill="#7048e8"/>',
    sleepy:'<text x="88" y="34" font-size="26" font-weight="900" fill="#4263eb" font-family="Arial">Z</text><text x="102" y="18" font-size="17" font-weight="900" fill="#748ffc" font-family="Arial">z</text>',
    genius:'<circle cx="94" cy="26" r="15" fill="#ffe066" stroke="#f08c00" stroke-width="3.5"/><path d="M88 42h12M90 48h8" stroke="#f08c00" stroke-width="4" stroke-linecap="round"/><path d="M94 2v6M72 8l4 5M116 8l-4 5" stroke="#f08c00" stroke-width="3.5" stroke-linecap="round"/>',
    celebrate:'<g><rect x="12" y="16" width="8" height="14" rx="2" fill="#e64980" transform="rotate(-24 16 23)"/><rect x="98" y="14" width="8" height="14" rx="2" fill="#4dabf7" transform="rotate(24 102 21)"/><circle cx="24" cy="44" r="4" fill="#fab005"/><circle cx="100" cy="50" r="4" fill="#51cf66"/><rect x="52" y="4" width="8" height="14" rx="2" fill="#9775fa" transform="rotate(12 56 11)"/></g>',
    heart:'<path d="M94 44c-10-11-28-3-28 10 0 12 15 18 28 28 13-10 28-16 28-28 0-13-18-21-28-10z" fill="#fa5252" transform="translate(-14,-16) scale(.9)"/>',
    ok:'<circle cx="94" cy="84" r="17" fill="none" stroke="#0ca678" stroke-width="6"/><path d="M104 70q10-12 4-22M108 74q13-8 10-20" stroke="#ffd9a0" stroke-width="8" fill="none" stroke-linecap="round"/>',
    thinking:'<text x="92" y="38" font-size="34" font-weight="900" fill="#1971c2" font-family="Arial">?</text>',
    shocked:'<path d="M16 30l-8-8M104 30l8-8M60 12V2" stroke="#e64980" stroke-width="5" stroke-linecap="round"/>',
    party:'<path d="M60 0 82 38H38z" fill="#9775fa"/><path d="M47 22h26M53 11h14" stroke="#ffd43b" stroke-width="5"/><circle cx="60" cy="2" r="6" fill="#ff8787"/>',
    strong:'<path d="M92 104V70a14 14 0 1 1 20-10" fill="none" stroke="#ffd9a0" stroke-width="17" stroke-linecap="round"/><circle cx="104" cy="52" r="13" fill="#ffd9a0" stroke="#333" stroke-width="3"/>',
    money:'<circle cx="92" cy="88" r="22" fill="#ffd43b" stroke="#f08c00" stroke-width="4"/><text x="92" y="97" text-anchor="middle" font-size="22" font-weight="900" fill="#e67700" font-family="Arial">$</text>',
    facepalm:'<ellipse cx="60" cy="58" rx="25" ry="31" fill="#ffd9a0" stroke="#333" stroke-width="3" transform="rotate(-8 60 58)"/><path d="M46 34v34M58 30v40M70 32v38" stroke="#e0a878" stroke-width="3.5" stroke-linecap="round"/>'};
  const [eye,mouth]=faceMap[id]||faceMap.laugh;
  return `<svg viewBox="0 0 120 120" role="img" aria-label="${esc(t("sticker_"+s.id))}">
    <circle cx="60" cy="60" r="56" fill="${s.bg}"/>
    <circle cx="60" cy="64" r="36" fill="#ffe3b3"/>
    <circle cx="34" cy="72" r="7" fill="#ffb3b3" opacity=".75"/>
    <circle cx="86" cy="72" r="7" fill="#ffb3b3" opacity=".75"/>
    ${eyes[eye]}${mouths[mouth]}${extras[id]||""}</svg>`;
}
function renderStickerGrid(){
  const grid=$("stickerGrid");if(!grid)return;
  const q=($("memeSearch").value||"").trim().toLowerCase();
  const list=STICKERS.filter(s=>!q
    ||s.id.includes(q)||s.kw.toLowerCase().includes(q)
    ||t("sticker_"+s.id).toLowerCase().includes(q));
  grid.innerHTML=list.length?list.map(s=>
    `<button type="button" class="sticker-cell" data-sticker="${s.id}" title="${esc(t("sticker_"+s.id))}">
      <span class="sticker-art">${stickerSvg(s.id)}</span>
      <span class="sticker-label">${esc(t("sticker_"+s.id))}</span></button>`).join("")
    :`<p class="muted meme-empty">${esc(t("meme_no_results"))}</p>`;
  grid.querySelectorAll("[data-sticker]").forEach(b=>
    b.onclick=()=>sendSticker(b.dataset.sticker));
}
async function sendSticker(stickerId){
  if(!currentChannel||chatSending)return;
  chatSending=true;
  const ok=await postMessage(currentChannel,"",[],{sticker_id:stickerId,kind:"sticker"});
  chatSending=false;
  if(ok){$("memePicker").classList.add("hidden");await loadAll();}
}
/* Meme Maker — original gradient templates drawn on canvas. */
const MEME_TEMPLATES=[
  {id:"sunset",name:"Sunset",from:"#ff922b",to:"#e64980",face:"laugh"},
  {id:"deadline",name:"Deadline",from:"#e03131",to:"#862e9c",face:"deadline"},
  {id:"coffee",name:"Coffee",from:"#a9744f",to:"#5c3d2e",face:"coffee"},
  {id:"celebrate",name:"Celebrate",from:"#7048e8",to:"#1098ad",face:"celebrate"},
  {id:"meeting",name:"Meeting",from:"#1971c2",to:"#6741d9",face:"meeting"},
  {id:"approved",name:"Approved",from:"#0ca678",to:"#1971c2",face:"approved"},
  {id:"party",name:"Party",from:"#e64980",to:"#f08c00",face:"party"},
  {id:"night",name:"Night Owl",from:"#1b2a6b",to:"#7048e8",face:"sleepy"}];
function renderMemeTemplates(){
  const wrap=$("memeTemplates");if(!wrap)return;
  wrap.innerHTML=MEME_TEMPLATES.map(x=>
    `<button type="button" class="meme-template ${memeTemplate===x.id?"active":""}"
      data-meme-template="${x.id}"
      style="background:linear-gradient(135deg,${x.from},${x.to})">${esc(x.name)}</button>`).join("");
  wrap.querySelectorAll("[data-meme-template]").forEach(b=>b.onclick=()=>{
    memeTemplate=b.dataset.memeTemplate;memeBgImage=null;
    renderMemeTemplates();drawMeme();});
}
function drawMemeFace(ctx,cx,cy,r,face){
  ctx.save();
  ctx.fillStyle="#ffe3b3";ctx.beginPath();ctx.arc(cx,cy,r,0,7);ctx.fill();
  ctx.fillStyle="#333";
  const ex=r*.38,ey=cy-r*.12;
  if(face==="sleepy"||face==="coffee"){
    ctx.strokeStyle="#333";ctx.lineWidth=r*.09;ctx.lineCap="round";
    [-ex,ex].forEach(dx=>{ctx.beginPath();
      ctx.moveTo(cx+dx-r*.18,ey);ctx.lineTo(cx+dx+r*.18,ey);ctx.stroke();});
  }else{
    [-ex,ex].forEach(dx=>{ctx.beginPath();
      ctx.arc(cx+dx,ey,face==="deadline"?r*.15:r*.1,0,7);ctx.fill();});
  }
  ctx.strokeStyle="#333";ctx.lineWidth=r*.1;ctx.lineCap="round";
  ctx.beginPath();
  if(face==="deadline")ctx.arc(cx,cy+r*.62,r*.3,Math.PI*1.15,Math.PI*1.85);
  else ctx.arc(cx,cy+r*.22,r*.42,Math.PI*.15,Math.PI*.85);
  ctx.stroke();
  ctx.fillStyle="rgba(255,140,140,.65)";
  [-r*.62,r*.62].forEach(dx=>{ctx.beginPath();
    ctx.arc(cx+dx,cy+r*.28,r*.16,0,7);ctx.fill();});
  ctx.restore();
}
function drawMeme(){
  const canvas=$("memeCanvas");if(!canvas)return;
  const ctx=canvas.getContext&&canvas.getContext("2d");
  if(!ctx)return;
  const W=canvas.width,H=canvas.height;
  if(memeBgImage){
    const scale=Math.max(W/memeBgImage.width,H/memeBgImage.height);
    const w=memeBgImage.width*scale,h=memeBgImage.height*scale;
    ctx.drawImage(memeBgImage,(W-w)/2,(H-h)/2,w,h);
  }else{
    const tpl=MEME_TEMPLATES.find(x=>x.id===memeTemplate)||MEME_TEMPLATES[0];
    const grad=ctx.createLinearGradient(0,0,W,H);
    grad.addColorStop(0,tpl.from);grad.addColorStop(1,tpl.to);
    ctx.fillStyle=grad;ctx.fillRect(0,0,W,H);
    ctx.fillStyle="rgba(255,255,255,.16)";
    [[90,110,70],[560,90,46],[540,540,86],[80,560,54],[320,70,30]].forEach(([x,y,r])=>{
      ctx.beginPath();ctx.arc(x,y,r,0,7);ctx.fill();});
    if(tpl.id==="celebrate"||tpl.id==="party"){
      const cols=["#ffe066","#ff8787","#69db7c","#4dabf7","#f8d7ff"];
      for(let i=0;i<60;i++){ctx.save();
        ctx.translate((i*97)%W,(i*61)%H);ctx.rotate(i);
        ctx.fillStyle=cols[i%cols.length];ctx.fillRect(-5,-11,10,22);ctx.restore();}
    }
    if(tpl.id==="deadline"){
      ctx.fillStyle="#fff";ctx.beginPath();ctx.arc(530,118,58,0,7);ctx.fill();
      ctx.strokeStyle="#e03131";ctx.lineWidth=10;ctx.stroke();
      ctx.beginPath();ctx.moveTo(530,118);ctx.lineTo(530,78);
      ctx.moveTo(530,118);ctx.lineTo(562,136);ctx.stroke();
    }
    if(tpl.id==="approved"){
      ctx.save();ctx.translate(W/2,512);ctx.rotate(-.12);
      ctx.strokeStyle="#fff";ctx.lineWidth=8;ctx.strokeRect(-190,-42,380,84);
      ctx.fillStyle="#fff";ctx.font="900 54px Arial";ctx.textAlign="center";
      ctx.fillText("APPROVED",0,19);ctx.restore();
    }
    drawMemeFace(ctx,W/2,H/2-10,132,tpl.face);
  }
  drawMemeText(ctx,$("memeTopText").value.trim(),true);
  drawMemeText(ctx,$("memeBottomText").value.trim(),false);
}
function drawMemeText(ctx,text,isTop){
  if(!text)return;
  const W=640,maxW=W-48;
  let size=64,lines=[];
  while(size>20){
    ctx.font=`900 ${size}px Impact,"Arial Black",Arial,sans-serif`;
    lines=[];let line="";
    text.toUpperCase().split(/\s+/).forEach(word=>{
      const trial=line?line+" "+word:word;
      if(ctx.measureText(trial).width>maxW&&line){lines.push(line);line=word;}
      else line=trial;});
    if(line)lines.push(line);
    if(lines.length<=3&&lines.every(l=>ctx.measureText(l).width<=maxW))break;
    size-=4;
  }
  ctx.font=`900 ${size}px Impact,"Arial Black",Arial,sans-serif`;
  ctx.textAlign="center";ctx.lineJoin="round";
  ctx.strokeStyle="#000";ctx.lineWidth=Math.max(5,size/7);ctx.fillStyle="#fff";
  const lh=size*1.08;
  lines.slice(0,3).forEach((line,i)=>{
    const y=isTop?26+size+i*lh:640-26-(lines.length-1-i)*lh;
    ctx.strokeText(line,W/2,y);ctx.fillText(line,W/2,y);});
}
async function sendMeme(){
  if(!currentChannel||chatSending)return;
  drawMeme();
  const canvas=$("memeCanvas");
  let dataUrl="";
  try{dataUrl=canvas.toDataURL("image/jpeg",0.85);}
  catch(e){toast(t("err_image_read"));return;}
  if(!dataUrl||dataUrl.length<100){toast(t("err_image_read"));return;}
  chatSending=true;$("memeSendBtn").disabled=true;
  const ok=await sendChatImages($("memeCaption").value.trim(),
    [{dataUrl,name:"meme.jpg",type:"image/jpeg"}],"meme");
  chatSending=false;$("memeSendBtn").disabled=false;
  if(ok){$("memeCaption").value="";
    $("memePicker").classList.add("hidden");await loadAll();}
}
function openMemePicker(tab){
  $("memePicker").classList.remove("hidden");
  switchMemeTab(tab||"stickers");
  renderStickerGrid();renderMemeTemplates();drawMeme();
}
function switchMemeTab(tab){
  const maker=tab==="maker";
  $("memeTabStickers").classList.toggle("active",!maker);
  $("memeTabMaker").classList.toggle("active",maker);
  $("memeStickersPane").classList.toggle("hidden",maker);
  $("memeMakerPane").classList.toggle("hidden",!maker);
  if(maker)drawMeme();
}
/* Image attach: picker, drag & drop, paste. Max 4, 10 MB each,
   downscaled to 1280px JPEG (small PNGs kept as-is for transparency). */
async function processChatImage(file){
  if(!file||!/^image\//.test(file.type||""))
    throw new Error(t("err_image_type"));
  if(file.size>10*1024*1024)throw new Error(t("err_image_size"));
  const dataUrl=await new Promise((resolve,reject)=>{
    const r=new FileReader();
    r.onload=()=>resolve(r.result);
    r.onerror=()=>reject(new Error(t("err_image_read")));
    r.readAsDataURL(file);});
  if(file.type==="image/png"&&file.size<150*1024)
    return {id:uid(),dataUrl,name:file.name||"photo.png",type:"image/png"};
  try{
    const img=await Promise.race([
      new Promise((resolve,reject)=>{
        const i=new Image();i.onload=()=>resolve(i);
        i.onerror=()=>reject(new Error(t("err_image_read")));i.src=dataUrl;}),
      new Promise((_,reject)=>setTimeout(
        ()=>reject(new Error(t("err_image_read"))),5000))]);
    const scale=Math.min(1,1280/Math.max(img.width,img.height));
    const canvas=document.createElement("canvas");
    canvas.width=Math.max(1,Math.round(img.width*scale));
    canvas.height=Math.max(1,Math.round(img.height*scale));
    const ctx=canvas.getContext("2d");
    if(!ctx)throw new Error(t("err_image_read"));
    ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);
    ctx.drawImage(img,0,0,canvas.width,canvas.height);
    return {id:uid(),dataUrl:canvas.toDataURL("image/jpeg",0.82),
      name:(file.name||"photo").replace(/\.[^.]+$/,"")+".jpg",type:"image/jpeg"};
  }catch(e){
    if(String(dataUrl).length<700000)
      return {id:uid(),dataUrl,name:file.name||"photo.jpg",type:file.type};
    throw e;
  }
}
async function addChatImageFiles(files){
  const list=[...(files||[])];if(!list.length)return;
  const room=4-pendingChatImages.length;
  if(room<=0){toast(t("err_image_count"));return;}
  if(list.length>room)toast(t("err_image_count"));
  for(const file of list.slice(0,room)){
    try{pendingChatImages.push(await processChatImage(file));}
    catch(e){toast(e.message||t("err_image_read"));}
  }
  renderChatImagePreview();
  $("msgInput").focus();
}
function renderChatImagePreview(){
  const wrap=$("chatImagePreview");if(!wrap)return;
  wrap.classList.toggle("hidden",!pendingChatImages.length);
  wrap.innerHTML=pendingChatImages.map(img=>
    `<span class="chat-thumb"><img src="${esc(img.dataUrl)}" alt="">
      <button type="button" data-remove-img="${img.id}"
        aria-label="${esc(t("remove_image"))}" title="${esc(t("remove_image"))}">✕</button>
    </span>`).join("");
  wrap.querySelectorAll("[data-remove-img]").forEach(b=>b.onclick=()=>{
    pendingChatImages=pendingChatImages.filter(x=>x.id!==b.dataset.removeImg);
    renderChatImagePreview();});
}
function dataUrlToBlob(dataUrl){
  const [head,b64]=String(dataUrl).split(",");
  const type=(head.match(/data:([^;]+)/)||[])[1]||"image/jpeg";
  const bin=atob(b64||""),bytes=new Uint8Array(bin.length);
  for(let i=0;i<bin.length;i++)bytes[i]=bin.charCodeAt(i);
  return new Blob([bytes],{type});
}
async function uploadChatImages(channelId,images){
  const urls=[];
  for(const img of images){
    const ext=img.type==="image/png"?"png":"jpg";
    const path=channelId+"/"+uid()+"."+ext;
    const{error}=await sb.storage.from("chat-images")
      .upload(path,dataUrlToBlob(img.dataUrl),
        {contentType:img.type||"image/jpeg",upsert:false});
    if(error)throw error;
    const{data,error:signError}=await sb.storage.from("chat-images")
      .createSignedUrl(path,60*60*24*3650);
    if(signError||!data||!data.signedUrl)throw signError||new Error("sign failed");
    urls.push(data.signedUrl);
  }
  return urls;
}
async function sendChatImages(caption,images,kind){
  let urls;
  if(DEMO)urls=images.map(x=>x.dataUrl);
  else{
    try{urls=await uploadChatImages(currentChannel,images);}
    catch(e){toast(t("err_image_upload",{msg:e.message||e}));return false;}
  }
  return postMessage(currentChannel,caption,urls,{kind:kind||"image"});
}
/* Lightbox */
function openImageLightbox(urls,index,caption){
  lightboxUrls=urls||[];lightboxIndex=index||0;
  $("lightboxCaption").textContent=caption||"";
  renderLightbox();
  $("imageLightbox").classList.remove("hidden");
}
function renderLightbox(){
  const url=lightboxUrls[lightboxIndex]||"";
  $("lightboxImg").src=url;
  $("lightboxOpen").href=url;
  $("lightboxCounter").textContent=lightboxUrls.length>1
    ?t("image_counter",{n:lightboxIndex+1,total:lightboxUrls.length}):"";
  $("lightboxPrev").classList.toggle("hidden",lightboxUrls.length<2);
  $("lightboxNext").classList.toggle("hidden",lightboxUrls.length<2);
  $("lightboxClose").setAttribute("aria-label",t("close_image"));
  $("lightboxPrev").setAttribute("aria-label",t("prev_image"));
  $("lightboxNext").setAttribute("aria-label",t("next_image"));
}
function closeImageLightbox(){$("imageLightbox").classList.add("hidden");}
function stepLightbox(dir){
  if(lightboxUrls.length<2)return;
  lightboxIndex=(lightboxIndex+dir+lightboxUrls.length)%lightboxUrls.length;
  renderLightbox();
}
function renderChat(){
  $("channelList").innerHTML=channels.map(c=>{
    const p=channelPreviews[c.id];
    const unread=notifications.filter(n=>!n.read
      &&(n.type==="chat"||n.type==="meeting")&&n.channel_id===c.id).length;
    const chip=c.kind==="client"?initials(c.name):"#";
    return `<button type="button" data-ch="${c.id}" class="channel-btn ${c.id===currentChannel?"active":""}"
      ${c.id===currentChannel?'aria-current="true"':""}>
      <span class="channel-chip" aria-hidden="true">${esc(chip)}</span>
      <span class="channel-copy">
        <span class="channel-name">${esc(c.name)}${c.kind==="client"?" ·":""}</span>
        ${p?`<small class="channel-preview">${esc(messagePreview(p))}</small>`:""}
      </span>
      ${unread?`<span class="channel-unread" aria-label="${unread}">${unread>99?"99+":unread}</span>`:""}
    </button>`;}).join("");
  $("channelList").querySelectorAll("[data-ch]").forEach(b=>b.onclick=async()=>{
    currentChannel=b.dataset.ch;markChatNotificationsRead(currentChannel);
    await loadAll();});
  const ch=channels.find(c=>c.id===currentChannel);
  $("chatTitle").textContent=ch?"#"+ch.name:"—";
  const attach=$("attachImageBtn"),memeBtn=$("memeBtn");
  if(attach){attach.setAttribute("aria-label",t("attach_photo"));
    attach.title=t("attach_photo");}
  if(memeBtn){memeBtn.setAttribute("aria-label",t("meme_btn"));
    memeBtn.title=t("meme_btn");}
  let previousMessage=null;
  $("messages").innerHTML=messages.map(m=>{
    const grouped=!!previousMessage&&previousMessage.sender_id===m.sender_id
      &&Math.abs(new Date(m.created_at)-new Date(previousMessage.created_at))<=5*60*1000;
    previousMessage=m;
    const groupCls=grouped?"msg-grouped":"msg-group-start";
    const head=grouped
      ?`<small class="msg-meta msg-meta-continued">${fmtDT(m.created_at)}</small>`
      :`<small class="msg-meta">${avatarHtml(m.sender_id)} <strong>${esc(nameOf(m.sender_id))}</strong><span aria-hidden="true">·</span><time>${fmtDT(m.created_at)}</time></small>`;
    if(m.sticker_id&&STICKERS.some(s=>s.id===m.sticker_id))
      return `<div class="msg sticker-msg ${groupCls} ${m.sender_id===me.id?"mine":""}">${head}
        <span class="sticker-art sticker-pop">${stickerSvg(m.sticker_id)}</span>
        <span class="sticker-caption">${esc(t("sticker_"+m.sticker_id))}</span></div>`;
    const imgs=messageImages(m);
    const grid=imgs.length?`<span class="msg-images count-${Math.min(imgs.length,4)}">${
      imgs.map((url,i)=>`<button type="button" class="msg-image"
        data-msg-img="${m.id}" data-img-idx="${i}">
        <img src="${esc(url)}" alt="${esc(t("chat_photo"))}" loading="lazy"></button>`).join("")
      }</span>`:"";
    const caption=m.body?`<span class="msg-caption">${esc(m.body)}</span>`:"";
    return `<div class="msg ${groupCls} ${imgs.length?"has-images":""} ${m.sender_id===me.id?"mine":""}">${head}${grid}${caption}</div>`;
  }).join("");
  $("messages").querySelectorAll("[data-msg-img]").forEach(b=>b.onclick=()=>{
    const m=messages.find(x=>x.id===b.dataset.msgImg);if(!m)return;
    openImageLightbox(messageImages(m),Number(b.dataset.imgIdx)||0,m.body||"");});
  $("messages").scrollTop=$("messages").scrollHeight;
  renderChatImagePreview();
  if(!$("memePicker").classList.contains("hidden"))renderStickerGrid();
}
async function postMessage(channelId,body,imageUrls,opts={}){
  body=String(body||"").trim();
  const imgs=Array.isArray(imageUrls)?imageUrls.filter(Boolean):[];
  if(!channelId||(!body&&!imgs.length&&!opts.sticker_id))return false;
  const kind=opts.kind||(opts.sticker_id?"sticker":imgs.length?"image":"text");
  if(DEMO){
    const row={id:uid(),channel_id:channelId,sender_id:me.id,body,kind,
      image_urls:imgs,image_url:imgs[0]||null,
      sticker_id:opts.sticker_id||null,created_at:nowISO()};
    const d=demoDB();d.messages.push(row);
    if(!demoSave(d)){
      /* Storage full (big photos): keep the message in memory for
         this session instead of losing it, and tell the user. */
      demoMemoryMessages.push(row);
      toast(t("err_image_storage"));
    }
    const ch=channels.find(c=>c.id===channelId);
    const isMeeting=body.includes("meet.jit.si/");
    addNotification({type:isMeeting?"meeting":"chat",
      title_key:isMeeting?"notif_meeting_title":"notif_chat_title",
      title_vars:{channel:ch?ch.name:"general"},
      body:isMeeting?body:chatNotifBody(row,me.display_name),
      view:"chat",channel_id:channelId});}
  else{const{error}=await sb.from("messages")
    .insert({channel_id:channelId,sender_id:me.id,body,kind,
      image_urls:imgs,image_url:imgs[0]||null,
      sticker_id:opts.sticker_id||null});
    if(error){toast(t("send_failed",{msg:error.message}));return false;}}
  return true;
}
async function sendMessage(){
  const body=$("msgInput").value.trim();
  if((!body&&!pendingChatImages.length)||!currentChannel||chatSending)return;
  chatSending=true;$("sendMsgBtn").disabled=true;
  let ok=false;
  if(pendingChatImages.length)
    ok=await sendChatImages(body,[...pendingChatImages],"image");
  else ok=await postMessage(currentChannel,body);
  chatSending=false;$("sendMsgBtn").disabled=false;
  if(ok){$("msgInput").value="";pendingChatImages=[];
    renderChatImagePreview();await loadAll();}
}
/* Jitsi meeting rooms (free, 0 budget): generate an unguessable room,
   post the join link into the channel, open the meeting in a new tab.
   Voice call = same room with video muted at start. */
function meetingRoomSlug(name){
  return String(name||"team").toLowerCase().replace(/[^a-z0-9]+/g,"-")
    .replace(/^-+|-+$/g,"")||"team";
}
async function startMeeting(kind,useGeneral){
  const ch=useGeneral
    ?(channels.find(c=>c.name==="general")||channels[0]||null)
    :(channels.find(c=>c.id===currentChannel)||null);
  const slug=useGeneral?"team":meetingRoomSlug(ch&&ch.name);
  let rand="";const chars="abcdefghijklmnopqrstuvwxyz0123456789";
  for(let i=0;i<6;i++)rand+=chars[Math.floor(Math.random()*chars.length)];
  const room="onea-"+slug+"-"+rand;
  const url="https://meet.jit.si/"+room
    +(kind==="voice"?"#config.startWithVideoMuted=true":"");
  window.open(url,"_blank","noopener");
  if(ch){
    const body=t(kind==="voice"?"meeting_voice_started":"meeting_video_started",{url});
    if(await postMessage(ch.id,body))await loadAll();
  }
}
function renderTeam(){
  $("teamList").innerHTML=`<table class="data-table team-table"><thead><tr><th scope="col">${t("th_name")}</th><th scope="col">${t("email")}</th><th scope="col">${t("th_role")}</th><th scope="col">${t("head_toggle")}</th><th scope="col">${t("th_active")}</th></tr></thead><tbody>${
    profiles.map(p=>`<tr class="team-row" data-profile-id="${p.id}" title="${esc(t("view_profile"))}"><td><span class="team-person">${avatarHtml(p.id)}<span><strong>${esc(p.display_name)}</strong>${isHead(p)?` <span class="label-chip head-chip">${esc(t("head_label"))}</span>`:""}${isBirthdayToday(p)?` <span class="label-chip birthday-chip" title="${esc(t("birthday_badge"))}">${CAKE_SVG} ${esc(t("birthday_badge"))}</span>`:""}${p.title?`<small class="muted team-title">${esc(p.title)}</small>`:""}<small class="muted team-title">${esc(t("status_"+statusOf(p)))}${p.status_msg?" · "+esc(p.status_msg):""}</small></span></span></td><td>${esc(p.email)}</td>
    <td>${me.role==="owner"
      ?`<select data-role-for="${p.id}">${Object.entries(ROLES).map(([v,l])=>
        `<option value="${v}" ${p.role===v?"selected":""}>${l}</option>`).join("")}</select>`
      :ROLES[p.role]}</td>
    <td>${["owner","hr"].includes(me.role)
      ?`<label class="head-toggle"><input type="checkbox" data-head-for="${p.id}"
          ${p.is_head||p.role==="owner"?"checked":""} ${p.role==="owner"?"disabled":""}>
        <span>${esc(t("head_label"))}</span></label>`
      :(isHead(p)?esc(t("head_label")):"—")}</td>
    <td><span class="status-pill ${p.active?"is-ok":"is-off"}" title="${esc(t("th_active"))}"><span aria-hidden="true">${p.active?"●":"○"}</span></span></td></tr>`).join("")}</tbody></table>`;
  $("teamList").querySelectorAll("[data-profile-id]").forEach(row=>
    row.onclick=e=>{if(e.target.closest("select,input,label"))return;
      openMemberProfile(row.dataset.profileId);});
  $("teamList").querySelectorAll("[data-head-for]").forEach(box=>box.onchange=async()=>{
    if(DEMO){const d=demoDB();const row=d.profiles.find(p=>p.id===box.dataset.headFor);
      if(row)row.is_head=box.checked;demoSave(d);}
    else{const{error}=await sb.from("profiles").update({is_head:box.checked}).eq("id",box.dataset.headFor);
      if(error){toast(error.message);await loadAll();return;}}
    await loadAll();});
  $("teamList").querySelectorAll("[data-role-for]").forEach(sel=>sel.onchange=async()=>{
    if(DEMO){const d=demoDB();d.profiles.find(p=>p.id===sel.dataset.roleFor).role=sel.value;demoSave(d);}
    else{const{error}=await sb.from("profiles").update({role:sel.value}).eq("id",sel.dataset.roleFor);
      if(error){toast(error.message);return;}}
    toast(t("role_changed"));await loadAll();});
}
function renderScores(){
  $("scoreList").innerHTML=scores.length?scores.slice(0,15).map((s,i)=>
    `<div class="act score-row"><span class="score-rank">${i+1}</span><b>${esc(nameOf(s.user_id))}</b> · ${esc(s.game)} · ${esc(s.result)} · <span class="score-pts">${s.score} ${t("pts")}</span>
     <small>${fmtDT(s.created_at)}</small></div>`).join("")
    :emptyState(t("scores_empty"),"score");
}
async function saveScore(game,result,score){
  if(DEMO){const d=demoDB();d.scores.unshift({id:uid(),user_id:me.id,game,result,score,created_at:nowISO()});demoSave(d);}
  else await sb.from("game_scores").insert({user_id:me.id,game,result,score});
  await logActivity("game","Game ဆော့: "+game+" ("+result+")");
  if(!DEMO)await loadAll(); else {scores=demoDB().scores;renderScores();}
}

/* ---------------- DAILY WORK DONE REPORT ----------------
   Auto-shows at 12:00 (Midday) and 16:45 (End-of-Day) Asia/Yangon,
   regardless of device timezone. Each slot shows once per day
   (persisted); opening the site after a slot shows the missed report.
   History snapshots: demo store / localStorage now; shared history
   table (daily_reports) comes with Supabase — see schema.sql. */
const REPORT_SLOTS=[{id:"midday",hour:12,minute:0},{id:"eod",hour:16,minute:45}];
const REPORT_SHOWN_KEY="onea_workflow_report_shown_v1";
const REPORT_HISTORY_KEY="onea_workflow_report_history_v1";
let currentReport=null, reportTimer=null;
function yangonParts(d=new Date()){
  const parts=new Intl.DateTimeFormat("en-GB",{timeZone:CFG.TIMEZONE||"Asia/Yangon",
    year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",
    hourCycle:"h23"}).formatToParts(d);
  const o={};parts.forEach(x=>o[x.type]=x.value);
  return {date:`${o.year}-${o.month}-${o.day}`,hour:+o.hour,minute:+o.minute,
    minutes:(+o.hour)*60+(+o.minute)};
}
function reportSlotLabel(slot){return t(slot==="eod"?"report_eod":"report_midday");}
function slotForMinutes(mins){
  return mins>=REPORT_SLOTS[1].hour*60+REPORT_SLOTS[1].minute?"eod":"midday";}
function isYangonDay(iso,date){return !!iso&&yangonDate(new Date(iso))===date;}
function taskStamp(task,kind){
  return kind==="done"?(task.completed_at||task.updated_at||task.created_at)
                      :(task.posted_at||task.updated_at||task.created_at);}
function buildDailyReport(slot,now=new Date()){
  const date=yangonDate(now);
  const doneToday=tasks.filter(x=>x.status==="done"&&isYangonDay(taskStamp(x,"done"),date));
  const postedToday=tasks.filter(x=>x.status==="posted"&&isYangonDay(taskStamp(x,"posted"),date));
  const inProgress=tasks.filter(x=>!["posted","done"].includes(x.status));
  const inRevise=tasks.filter(x=>x.status==="revise");
  const overdue=tasks.filter(x=>x.deadline&&new Date(x.deadline)<now
    &&!["posted","done"].includes(x.status));
  const awaitingQc=tasks.filter(x=>x.status==="review");
  const finalsToday=[];
  tasks.forEach(x=>{
    if(x.final_result&&isYangonDay(x.final_result.delivered_at,date))
      finalsToday.push({task:x,final:x.final_result,superseded:false});
    (x.final_history||[]).forEach(f=>{
      if(isYangonDay(f.delivered_at,date))
        finalsToday.push({task:x,final:f,superseded:true});});});
  finalsToday.sort((a,b)=>new Date(b.final.delivered_at)-new Date(a.final.delivered_at));
  const qcPassedToday=tasks.filter(x=>x.qc_status==="passed"&&isYangonDay(x.qc_at,date));
  const qcFailedToday=[];
  const revisionsToday=[];
  tasks.forEach(x=>(x.revisions||[]).forEach(r=>{
    if(isYangonDay(r.requested_at,date)){revisionsToday.push({task:x,entry:r});
      if(r.qc)qcFailedToday.push({task:x,entry:r});}}));
  const team=profiles.filter(p=>p.active);
  const attToday=attendance.filter(a=>a.work_date===date&&a.check_in);
  const late=attToday.filter(a=>a.is_late);
  const byStatus={};STATUSES.forEach(st=>byStatus[st]=tasks.filter(x=>x.status===st).length);
  const perPerson=team.map(p=>{
    const att=attToday.find(a=>a.user_id===p.id);
    return {profile:p,attendance:att||null,breaks:roomBreakStats(p.id,date,now),
      done:doneToday.filter(x=>x.assignee_id===p.id),
      posted:postedToday.filter(x=>x.assignee_id===p.id),
      progress:inProgress.filter(x=>x.assignee_id===p.id)};});
  const activityToday=activity.filter(a=>isYangonDay(a.created_at,date))
    .slice().sort((a,b)=>new Date(b.created_at)-new Date(a.created_at)).slice(0,8);
  const allMessages=DEMO?(demoDB().messages||[]):messages;
  const messagesToday=allMessages.filter(m=>isYangonDay(m.created_at,date)).length;
  return {slot,date,generated_at:now.toISOString(),
    counts:{done:doneToday.length,posted:postedToday.length,
      in_progress:inProgress.length,overdue:overdue.length,
      revisions:revisionsToday.length,in_revise:inRevise.length,
      qc_passed:qcPassedToday.length,qc_failed:qcFailedToday.length,
      awaiting_qc:awaitingQc.length,finals:finalsToday.length,
      checked_in:attToday.length,team_total:team.length,late:late.length,
      breaks:perPerson.reduce((n,pp)=>n+pp.breaks.count,0),
      break_minutes:perPerson.reduce((n,pp)=>n+pp.breaks.minutes,0),
      messages:messagesToday},
    doneToday,postedToday,inProgress,inRevise,overdue,revisionsToday,awaitingQc,qcPassedToday,qcFailedToday,finalsToday,
    byStatus,perPerson,activityToday};
}
function loadReportHistory(){
  if(DEMO)return demoDB().daily_reports||[];
  try{return JSON.parse(localStorage.getItem(REPORT_HISTORY_KEY))||[];}
  catch(e){return [];}
}
function saveReportSnapshot(report){
  const snap={id:report.date+"-"+report.slot,date:report.date,slot:report.slot,
    generated_at:report.generated_at,counts:{...report.counts}};
  let hist=loadReportHistory().filter(h=>h.id!==snap.id);
  hist.unshift(snap);hist=hist.slice(0,60);
  if(DEMO){const d=demoDB();d.daily_reports=hist;demoSave(d);}
  else{try{localStorage.setItem(REPORT_HISTORY_KEY,JSON.stringify(hist));}catch(e){}}
  return snap;
}
function reportTaskLine(x){
  return `<li><strong>${esc(x.title)}</strong>${x.client_name?` · ${esc(x.client_name)}`:""}
    <span class="muted">· ${esc(nameOf(x.assignee_id))} · ${esc(statusLabel(x.status))}</span></li>`;}
function renderDailyReport(){
  if(!currentReport)return;
  const r=currentReport,c=r.counts;
  $("reportSlotLabel").textContent=reportSlotLabel(r.slot)+" · "+r.date;
  $("reportGenerated").textContent=t("report_generated",{time:fmtDT(r.generated_at)});
  const cards=[[c.done,t("report_done_today")],[c.posted,t("report_posted_today")],
    [c.in_progress,t("report_in_progress")],[c.overdue,t("report_overdue")],
    [c.revisions,t("report_revisions_today")],[c.finals||0,t("report_finals_today")],
    [c.checked_in+" / "+c.team_total,t("report_checked_in")],
    [c.late,t("report_late")],
    [c.breaks||0,t("report_breaks")]];
  const list=(items)=>items.length?`<ul class="report-list">${items.map(reportTaskLine).join("")}</ul>`
    :`<p class="muted">${esc(t("report_none"))}</p>`;
  const history=loadReportHistory().filter(h=>h.id!==r.date+"-"+r.slot).slice(0,10);
  $("reportBody").innerHTML=`
    <div class="cards report-cards">${cards.map(([n,l])=>
      `<div class="stat"><b>${n}</b><span>${esc(l)}</span></div>`).join("")}</div>
    <p class="muted small">${esc(t("report_messages",{n:c.messages}))}</p>
    <h4>${esc(t("report_done_list"))}</h4>${list([...r.doneToday,...r.postedToday])}
    <h4>${esc(t("report_finals_list"))} (${c.finals||0})</h4>
    ${(r.finalsToday&&r.finalsToday.length)?`<ul class="report-list">${r.finalsToday.map(({task:x,final:f,superseded})=>`
      <li><strong>${esc(x.client_name||x.title)}</strong> → ${esc(nameOf(f.delivered_to||x.created_by))}
      <span class="muted">· ${esc(x.title)} · ${esc(t("final_delivered_by",{name:nameOf(f.delivered_by),time:fmtDT(f.delivered_at)}))}${superseded?" · "+esc(t("final_superseded")):""}${f.received_at?" · "+esc(t("final_received_badge")):""}</span>
      ${f.link?`<br><a href="${esc(f.link)}" target="_blank" rel="noopener">${esc(f.link)}</a>`:""}</li>`).join("")}</ul>`
      :`<p class="muted">${esc(t("report_none"))}</p>`}
    <h4>${esc(t("report_in_revise"))} (${c.in_revise})</h4>${list(r.inRevise)}
    <h4>${esc(t("report_qc"))}</h4>
    <p>${esc(t("report_qc_line",{passed:c.qc_passed,failed:c.qc_failed,awaiting:c.awaiting_qc}))}</p>
    <h4>${esc(t("report_awaiting_qc"))}</h4>${list(r.awaitingQc)}
    <h4>${esc(t("report_inprogress_list"))}</h4>
    <p class="report-status-counts">${STATUSES.filter(st=>!["posted","done"].includes(st))
      .map(st=>`<span class="label-chip status-chip">${esc(statusLabel(st))}: ${r.byStatus[st]||0}</span>`).join(" ")}</p>
    ${list(r.inProgress.slice(0,20))}
    <h4>${esc(t("report_overdue_list"))}</h4>${list(r.overdue)}
    <h4>${esc(t("report_by_person"))}</h4>
    <div class="report-people">${r.perPerson.map(pp=>`
      <div class="report-person">${avatarHtml(pp.profile.id)}
        <div class="report-person-meta"><strong>${esc(pp.profile.display_name)}</strong>
        <span class="muted small">${pp.attendance
          ?esc(t("report_checked_at",{time:fmtDT(pp.attendance.check_in)}))
            +(pp.attendance.is_late?' · <span class="late">'+esc(t("report_late_short"))+"</span>":"")
          :esc(t("report_not_checked"))}</span>
        <span class="muted small">${esc(t("report_person_counts",
          {done:pp.done.length+pp.posted.length,progress:pp.progress.length}))}
          · ${esc(t("report_person_breaks",{n:pp.breaks?pp.breaks.count:0,mins:pp.breaks?pp.breaks.minutes:0}))}</span>
        </div></div>`).join("")}</div>
    <h4>${esc(t("report_activity"))}</h4>
    ${r.activityToday.length?r.activityToday.map(actHtml).join("")
      :`<p class="muted">${esc(t("report_none"))}</p>`}
    <h4>${esc(t("report_history"))}</h4>
    ${history.length?`<ul class="report-list">${history.map(h=>
      `<li>${esc(h.date)} · ${esc(reportSlotLabel(h.slot))} — ${esc(t("report_notif_body",
        {done:h.counts.done,posted:h.counts.posted,progress:h.counts.in_progress,
         overdue:h.counts.overdue}))}</li>`).join("")}</ul>`
      :`<p class="muted">${esc(t("report_none"))}</p>`}`;
}
function openDailyReport(slot,opts={}){
  currentReport=buildDailyReport(slot||slotForMinutes(yangonParts().minutes));
  saveReportSnapshot(currentReport);
  renderDailyReport();
  $("reportModal").classList.remove("hidden");
  if(opts.notify){
    addNotification({type:"report",
      title_key:currentReport.slot==="eod"?"report_notif_eod":"report_notif_midday",
      body_key:"report_notif_body",
      body_vars:{done:currentReport.counts.done,posted:currentReport.counts.posted,
        progress:currentReport.counts.in_progress,overdue:currentReport.counts.overdue},
      view:"dashboard",report_slot:currentReport.slot,
      source_id:"report-"+currentReport.date+"-"+currentReport.slot});
  }
  return currentReport;
}
function closeDailyReport(){$("reportModal").classList.add("hidden");}
function buildReportText(r=currentReport){
  if(!r)return "";
  const c=r.counts,line=x=>`- ${x.title}${x.client_name?" ("+x.client_name+")":""} — ${nameOf(x.assignee_id)} [${statusLabel(x.status)}]`;
  const sec=(title,items)=>[title,...(items.length?items.map(line):["- "+t("report_none")]),""];
  return [
    `ONE.A — ${t("report_title")}`,
    `${reportSlotLabel(r.slot)} · ${r.date}`,
    t("report_generated",{time:fmtDT(r.generated_at)}),"",
    `${t("report_done_today")}: ${c.done} · ${t("report_posted_today")}: ${c.posted} · ${t("report_in_progress")}: ${c.in_progress} · ${t("report_overdue")}: ${c.overdue}`,
    `${t("report_revisions_today")}: ${c.revisions} · ${t("report_in_revise")}: ${c.in_revise} · ${t("report_finals_today")}: ${c.finals||0}`,
    t("report_qc_line",{passed:c.qc_passed,failed:c.qc_failed,awaiting:c.awaiting_qc}),
    `${t("report_checked_in")}: ${c.checked_in}/${c.team_total} · ${t("report_late")}: ${c.late} · ${t("report_break_line",{n:c.breaks||0,mins:c.break_minutes||0})}`,
    t("report_messages",{n:c.messages}),"",
    t("report_done_list"),
    ...([...r.doneToday,...r.postedToday].length
      ?[...r.doneToday,...r.postedToday].map(x=>line(x)
        +(x.visual_caption?` — ${t("f_visual_caption")}: ${x.visual_caption}`:""))
      :["- "+t("report_none")]),"",
    t("report_finals_list"),
    ...((r.finalsToday&&r.finalsToday.length)?r.finalsToday.map(({task:x,final:f,superseded})=>
      `- ${x.client_name||x.title} → ${nameOf(f.delivered_to||x.created_by)} · ${x.title} · ${f.link||""}${superseded?" ("+t("final_superseded")+")":""}`)
      :["- "+t("report_none")]),"",
    ...sec(t("report_in_revise"),r.inRevise),
    ...sec(t("report_inprogress_list"),r.inProgress),
    ...sec(t("report_overdue_list"),r.overdue),
    t("report_by_person"),
    ...r.perPerson.map(pp=>`- ${pp.profile.display_name}: ${pp.attendance
      ?t("report_checked_at",{time:fmtDT(pp.attendance.check_in)})+(pp.attendance.is_late?" ("+t("report_late_short")+")":"")
      :t("report_not_checked")} · ${t("report_person_counts",
        {done:pp.done.length+pp.posted.length,progress:pp.progress.length})} · ${t("report_person_breaks",{n:pp.breaks?pp.breaks.count:0,mins:pp.breaks?pp.breaks.minutes:0})}`),
  ].join("\n");
}
async function copyDailyReport(){
  const text=buildReportText();if(!text)return;
  try{await navigator.clipboard.writeText(text);toast(t("report_copied"));}
  catch(e){
    const ta=document.createElement("textarea");ta.value=text;
    document.body.appendChild(ta);ta.select();
    let ok=false;try{ok=document.execCommand("copy");}catch(_){}
    ta.remove();toast(ok?t("report_copied"):t("report_copy_failed"));}
}
function loadReportShown(){
  try{return JSON.parse(localStorage.getItem(REPORT_SHOWN_KEY))||{};}
  catch(e){return {};}
}
function checkReportSchedule(now=new Date()){
  if(!me)return null;
  const parts=yangonParts(now);
  const due=REPORT_SLOTS.filter(s=>parts.minutes>=s.hour*60+s.minute);
  if(!due.length)return null;
  const shown=loadReportShown();
  const todayShown=shown[parts.date]||{};
  const unshown=due.filter(s=>!todayShown[s.id]);
  if(!unshown.length)return null;
  const slot=unshown[unshown.length-1]; // latest due slot; mark earlier missed too
  due.forEach(s=>todayShown[s.id]=true);
  shown[parts.date]=todayShown;
  // keep only last 14 days of shown markers
  Object.keys(shown).sort().slice(0,-14).forEach(k=>delete shown[k]);
  try{localStorage.setItem(REPORT_SHOWN_KEY,JSON.stringify(shown));}catch(e){}
  return openDailyReport(slot.id,{notify:true});
}
function startReportScheduler(){
  if(reportTimer)return;
  checkReportSchedule();
  reportTimer=setInterval(()=>checkReportSchedule(),30000);
}
window.DailyReport={buildDailyReport,buildReportText,checkReportSchedule,
  openDailyReport,yangonParts,REPORT_SLOTS};


/* ---------------- FINAL RESULT DELIVERY ----------------
   Creative (Content/Graphic) or Owner delivers the brand's final result
   to the Account person who created the task (created_by). That Account
   person gets the notification + Dashboard inbox item, then confirms
   receipt or requests a revision (which supersedes the final). */
function brandOf(task){return task?.client_name||task?.title||"Brand";}
function canDeliverFinal(task){
  return !!me&&!!task&&["content","graphic","owner"].includes(me.role)
    &&["approve","posted","done"].includes(task.status)&&!task.final_result;}
function canConfirmFinal(task){
  const f=task?.final_result;
  return !!me&&!!f&&!f.received_at
    &&(f.delivered_to===me.id||task.created_by===me.id
       ||(!f.delivered_to&&me.role==="owner"));}
function finalVisibleToMe(task){
  const f=task?.final_result;
  return !!me&&!!f&&(me.role==="owner"||f.delivered_to===me.id
    ||task.created_by===me.id);}
function finalIsUnread(task){
  const f=task?.final_result;
  return !!f&&!f.opened_at&&!f.received_at;}
function supersededFinalPayload(task,reason=""){
  if(!task?.final_result)return {};
  return {final_result:null,
    final_history:[...(task.final_history||[]),
      {...task.final_result,superseded_at:nowISO(),superseded_by:me?me.id:null,
       superseded_reason:reason||""}],
    final_delivered_at:null,final_received_at:null,final_received_by:null};}
function resolveTask(taskOrId){
  if(!taskOrId)return null;
  if(typeof taskOrId==="string")return tasks.find(x=>x.id===taskOrId)||null;
  return tasks.find(x=>x.id===taskOrId.id)||taskOrId;}
function validFinalLink(link){
  try{const u=new URL(link);return u.protocol==="http:"||u.protocol==="https:";}
  catch(e){return false;}}
async function deliverFinalResult(taskOrId,link,note=""){
  const task=resolveTask(taskOrId);
  if(!task||!canDeliverFinal(task))return {ok:false,error:"final_not_ready"};
  const cleanLink=String(link||"").trim();
  if(!cleanLink)return {ok:false,error:"final_link_required"};
  if(!validFinalLink(cleanLink))return {ok:false,error:"final_link_invalid"};
  const deliveredTo=task.created_by||null;
  const final={link:cleanLink,note:String(note||"").trim(),
    delivered_by:me.id,delivered_at:nowISO(),delivered_to:deliveredTo,
    opened_at:null,opened_by:null,received_at:null,received_by:null};
  const ok=await updateTaskFields(task,
    {status:"done",final_result:final,final_history:task.final_history||[],
     final_delivered_at:final.delivered_at,final_received_at:null,
     final_received_by:null},
    "Final result ပို့: "+brandOf(task)+" — "+task.title+" → "+nameOf(deliveredTo),
    {silentNotif:true});
  if(!ok)return {ok:false,error:"save_failed"};
  /* Demo is one browser, so show the Account notification here too;
     real mode: only the Account creator's device notifies (realtime),
     unless the deliverer is also the creator. */
  if(DEMO||deliveredTo===me.id)
    addNotification({type:"final",title_key:"notif_final_title",
      title_vars:{brand:brandOf(task)},
      body:task.title+(final.note?" — "+final.note:""),
      view:"dashboard",task_id:task.id,recipient_id:deliveredTo});
  toast(t("final_delivered_toast"));celebrate();
  await loadAll();
  return {ok:true,task:resolveTask(task.id)};
}
async function confirmFinalReceived(taskOrId){
  const task=resolveTask(taskOrId);
  if(!task||!canConfirmFinal(task))return {ok:false,error:"final_waiting_received"};
  const at=nowISO();
  const final={...task.final_result,received_at:at,received_by:me.id,
    opened_at:task.final_result.opened_at||at,opened_by:task.final_result.opened_by||me.id};
  const ok=await updateTaskFields(task,
    {final_result:final,final_received_at:at,final_received_by:me.id},
    "Final result လက်ခံရရှိ: "+brandOf(task)+" — "+task.title,
    {silentNotif:true});
  if(!ok)return {ok:false,error:"save_failed"};
  if(DEMO||final.delivered_by===me.id)
    addNotification({type:"final_received",title_key:"notif_final_received_title",
      title_vars:{brand:brandOf(task)},body:task.title,
      view:"dashboard",task_id:task.id,recipient_id:final.delivered_by});
  toast(t("final_received_toast"));
  await loadAll();
  return {ok:true,task:resolveTask(task.id)};
}
async function markFinalOpened(taskOrId){
  const task=resolveTask(taskOrId),f=task?.final_result;
  if(!task||!f||f.opened_at||f.received_at)return false;
  if(!(f.delivered_to===me.id||task.created_by===me.id))return false;
  const ok=await updateTaskFields(task,
    {final_result:{...f,opened_at:nowISO(),opened_by:me.id}},null,
    {silentNotif:true});
  if(!ok)return false;
  await loadAll();
  if(editingTask&&editingTask.id===task.id){
    editingTask=resolveTask(task.id);renderFinalPanel(editingTask);}
  return true;
}
async function requestRevisionFromFinal(taskOrId){
  const task=resolveTask(taskOrId);if(!task)return false;
  if(!editingTask||editingTask.id!==task.id||$("taskModal").classList.contains("hidden"))
    await openTask(task);
  $("revisionForm").classList.remove("hidden");
  $("revNote").focus();
  return true;
}
function finalMetaLines(task){
  const f=task.final_result;if(!f)return "";
  return `<div class="final-meta">
    <span>${esc(t("final_delivered_by",{name:nameOf(f.delivered_by),time:fmtDT(f.delivered_at)}))}</span>
    <span>${esc(t("final_delivered_to",{name:nameOf(f.delivered_to||task.created_by)}))}</span>
    <span class="${f.received_at?"ok":"muted"}">${f.received_at
      ?esc(t("final_received_by",{name:nameOf(f.received_by),time:fmtDT(f.received_at)}))
      :esc(t("final_waiting_received"))}</span>
  </div>`;
}
function renderFinalInbox(){
  const box=$("finalInbox");if(!box||!me)return;
  const items=tasks.filter(finalVisibleToMe)
    .sort((a,b)=>new Date(b.final_result.delivered_at)-new Date(a.final_result.delivered_at))
    .slice(0,10);
  const unread=items.filter(finalIsUnread).length;
  const countEl=$("finalInboxCount");
  if(countEl){countEl.textContent=unread?t("final_unread_count",{n:unread}):"";
    countEl.classList.toggle("hidden",!unread);}
  box.innerHTML=items.length?items.map(task=>{
    const f=task.final_result,unreadItem=finalIsUnread(task);
    return `<article class="final-item ${unreadItem?"unread":""}" data-final-item="${task.id}">
      <div class="final-item-main">
        <div class="card-labels">
          <span class="label-chip" style="background:${hashColour(brandOf(task))}">${esc(brandOf(task))}</span>
          ${f.received_at?`<span class="label-chip final-chip received">${esc(t("final_received_badge"))}</span>`
            :`<span class="label-chip final-chip">${esc(t("final_badge"))}</span>`}
          ${unreadItem?'<span class="notif-dot" aria-hidden="true"></span>':""}
        </div>
        <strong>${esc(task.title)}</strong>
        ${f.note?`<p class="final-note">${esc(f.note)}</p>`:""}
        ${finalMetaLines(task)}
      </div>
      <div class="final-item-actions">
        <a class="btn primary small-btn" href="${esc(f.link)}" target="_blank" rel="noopener"
          data-final-open="${task.id}">${esc(t("final_open"))}</a>
        <button type="button" class="btn ghost small-btn" data-final-task="${task.id}">${esc(t("final_open_task"))}</button>
        ${canConfirmFinal(task)?`<button type="button" class="btn dark small-btn"
          data-final-confirm="${task.id}">${esc(t("final_confirm_received"))}</button>`:""}
        ${!f.received_at&&(task.created_by===me.id||canRequestRevision(task))
          ?`<button type="button" class="btn ghost small-btn"
            data-final-revision="${task.id}">${esc(t("revision_btn"))}</button>`:""}
      </div>
    </article>`;}).join("")
    :emptyState(t("final_inbox_empty"),"final");
  box.querySelectorAll("[data-final-open]").forEach(a=>a.onclick=()=>{
    const task=tasks.find(x=>x.id===a.dataset.finalOpen);
    if(task)markFinalOpened(task);});
  box.querySelectorAll("[data-final-task]").forEach(b=>b.onclick=async()=>{
    const task=tasks.find(x=>x.id===b.dataset.finalTask);if(!task)return;
    await markFinalOpened(task);
    openTask(resolveTask(task.id));});
  box.querySelectorAll("[data-final-confirm]").forEach(b=>b.onclick=()=>
    confirmFinalReceived(b.dataset.finalConfirm));
  box.querySelectorAll("[data-final-revision]").forEach(b=>b.onclick=()=>
    requestRevisionFromFinal(b.dataset.finalRevision));
  box.querySelectorAll("[data-final-item]").forEach(item=>item.onclick=async e=>{
    if(e.target.closest("a,button"))return;
    const task=tasks.find(x=>x.id===item.dataset.finalItem);if(!task)return;
    await markFinalOpened(task);
    openTask(resolveTask(task.id));});
}
function renderFinalPanel(task=editingTask){
  const box=$("finalResultPanel");if(!box)return;
  if(!task){box.innerHTML="";return;}
  const f=task.final_result,history=task.final_history||[];
  let html=`<h4>${esc(t("final_result"))}</h4>
    <p class="muted small">${esc(brandOf(task))} · ${esc(t("created_by_account"))}: ${esc(nameOf(task.created_by))}</p>`;
  if(f){
    html+=`<div class="final-delivered">
      <span class="label-chip final-chip ${f.received_at?"received":""}">${esc(t(f.received_at?"final_received_badge":"final_badge"))}</span>
      <a class="final-link" href="${esc(f.link)}" target="_blank" rel="noopener"
        data-final-panel-open>${esc(f.link)}</a>
      ${f.note?`<p class="final-note">${esc(f.note)}</p>`:""}
      ${finalMetaLines(task)}
      <div class="row wrap gap">
        <a class="btn primary small-btn" href="${esc(f.link)}" target="_blank" rel="noopener"
          data-final-panel-open>${esc(t("final_open"))}</a>
        ${canConfirmFinal(task)?`<button type="button" class="btn dark small-btn"
          id="finalConfirmBtn">${esc(t("final_confirm_received"))}</button>`:""}
        ${!f.received_at&&(task.created_by===me.id||canRequestRevision(task))
          ?`<button type="button" class="btn ghost small-btn"
            id="finalRevisionBtn">${esc(t("revision_btn"))}</button>`:""}
      </div></div>`;
  }else if(canDeliverFinal(task)){
    html+=`<p class="muted small">${esc(t("final_deliver_hint",{name:nameOf(task.created_by)}))}</p>
      <label><span>${esc(t("final_link"))}</span>
        <input id="finalLinkInput" placeholder="${esc(t("final_link_ph"))}"></label>
      <label><span>${esc(t("final_note"))}</span>
        <textarea id="finalNoteInput" rows="2" placeholder="${esc(t("final_note_ph"))}"></textarea></label>
      <p id="finalError" class="error" role="alert"></p>
      <button type="button" id="deliverFinalBtn" class="btn primary">${esc(t("final_deliver"))}</button>`;
  }else{
    html+=`<p class="muted small">${esc(t("final_not_ready",{name:nameOf(task.created_by)}))}</p>`;
  }
  if(history.length)
    html+=`<h5>${esc(t("final_history"))}</h5>`+history.slice().reverse().map(h=>`
      <div class="final-history-entry">
        <span class="label-chip revision-chip">${esc(t("final_superseded"))}</span>
        <a href="${esc(h.link||"#")}" target="_blank" rel="noopener">${esc(h.link||"")}</a>
        <small class="muted">${esc(t("final_delivered_by",
          {name:nameOf(h.delivered_by),time:fmtDT(h.delivered_at)}))}
          · ${esc(t("final_delivered_to",{name:nameOf(h.delivered_to||task.created_by)}))}</small>
        ${h.note?`<p class="final-note">${esc(h.note)}</p>`:""}
      </div>`).join("");
  box.innerHTML=html;
  box.querySelectorAll("[data-final-panel-open]").forEach(a=>a.onclick=()=>
    markFinalOpened(task));
  const deliverBtn=$("deliverFinalBtn");
  if(deliverBtn)deliverBtn.onclick=async()=>{
    const res=await deliverFinalResult(task.id,
      $("finalLinkInput").value,$("finalNoteInput").value);
    if(!res.ok){const err=$("finalError");
      if(err)err.textContent=t(res.error);return;}
    $("taskModal").classList.add("hidden");};
  const confirmBtn=$("finalConfirmBtn");
  if(confirmBtn)confirmBtn.onclick=async()=>{
    const res=await confirmFinalReceived(task.id);
    if(res.ok)$("taskModal").classList.add("hidden");};
  const revisionBtn=$("finalRevisionBtn");
  if(revisionBtn)revisionBtn.onclick=()=>requestRevisionFromFinal(task.id);
}
window.FinalResult={deliverFinalResult,confirmFinalReceived,markFinalOpened,
  requestRevisionFromFinal,renderFinalInbox,renderFinalPanel,
  canDeliverFinal,canConfirmFinal,finalVisibleToMe,
  _setMe:(id)=>{const p=profiles.find(x=>x.id===id);if(p){me=p;renderAll();}return me;}};

/* ---------------- REVISION WORKFLOW ----------------
   Review → Revise (with note, sent back to Content/Graphic) → assignee
   fixes → Resubmit → back to Review. History kept on the task. */
function canRequestRevision(task=editingTask){return !!me&&(["owner","account"].includes(me.role)||task?.created_by===me.id);}
function canResubmit(task){
  return !!me&&!!task&&task.status==="revise"
    &&(task.assignee_id===me.id||me.role==="owner");}
function latestRevision(task){
  const list=task?.revisions||[];return list.length?list[list.length-1]:null;}
function renderRevisionHistory(task=editingTask){
  const box=$("revisionHistory");if(!box)return;
  const list=(task&&task.revisions)||[];
  box.innerHTML=list.length?list.map(r=>`
    <div class="revision-entry">
      <strong>${esc(t("revision_round",{n:r.round}))}</strong>
      <span class="label-chip revision-chip">${esc(t("revision_badge",{n:r.round}))}</span>
      ${r.qc?'<span class="label-chip qc-chip qc-failed">QC ✕</span>':""}
      <p>${esc(r.note||"")}</p>
      <small class="muted">${esc(t("revision_requested_by",
        {name:nameOf(r.requested_by),time:fmtDT(r.requested_at)}))}
        · ${esc(t("revision_send_to"))}: ${esc(statusLabel(r.send_to||"content"))}</small>
      <small class="muted">${r.resubmitted_at
        ?esc(t("revision_resubmitted_by",{name:nameOf(r.resubmitted_by),time:fmtDT(r.resubmitted_at)}))
        :esc(t("revision_waiting"))}</small>
    </div>`).join("")
    :`<p class="muted small">${esc(t("revision_none"))}</p>`;
  const reqBtn=$("revisionBtn"),resBtn=$("resubmitBtn");
  if(reqBtn)reqBtn.style.display=task&&canRequestRevision(task)?"":"none";
  if(resBtn)resBtn.classList.toggle("hidden",!canResubmit(task));
}
async function requestRevision(){
  if(!editingTask||!canRequestRevision())return;
  const note=$("revNote").value.trim();
  if(!note){$("revError").textContent=t("revision_note_required");$("revNote").focus();return;}
  $("revError").textContent="";
  const sendTo=$("revSendTo").value||"content";
  const round=(editingTask.revision_count||0)+1;
  const entry={round,note,send_to:sendTo,requested_by:me.id,requested_at:nowISO(),
    resubmitted_at:null,resubmitted_by:null};
  const payload={status:"revise",revision_count:round,
    revisions:[...(editingTask.revisions||[]),entry]};
  if($("revDeadline").value)payload.deadline=new Date($("revDeadline").value).toISOString();
  const ok=await updateTaskFields(editingTask,payload,
    "Revision တောင်း (#"+round+"): "+editingTask.title+" — "+note,{silentNotif:true});
  if(!ok)return;
  const body="Revision #"+round+": "+note;
  if(DEMO){const d=demoDB();d.comments.push({id:uid(),task_id:editingTask.id,
    author_id:me.id,body,created_at:nowISO()});demoSave(d);}
  else await sb.from("task_comments").insert({task_id:editingTask.id,author_id:me.id,body});
  if(editingTask.assignee_id)
    addNotification({type:"task",title_key:"notif_revision_title",body:editingTask.title+" — "+note,
      view:"tasks",task_id:editingTask.id});
  $("revisionForm").classList.add("hidden");$("revNote").value="";$("revDeadline").value="";
  $("taskModal").classList.add("hidden");toast(t("revision_done"));await loadAll();
}
async function resubmitRevision(){
  if(!editingTask||!canResubmit(editingTask))return;
  const list=[...(editingTask.revisions||[])];
  let requester=null;
  for(let i=list.length-1;i>=0;i--){
    if(!list[i].resubmitted_at){
      list[i]={...list[i],resubmitted_at:nowISO(),resubmitted_by:me.id};
      requester=list[i].requested_by;break;}
  }
  const ok=await updateTaskFields(editingTask,
    {status:"review",revisions:list,qc_status:"pending",qc_by:null,qc_at:null,qc_checklist:{}},
    "Revision ပြန်တင်: "+editingTask.title,{silentNotif:true});
  if(!ok)return;
  addNotification({type:"task",title_key:"notif_resubmit_title",body:editingTask.title,
    view:"tasks",task_id:editingTask.id});
  $("taskModal").classList.add("hidden");toast(t("revision_resubmitted"));await loadAll();
}


/* ---------------- QC GATE (Head level) ----------------
   Internal Review → Head QC checklist → Pass: Approve / Fail: Revise.
   Owner is always Head; Owner/HR designate other Heads in Team page. */
const QC_CHECKS=["caption","directions","copy","design","brand","link"];
function isHead(p=me){return !!p&&(p.role==="owner"||!!p.is_head);}
function qcStatusOf(task){return task?.qc_status||"pending";}
function renderQcPanel(task=editingTask){
  const box=$("qcPanel");if(!box)return;
  if(!task){box.innerHTML="";return;}
  const st=qcStatusOf(task);
  const statusLine=st==="passed"
    ?`<span class="label-chip qc-chip qc-passed">QC ✓ ${esc(t("qc_passed_by",{name:nameOf(task.qc_by)}))}</span>`
    :st==="failed"
    ?`<span class="label-chip qc-chip qc-failed">QC ✕ ${esc(t("qc_failed_by",{name:nameOf(task.qc_by)}))}</span>`
    :`<span class="label-chip qc-chip qc-pending">QC · ${esc(t("qc_pending"))}</span>`;
  let html=`<h4>${esc(t("qc_title"))}</h4><p>${statusLine}</p>`;
  if(task.status==="review"&&isHead()){
    const saved=task.qc_checklist||{};
    html+=`<div class="qc-checks">${QC_CHECKS.map(k=>`
      <label class="qc-check"><input type="checkbox" data-qc-check="${k}" ${saved[k]?"checked":""}>
      <span>${esc(t("qc_check_"+k))}</span></label>`).join("")}</div>
      <div class="row wrap gap qc-actions">
        <button type="button" id="qcPassBtn" class="btn primary" disabled>${esc(t("qc_pass"))}</button>
      </div>
      <label><span>${esc(t("qc_fail_note"))}</span>
        <textarea id="qcFailNote" rows="2" placeholder="${esc(t("qc_fail_note_ph"))}"></textarea></label>
      <div class="row wrap gap">
        <label class="grow"><span>${esc(t("revision_send_to"))}</span>
          <select id="qcSendTo">
            <option value="content">${esc(t("revision_to_content"))}</option>
            <option value="graphic">${esc(t("revision_to_graphic"))}</option>
          </select></label>
        <button type="button" id="qcFailBtn" class="btn danger qc-fail-btn">${esc(t("qc_fail"))}</button>
      </div>
      <p id="qcError" class="error" role="alert"></p>`;
  }
  box.innerHTML=html;
  const boxes=[...box.querySelectorAll("[data-qc-check]")];
  const passBtn=$("qcPassBtn");
  const sync=()=>{if(passBtn)passBtn.disabled=!boxes.every(b=>b.checked);};
  boxes.forEach(b=>b.onchange=sync);sync();
  if(passBtn)passBtn.onclick=qcPass;
  const failBtn=$("qcFailBtn");if(failBtn)failBtn.onclick=qcFail;
}
function qcChecklistState(){
  const o={};document.querySelectorAll("[data-qc-check]").forEach(b=>o[b.dataset.qcCheck]=b.checked);
  return o;}
async function qcPass(){
  if(!editingTask||!isHead())return;
  const checklist=qcChecklistState();
  if(!QC_CHECKS.every(k=>checklist[k]))return;
  const ok=await updateTaskFields(editingTask,
    {status:"approve",qc_status:"passed",qc_by:me.id,qc_at:nowISO(),qc_checklist:checklist},
    "QC Passed: "+editingTask.title,{silentNotif:true});
  if(!ok)return;
  addNotification({type:"task",title_key:"notif_qc_pass",body:editingTask.title,
    view:"tasks",task_id:editingTask.id});
  $("taskModal").classList.add("hidden");toast(t("qc_passed_toast"));celebrate();await loadAll();
}
async function qcFail(){
  if(!editingTask||!isHead())return;
  const note=($("qcFailNote")?.value||"").trim();
  if(!note){$("qcError").textContent=t("qc_fail_note_required");$("qcFailNote").focus();return;}
  const sendTo=$("qcSendTo")?.value||"content";
  const round=(editingTask.revision_count||0)+1;
  const entry={round,note,send_to:sendTo,requested_by:me.id,requested_at:nowISO(),
    resubmitted_at:null,resubmitted_by:null,qc:true};
  const ok=await updateTaskFields(editingTask,
    {status:"revise",revision_count:round,
     revisions:[...(editingTask.revisions||[]),entry],
     qc_status:"failed",qc_by:me.id,qc_at:nowISO(),qc_checklist:qcChecklistState()},
    "QC Failed (#"+round+"): "+editingTask.title+" — "+note,{silentNotif:true});
  if(!ok)return;
  const body="QC Fail #"+round+": "+note;
  if(DEMO){const d=demoDB();d.comments.push({id:uid(),task_id:editingTask.id,
    author_id:me.id,body,created_at:nowISO()});demoSave(d);}
  else await sb.from("task_comments").insert({task_id:editingTask.id,author_id:me.id,body});
  if(editingTask.assignee_id)
    addNotification({type:"task",title_key:"notif_qc_fail",body:editingTask.title+" — "+note,
      view:"tasks",task_id:editingTask.id});
  $("taskModal").classList.add("hidden");toast(t("qc_failed_toast"));await loadAll();
}
window.QC={isHead,qcPass,qcFail,renderQcPanel,QC_CHECKS,moveTask:()=>moveTask,
  _setMe:(role,is_head)=>{if(me){me.role=role;me.is_head=is_head;}}};

/* ---------------- CLIENTS + CONTENT CALENDAR ----------------
   Brand data store + monthly content calendar per client.
   Demo: demoDB clients[] / calendar[]. Real: clients + content_calendar
   tables (see supabase/schema.sql), realtime subscribed in afterLogin. */
const CLIENT_STATUSES=["active","paused","ended"];
const CAL_PLATFORMS=["facebook","tiktok","instagram","youtube","other"];
const CAL_FORMATS=["static","motion","reel","video","carousel","story","live"];
const CAL_STATUSES=["idea","draft","in_review","approved","posted"];
let selectedClientId=null,newClientDraft=null,clientTab="overview";
let calendarCursor=null,calendarMode="month",editingCalendarEntryId=null;
let pendingClientLogo={value:"",dirty:false};
let lastClientDetailSig="";
const canEditClients=()=>!!me&&["owner","account","hr"].includes(me.role);
const canEditCalendar=()=>!!me&&["owner","account","hr","content","graphic"].includes(me.role);
const clientById=id=>clients.find(c=>c.id===id)||null;
function selectedClient(){
  return newClientDraft||clientById(selectedClientId);}
function clientTasks(client){
  if(!client)return[];
  return tasks.filter(x=>x.client_id===client.id
    ||(!x.client_id&&x.client_name
      &&x.client_name.trim().toLowerCase()===String(client.name||"").trim().toLowerCase()));}
function clientEntries(client){
  if(!client)return[];
  return calendarEntries.filter(e=>e.client_id===client.id)
    .sort((a,b)=>(a.entry_date+" "+(a.entry_time||""))
      .localeCompare(b.entry_date+" "+(b.entry_time||"")));}
const monthKeyOf=dateStr=>String(dateStr||"").slice(0,7);
function entriesForMonth(client,year,month){
  const key=year+"-"+String(month).padStart(2,"0");
  return clientEntries(client).filter(e=>monthKeyOf(e.entry_date)===key);}
function monthStats(client,year,month){
  const list=entriesForMonth(client,year,month);
  const posted=list.filter(e=>e.status==="posted").length;
  const quota=Number(client?.monthly_quota)||0;
  return {planned:list.length,posted,quota,
    remaining:quota?Math.max(0,quota-posted):Math.max(0,list.length-posted)};}
function currentMonthCursor(){
  const [y,m]=yangonDate().split("-").map(Number);
  return {year:y,month:m};}
function ensureCalendarCursor(){
  if(!calendarCursor)calendarCursor=currentMonthCursor();
  return calendarCursor;}
function clientColour(client){
  return /^#[0-9a-f]{6}$/i.test(client?.brand_colour||"")
    ?client.brand_colour:hashColour(client?.name||"ONE.A");}
function clientAvatarHtml(client,cls=""){
  const colour=clientColour(client);
  return `<span class="client-avatar ${cls}" style="background:${esc(colour)}"
    aria-hidden="true">${client?.logo_url
      ?`<img src="${esc(client.logo_url)}" alt="">`
      :esc(initials(client?.name||"?"))}</span>`;}
function calendarEntryForTask(task){
  if(!task)return null;
  return calendarEntries.find(e=>e.id===task.calendar_entry_id
    ||e.task_id===task.id)||null;}
function calendarBadge(task){
  const entry=calendarEntryForTask(task);
  if(!entry)return"";
  return `<span class="card-badge calendar-badge"
    title="${esc(t("task_calendar_date",{date:entry.entry_date}))}">
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2.5"/><path d="M3 10h18M8 3v4M16 3v4"/></svg>${esc(entry.entry_date.slice(5))}</span>`;}
function fmtCalDate(dateStr){
  const d=new Date(dateStr+"T00:00:00+06:30");
  return new Intl.DateTimeFormat(window.I18N&&I18N.lang==="my"?"my-MM":"en-GB",
    {timeZone:CFG.TIMEZONE||"Asia/Yangon",day:"numeric",month:"short",year:"numeric"}).format(d);}
function fmtMonthTitle(year,month){
  const d=new Date(Date.UTC(year,month-1,1));
  return new Intl.DateTimeFormat(window.I18N&&I18N.lang==="my"?"my-MM":"en-GB",
    {timeZone:"UTC",month:"long",year:"numeric"}).format(d);}

/* ---- dashboard widget ---- */
function renderClientsDashboard(){
  const wrap=$("dashClients");if(!wrap||!me)return;
  const cur=currentMonthCursor();
  const active=clients.filter(c=>c.status==="active");
  let planned=0,posted=0;
  clients.forEach(c=>{const st=monthStats(c,cur.year,cur.month);
    planned+=st.planned;posted+=st.posted;});
  const today=yangonDate();
  const limit=new Date(today+"T00:00:00+06:30");
  limit.setDate(limit.getDate()+7);
  const limitStr=yangonDate(limit);
  const upcoming=calendarEntries
    .filter(e=>e.entry_date>=today&&e.entry_date<=limitStr)
    .sort((a,b)=>(a.entry_date+" "+(a.entry_time||""))
      .localeCompare(b.entry_date+" "+(b.entry_time||""))).slice(0,6);
  wrap.innerHTML=`
    <div class="dash-client-stats">
      <span><b>${active.length}</b>${esc(t("dash_clients_active_label"))}</span>
      <span><b>${planned}</b>${esc(t("dash_clients_planned_label"))}</span>
      <span><b>${posted}</b>${esc(t("dash_clients_posted_label"))}</span>
    </div>
    <h4 class="panel-sub">${esc(t("dash_clients_upcoming"))}</h4>
    ${upcoming.length?`<div class="dash-upcoming">${upcoming.map(e=>{
      const c=clientById(e.client_id);
      return `<button type="button" class="dash-upcoming-row"
        data-dash-entry="${e.id}" data-dash-client="${e.client_id}">
        ${c?clientAvatarHtml(c,"small"):""}
        <span class="dash-upcoming-copy"><strong>${esc(e.title)}</strong>
        <small>${esc(c?c.name:"")} · ${esc(fmtCalDate(e.entry_date))}${e.entry_time?" · "+esc(e.entry_time.slice(0,5)):""}
        · ${esc(t("cal_platform_"+e.platform))} · ${esc(t("cal_format_"+e.format))}</small></span>
        <span class="cal-status-chip cal-st-${esc(e.status)}">${esc(t("cal_status_"+e.status))}</span>
      </button>`;}).join("")}</div>`
      :emptyState(t("dash_clients_none_upcoming"),"spark")}`;
  wrap.querySelectorAll("[data-dash-entry]").forEach(b=>b.onclick=()=>{
    const entry=calendarEntries.find(e=>e.id===b.dataset.dashEntry);
    if(entry){const [y,m]=entry.entry_date.split("-").map(Number);
      calendarCursor={year:y,month:m};}
    openClient(b.dataset.dashClient,"calendar");showView("clients");});
}

/* ---- list ---- */
function renderClients(){
  if(!me)return;
  const addBtn=$("addClientBtn");
  if(addBtn)addBtn.style.display=canEditClients()?"":"none";
  const filter=$("clientStatusFilter");
  if(filter){const v=filter.value;
    filter.innerHTML=`<option value="">${t("client_status_all")}</option>`+
      CLIENT_STATUSES.map(st=>`<option value="${st}">${t("client_status_"+st)}</option>`).join("");
    filter.value=v;}
  renderClientList();
  const detailOpen=!!selectedClient();
  $("clientsListSection").classList.toggle("hidden",detailOpen);
  $("clientDetailSection").classList.toggle("hidden",!detailOpen);
  if(detailOpen)renderClientDetail();
}
function renderClientList(){
  const grid=$("clientGrid");if(!grid)return;
  const q=($("clientSearch")?.value||"").toLowerCase();
  const fStatus=$("clientStatusFilter")?.value||"";
  const cur=currentMonthCursor();
  const list=clients.filter(c=>(!fStatus||c.status===fStatus)
    &&(!q||(c.name+" "+(c.industry||"")+" "+nameOf(c.account_manager_id))
      .toLowerCase().includes(q)))
    .sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  grid.innerHTML=list.length?list.map(c=>{
    const st=monthStats(c,cur.year,cur.month);
    const open=clientTasks(c).filter(x=>!["done","posted"].includes(x.status)).length;
    const pct=st.quota?Math.min(100,Math.round(st.posted/st.quota*100))
      :st.planned?Math.round(st.posted/st.planned*100):0;
    return `<button type="button" class="client-card" data-client-card="${c.id}"
      style="--client-colour:${esc(clientColour(c))}">
      <span class="client-card-top">${clientAvatarHtml(c)}
        <span class="client-card-name"><strong>${esc(c.name)}</strong>
        <small>${esc(c.industry||t("client_industry_unset"))}</small></span>
        <span class="client-status-pill cs-${esc(c.status)}">${esc(t("client_status_"+c.status))}</span>
      </span>
      <span class="client-card-meta">
        <span>${esc(c.account_manager_id?nameOf(c.account_manager_id):t("client_manager_unset"))}</span>
        <span>${esc(c.monthly_quota?t("client_quota_month",{n:c.monthly_quota}):t("client_quota_unset"))}</span>
      </span>
      <span class="client-progress" aria-hidden="true"><i style="width:${pct}%"></i></span>
      <span class="client-card-foot">
        <span>${esc(t("client_month_progress",{posted:st.posted,planned:st.planned}))}</span>
        <span>${esc(t("client_open_tasks",{n:open}))}</span>
      </span>
    </button>`;}).join("")
    :emptyState(t("client_none"),"spark");
  grid.querySelectorAll("[data-client-card]").forEach(b=>
    b.onclick=()=>openClient(b.dataset.clientCard,"overview"));
}
function openClient(id,tab="overview"){
  newClientDraft=null;selectedClientId=id;clientTab=tab;
  pendingClientLogo={value:"",dirty:false};lastClientDetailSig="";
  renderClients();
  window.scrollTo({top:0,behavior:"smooth"});}
function closeClientDetail(){
  selectedClientId=null;newClientDraft=null;lastClientDetailSig="";
  renderClients();}
function startNewClient(){
  if(!canEditClients())return;
  newClientDraft=blankClient("");
  selectedClientId=null;clientTab="overview";
  pendingClientLogo={value:"",dirty:false};lastClientDetailSig="";
  renderClients();
  $("clientNameInput")?.focus();}

/* ---- detail shell ---- */
function renderClientDetail(){
  const client=selectedClient();if(!client)return;
  const sig=JSON.stringify([client,clientTab,calendarCursor,calendarMode,
    calendarEntries.filter(e=>e.client_id===client.id),
    clientTasks(client).map(x=>[x.id,x.status,x.title]),
    profiles.map(p=>[p.id,p.display_name]),window.I18N?.lang,me.role]);
  const active=document.activeElement;
  const editingForm=active&&$("clientDetailSection")?.contains(active)
    &&["INPUT","TEXTAREA","SELECT"].includes(active.tagName)
    &&(clientTab==="overview"||clientTab==="notes");
  if(sig===lastClientDetailSig||editingForm)return;
  lastClientDetailSig=sig;
  document.querySelectorAll("[data-client-tab]").forEach(b=>{
    b.classList.toggle("active",b.dataset.clientTab===clientTab);
    b.setAttribute("aria-selected",String(b.dataset.clientTab===clientTab));});
  ["overview","calendar","tasks","notes"].forEach(tab=>{
    const pane=$("clientTab"+tab.charAt(0).toUpperCase()+tab.slice(1));
    if(pane)pane.classList.toggle("hidden",tab!==clientTab);});
  $("clientDetailHead").innerHTML=`
    <div class="client-detail-head" style="--client-colour:${esc(clientColour(client))}">
      ${clientAvatarHtml(client,"large")}
      <div class="client-detail-title">
        <h2>${esc(client.name||t("client_new"))}</h2>
        <p>${esc(client.industry||t("client_industry_unset"))}
          ${client.package_name?" · "+esc(client.package_name):""}</p>
      </div>
      <span class="client-status-pill cs-${esc(client.status)}">${esc(t("client_status_"+client.status))}</span>
      ${me.role==="owner"&&!newClientDraft
        ?`<button type="button" id="deleteClientBtn" class="btn danger">${esc(t("client_delete"))}</button>`:""}
    </div>`;
  const del=$("deleteClientBtn");
  if(del)del.onclick=deleteSelectedClient;
  if(clientTab==="overview")renderClientOverview(client);
  if(clientTab==="calendar")renderClientCalendar(client);
  if(clientTab==="tasks")renderClientTasks(client);
  if(clientTab==="notes")renderClientNotes(client);
}
function field(label,inner){
  return `<label><span>${esc(label)}</span>${inner}</label>`;}
function renderClientOverview(client){
  const pane=$("clientTabOverview"),edit=canEditClients(),dis=edit?"":"disabled";
  const logo=pendingClientLogo.dirty?pendingClientLogo.value:(client.logo_url||"");
  pane.innerHTML=`<section class="panel client-form-panel">
    <div class="panel-head"><div>
      <p class="panel-eyebrow">BRAND DATA</p>
      <h3>${esc(t("client_tab_overview"))}</h3>
      <p class="panel-hint">${esc(edit?t("client_overview_hint"):t("client_view_only"))}</p>
    </div></div>
    <div class="client-logo-row">
      <span class="client-avatar large" style="background:${esc(clientColour(client))}">
        ${logo?`<img src="${esc(logo)}" alt="">`:esc(initials(client.name||"?"))}</span>
      <div>
        <span class="muted small">${esc(t("client_f_logo"))}</span>
        <div class="row gap wrap">
          <label class="btn dark small-btn ${edit?"":"disabled-label"}" for="clientLogoInput">${esc(t("client_logo_upload"))}</label>
          <input id="clientLogoInput" type="file" accept="image/*" class="hidden" ${dis}>
          <button type="button" id="clientLogoRemove" class="btn ghost small-btn" ${dis}>${esc(t("client_logo_remove"))}</button>
        </div>
      </div>
      ${field(t("client_f_colour"),
        `<input id="clientColourInput" type="color" value="${esc(clientColour(client))}" ${dis}>`)}
    </div>
    <div class="profile-grid client-form-grid">
      ${field(t("client_f_name"),
        `<input id="clientNameInput" value="${esc(client.name)}" placeholder="${esc(t("client_f_name_ph"))}" ${dis}>`)}
      ${field(t("client_f_industry"),
        `<input id="clientIndustryInput" value="${esc(client.industry||"")}" placeholder="${esc(t("client_f_industry_ph"))}" ${dis}>`)}
      ${field(t("client_f_contact"),
        `<input id="clientContactInput" value="${esc(client.contact_person||"")}" placeholder="${esc(t("client_f_contact_ph"))}" ${dis}>`)}
      ${field(t("f_phone"),
        `<input id="clientPhoneInput" type="tel" value="${esc(client.phone||"")}" placeholder="09 xxx xxx xxx" ${dis}>`)}
      ${field(t("email"),
        `<input id="clientEmailInput" type="email" value="${esc(client.email||"")}" placeholder="brand@example.com" ${dis}>`)}
      ${field(t("client_f_package"),
        `<input id="clientPackageInput" value="${esc(client.package_name||"")}" placeholder="${esc(t("client_f_package_ph"))}" ${dis}>`)}
      ${field(t("client_f_quota"),
        `<input id="clientQuotaInput" type="number" min="0" max="999" step="1"
          value="${client.monthly_quota??""}" placeholder="—" ${dis}>`)}
      ${field(t("client_f_manager"),
        `<select id="clientManagerInput" ${dis}>
          <option value="">${esc(t("client_manager_unset"))}</option>
          ${profiles.filter(p=>p.active).map(p=>
            `<option value="${p.id}" ${client.account_manager_id===p.id?"selected":""}>${esc(p.display_name)} (${esc(ROLES[p.role]||"")})</option>`).join("")}
        </select>`)}
      ${field(t("client_f_start"),
        `<input id="clientStartInput" type="date" value="${esc(client.start_date||"")}" ${dis}>`)}
      ${field(t("client_f_status"),
        `<select id="clientStatusInput" ${dis}>
          ${CLIENT_STATUSES.map(st=>`<option value="${st}" ${client.status===st?"selected":""}>${esc(t("client_status_"+st))}</option>`).join("")}
        </select>`)}
      ${field(t("client_facebook"),
        `<input id="clientFacebookInput" value="${esc(client.facebook_url||"")}" placeholder="facebook.com/…" ${dis}>`)}
      ${field(t("client_tiktok"),
        `<input id="clientTiktokInput" value="${esc(client.tiktok_url||"")}" placeholder="tiktok.com/@…" ${dis}>`)}
      ${field(t("client_website"),
        `<input id="clientWebsiteInput" value="${esc(client.website||"")}" placeholder="https://…" ${dis}>`)}
    </div>
    ${field(t("client_f_notes"),
      `<textarea id="clientNotesInput" rows="4" placeholder="${esc(t("client_f_notes_ph"))}" ${dis}>${esc(client.notes||"")}</textarea>`)}
    <p id="clientError" class="error" role="alert"></p>
    ${edit?`<div class="row gap"><button type="button" id="saveClientBtn" class="btn primary">${esc(t("client_save"))}</button></div>`:""}
  </section>`;
  if(!edit)return;
  $("saveClientBtn").onclick=saveSelectedClient;
  $("clientLogoInput").addEventListener("change",async e=>{
    const file=e.target.files&&e.target.files[0];e.target.value="";
    if(!file)return;
    try{pendingClientLogo={value:await processProfilePhoto(file),dirty:true};
      lastClientDetailSig="";renderClientDetail();}
    catch(err){$("clientError").textContent=err.message||t("err_photo_read");}});
  $("clientLogoRemove").onclick=()=>{
    pendingClientLogo={value:"",dirty:true};
    lastClientDetailSig="";renderClientDetail();};
}
async function uploadClientLogo(clientId,dataUrl){
  const path="clients/"+clientId+"/"+uid()+".jpg";
  const{error}=await sb.storage.from("client-assets")
    .upload(path,dataUrlToBlob(dataUrl),
      {contentType:"image/jpeg",upsert:false});
  if(error)throw error;
  const{data,error:signError}=await sb.storage.from("client-assets")
    .createSignedUrl(path,60*60*24*3650);
  if(signError||!data?.signedUrl)throw signError||new Error("sign failed");
  return data.signedUrl;}
async function saveClientRecord(payload,id){
  if(DEMO){const d=demoDB();
    const row=d.clients.find(c=>c.id===id);
    if(row)Object.assign(row,payload,{updated_at:nowISO()});
    else d.clients.push({...blankClient(payload.name,id),...payload});
    // keep board labels in sync when a brand is renamed
    d.tasks.forEach(x=>{if(x.client_id===id)x.client_name=payload.name;});
    if(!demoSave(d))return null;
    return d.clients.find(c=>c.id===id);}
  const{data,error}=await sb.from("clients")
    .upsert({id,...payload},{onConflict:"id"}).select().single();
  if(error){toast(t("save_failed",{msg:error.message}));return null;}
  await sb.from("tasks").update({client_name:payload.name}).eq("client_id",id);
  return data;}
async function saveSelectedClient(){
  const client=selectedClient();if(!client||!canEditClients())return;
  const name=$("clientNameInput").value.trim();
  if(!name){$("clientError").textContent=t("client_name_required");
    $("clientNameInput").focus();return;}
  const quotaRaw=$("clientQuotaInput").value.trim();
  let logo=pendingClientLogo.dirty?pendingClientLogo.value:(client.logo_url||"");
  if(!DEMO&&logo&&logo.startsWith("data:")){
    try{logo=await uploadClientLogo(client.id,logo);}
    catch(e){$("clientError").textContent=t("err_image_upload",{msg:e.message||e});return;}}
  const payload={name,
    industry:$("clientIndustryInput").value.trim(),logo_url:logo,
    brand_colour:$("clientColourInput").value,
    contact_person:$("clientContactInput").value.trim(),
    phone:$("clientPhoneInput").value.trim(),
    email:$("clientEmailInput").value.trim(),
    facebook_url:$("clientFacebookInput").value.trim(),
    tiktok_url:$("clientTiktokInput").value.trim(),
    website:$("clientWebsiteInput").value.trim(),
    package_name:$("clientPackageInput").value.trim(),
    monthly_quota:quotaRaw===""?null:Math.max(0,parseInt(quotaRaw,10)||0),
    account_manager_id:$("clientManagerInput").value||null,
    start_date:$("clientStartInput").value||null,
    status:$("clientStatusInput").value,
    notes:$("clientNotesInput").value.trim()};
  const saved=await saveClientRecord(payload,client.id);
  if(!saved)return;
  newClientDraft=null;selectedClientId=client.id;
  pendingClientLogo={value:"",dirty:false};lastClientDetailSig="";
  toast(t("client_saved"));await loadAll();}
async function deleteSelectedClient(){
  const client=selectedClient();
  if(!client||me.role!=="owner"||newClientDraft)return;
  if(!confirm(t("client_delete_confirm",{name:client.name})))return;
  if(DEMO){const d=demoDB();
    d.clients=d.clients.filter(c=>c.id!==client.id);
    d.calendar=(d.calendar||[]).filter(e=>e.client_id!==client.id);
    d.tasks.forEach(x=>{if(x.client_id===client.id){
      x.client_id=null;x.calendar_entry_id=null;}});
    demoSave(d);}
  else{const{error}=await sb.from("clients").delete().eq("id",client.id);
    if(error){toast(t("save_failed",{msg:error.message}));return;}}
  toast(t("client_deleted"));closeClientDetail();await loadAll();}

/* ---- client tasks tab ---- */
function renderClientTasks(client){
  const pane=$("clientTabTasks");
  const list=clientTasks(client);
  pane.innerHTML=`<section class="panel">
    <div class="panel-head"><div>
      <p class="panel-eyebrow">WORKFLOW</p>
      <h3>${esc(t("client_tab_tasks"))}</h3>
      <p class="panel-hint">${esc(t("client_tasks_hint"))}</p></div>
      <button type="button" id="clientNewTaskBtn" class="btn primary">${esc(t("client_create_task"))}</button>
    </div>
    <div class="client-stage-counts">
      ${STATUSES.map(st=>`<span class="client-stage-chip">
        ${esc(statusLabel(st))} <b>${list.filter(x=>x.status===st).length}</b></span>`).join("")}
    </div>
    ${list.length?`<div class="client-task-list">${sortedTasks(list).map(x=>`
      <button type="button" class="client-task-row" data-client-task="${x.id}">
        <span class="client-task-copy"><strong>${esc(x.title)}</strong>
        <small>${esc(x.visual_caption||"")}${x.deadline?" · "+esc(fmtDT(x.deadline)):""}</small></span>
        ${calendarBadge(x)}
        <span class="label-chip">${esc(statusLabel(x.status))}</span>
        ${avatarHtml(x.assignee_id)}
      </button>`).join("")}</div>`
      :emptyState(t("client_no_tasks"),"spark")}
  </section>`;
  $("clientNewTaskBtn").onclick=()=>openTask(null,
    {client_id:client.id,client_name:client.name,status:"brief"});
  pane.querySelectorAll("[data-client-task]").forEach(b=>b.onclick=()=>{
    const task=tasks.find(x=>x.id===b.dataset.clientTask);
    if(task)openTask(task);});
}

/* ---- notes / assets tab ---- */
function assetRowHtml(asset={label:"",url:""},edit=true){
  const dis=edit?"":"disabled";
  return `<div class="asset-row">
    <input class="asset-label" value="${esc(asset.label||"")}"
      placeholder="${esc(t("client_asset_label_ph"))}" ${dis}>
    <input class="asset-url" value="${esc(asset.url||"")}"
      placeholder="${esc(t("client_asset_url_ph"))}" ${dis}>
    ${asset.url?`<a class="btn ghost small-btn" href="${esc(socialHref(asset.url))}"
      target="_blank" rel="noopener">${esc(t("client_open_link"))}</a>`:""}
    ${edit?`<button type="button" class="btn ghost small-btn asset-remove"
      aria-label="${esc(t("client_asset_remove"))}">✕</button>`:""}
  </div>`;}
function renderClientNotes(client){
  const pane=$("clientTabNotes"),edit=canEditClients(),dis=edit?"":"disabled";
  pane.innerHTML=`<section class="panel client-form-panel">
    <div class="panel-head"><div>
      <p class="panel-eyebrow">BRAND ASSETS</p>
      <h3>${esc(t("client_tab_notes"))}</h3>
      <p class="panel-hint">${esc(t("client_notes_hint"))}</p></div></div>
    <div class="profile-grid">
      ${field(t("client_guideline"),
        `<input id="clientGuidelineInput" value="${esc(client.guideline_url||"")}" placeholder="https://…" ${dis}>`)}
      ${field(t("client_drive"),
        `<input id="clientDriveInput" value="${esc(client.drive_url||"")}" placeholder="https://drive.google.com/…" ${dis}>`)}
    </div>
    <div class="row gap wrap client-link-actions">
      ${client.guideline_url?`<a class="btn ghost small-btn" target="_blank" rel="noopener"
        href="${esc(socialHref(client.guideline_url))}">${esc(t("client_guideline"))} ↗</a>`:""}
      ${client.drive_url?`<a class="btn ghost small-btn" target="_blank" rel="noopener"
        href="${esc(socialHref(client.drive_url))}">${esc(t("client_drive"))} ↗</a>`:""}
      ${client.facebook_url?`<a class="btn ghost small-btn" target="_blank" rel="noopener"
        href="${esc(socialHref(client.facebook_url))}">Facebook ↗</a>`:""}
      ${client.tiktok_url?`<a class="btn ghost small-btn" target="_blank" rel="noopener"
        href="${esc(socialHref(client.tiktok_url))}">TikTok ↗</a>`:""}
      ${client.website?`<a class="btn ghost small-btn" target="_blank" rel="noopener"
        href="${esc(socialHref(client.website))}">${esc(t("client_website"))} ↗</a>`:""}
    </div>
    <h4 class="panel-sub">${esc(t("client_assets"))}</h4>
    <div id="clientAssetRows" class="asset-rows">
      ${(client.assets||[]).length
        ?client.assets.map(a=>assetRowHtml(a,edit)).join("")
        :`<p class="muted small" id="clientAssetsNone">${esc(t("client_assets_none"))}</p>`}
    </div>
    ${edit?`<div class="row gap wrap">
      <button type="button" id="clientAssetAdd" class="btn ghost">${esc(t("client_asset_add"))}</button>
      <button type="button" id="clientNotesSave" class="btn primary">${esc(t("client_notes_save"))}</button>
    </div>`:""}
  </section>`;
  if(!edit)return;
  const bindRemove=()=>pane.querySelectorAll(".asset-remove").forEach(b=>
    b.onclick=()=>b.closest(".asset-row")?.remove());
  bindRemove();
  $("clientAssetAdd").onclick=()=>{
    $("clientAssetsNone")?.remove();
    $("clientAssetRows").insertAdjacentHTML("beforeend",assetRowHtml({},true));
    bindRemove();
    pane.querySelector(".asset-row:last-child .asset-label")?.focus();};
  $("clientNotesSave").onclick=async()=>{
    const assets=[...pane.querySelectorAll(".asset-row")].map(row=>({
      label:row.querySelector(".asset-label").value.trim(),
      url:row.querySelector(".asset-url").value.trim()}))
      .filter(a=>a.label||a.url);
    const saved=await saveClientRecord({
      name:client.name,
      guideline_url:$("clientGuidelineInput").value.trim(),
      drive_url:$("clientDriveInput").value.trim(),assets},client.id);
    if(!saved)return;
    lastClientDetailSig="";toast(t("client_notes_saved"));await loadAll();};
}

/* ---- content calendar ---- */
function calEntryChip(e){
  return `<button type="button" class="cal-chip cal-st-${esc(e.status)}"
    data-cal-entry="${e.id}" title="${esc(e.title)}">
    ${e.entry_time?`<b>${esc(e.entry_time.slice(0,5))}</b>`:""}${esc(e.title)}</button>`;}
function renderClientCalendar(client){
  const pane=$("clientTabCalendar");
  const cur=ensureCalendarCursor();
  const list=entriesForMonth(client,cur.year,cur.month);
  const st=monthStats(client,cur.year,cur.month);
  const pct=st.quota?Math.min(100,Math.round(st.posted/st.quota*100))
    :st.planned?Math.round(st.posted/st.planned*100):0;
  let body="";
  if(calendarMode==="list"){
    body=list.length?`<div class="cal-list">${list.map(e=>`
      <div class="cal-list-row" data-cal-row="${e.id}">
        <span class="cal-list-date"><b>${esc(e.entry_date.slice(8))}</b>
          <small>${esc(fmtCalDate(e.entry_date))}${e.entry_time?" · "+esc(e.entry_time.slice(0,5)):""}</small></span>
        <span class="cal-list-copy"><strong>${esc(e.title)}</strong>
          <small>${esc(t("cal_platform_"+e.platform))} · ${esc(t("cal_format_"+e.format))}
          ${e.assignee_id?" · "+esc(nameOf(e.assignee_id)):""}
          ${e.visual_caption?" · "+esc(e.visual_caption):""}</small></span>
        <span class="cal-status-chip cal-st-${esc(e.status)}">${esc(t("cal_status_"+e.status))}</span>
        ${e.task_id&&tasks.some(x=>x.id===e.task_id)
          ?`<button type="button" class="btn ghost small-btn" data-cal-task="${e.id}">${esc(t("cal_open_task"))}</button>`
          :`<button type="button" class="btn dark small-btn" data-cal-create-task="${e.id}">${esc(t("cal_create_task"))}</button>`}
      </div>`).join("")}</div>`
      :emptyState(t("cal_none_month"),"spark");
  }else{
    const first=new Date(Date.UTC(cur.year,cur.month-1,1));
    const lead=(first.getUTCDay()+6)%7; // Monday first
    const daysInMonth=new Date(Date.UTC(cur.year,cur.month,0)).getUTCDate();
    const prevDays=new Date(Date.UTC(cur.year,cur.month-1,0)).getUTCDate();
    const today=yangonDate();
    const weekdayFmt=new Intl.DateTimeFormat(
      window.I18N&&I18N.lang==="my"?"my-MM":"en-GB",
      {timeZone:"UTC",weekday:"short"});
    const heads=[...Array(7)].map((_,i)=>
      `<div class="cal-weekday">${esc(weekdayFmt.format(new Date(Date.UTC(2024,0,1+i))))}</div>`).join("");
    let cells="";
    for(let i=0;i<42;i++){
      const dayNum=i-lead+1;
      let y=cur.year,m=cur.month,d=dayNum,outside=false;
      if(dayNum<1){outside=true;d=prevDays+dayNum;
        m=cur.month-1;if(m<1){m=12;y--;}}
      else if(dayNum>daysInMonth){outside=true;d=dayNum-daysInMonth;
        m=cur.month+1;if(m>12){m=1;y++;}}
      const dateStr=y+"-"+String(m).padStart(2,"0")+"-"+String(d).padStart(2,"0");
      const dayEntries=clientEntries(client).filter(e=>e.entry_date===dateStr);
      cells+=`<div class="cal-cell ${outside?"outside":""} ${dateStr===today?"today":""}"
          data-cal-date="${dateStr}" role="button" tabindex="0"
          aria-label="${esc(fmtCalDate(dateStr))}">
        <span class="cal-daynum">${d}</span>
        <span class="cal-cell-entries">
          ${dayEntries.slice(0,3).map(calEntryChip).join("")}
          ${dayEntries.length>3?`<button type="button" class="cal-more"
            data-cal-more="1">${esc(t("cal_more",{n:dayEntries.length-3}))}</button>`:""}
        </span></div>`;
    }
    body=`<div class="cal-grid-wrap"><div class="cal-grid">${heads}${cells}</div></div>`;
  }
  pane.innerHTML=`<section class="panel cal-panel">
    <div class="cal-toolbar">
      <div class="cal-month-nav">
        <button type="button" id="calPrevBtn" class="btn ghost icon-btn"
          aria-label="${esc(t("cal_prev_month"))}">‹</button>
        <h3>${esc(fmtMonthTitle(cur.year,cur.month))}</h3>
        <button type="button" id="calNextBtn" class="btn ghost icon-btn"
          aria-label="${esc(t("cal_next_month"))}">›</button>
        <button type="button" id="calTodayBtn" class="btn ghost small-btn">${esc(t("cal_today"))}</button>
      </div>
      <div class="row gap wrap cal-actions">
        <div class="cal-mode-toggle" role="group" aria-label="${esc(t("cal_title"))}">
          <button type="button" data-cal-mode="month" class="${calendarMode==="month"?"active":""}">${esc(t("cal_view_month"))}</button>
          <button type="button" data-cal-mode="list" class="${calendarMode==="list"?"active":""}">${esc(t("cal_view_list"))}</button>
        </div>
        <button type="button" id="calCopyBtn" class="btn ghost">${esc(t("cal_copy"))}</button>
        <button type="button" id="calCsvBtn" class="btn ghost">${esc(t("cal_export_csv"))}</button>
        ${canEditCalendar()?`<button type="button" id="calAddBtn" class="btn primary">${esc(t("cal_add"))}</button>`:""}
      </div>
    </div>
    <div class="cal-summary">
      <span>${esc(t("cal_summary",{planned:st.planned,posted:st.posted,remaining:st.remaining}))}</span>
      ${st.quota?`<span>${esc(t("cal_quota_progress",{posted:st.posted,quota:st.quota}))}</span>`:""}
      <span class="client-progress cal-progress" aria-hidden="true"><i style="width:${pct}%"></i></span>
    </div>
    ${body}
  </section>`;
  const moveMonth=delta=>{
    let {year,month}=ensureCalendarCursor();
    month+=delta;
    if(month<1){month=12;year--;}if(month>12){month=1;year++;}
    calendarCursor={year,month};lastClientDetailSig="";renderClientDetail();};
  $("calPrevBtn").onclick=()=>moveMonth(-1);
  $("calNextBtn").onclick=()=>moveMonth(1);
  $("calTodayBtn").onclick=()=>{calendarCursor=currentMonthCursor();
    lastClientDetailSig="";renderClientDetail();};
  pane.querySelectorAll("[data-cal-mode]").forEach(b=>b.onclick=()=>{
    calendarMode=b.dataset.calMode;lastClientDetailSig="";renderClientDetail();});
  const addBtn=$("calAddBtn");
  if(addBtn)addBtn.onclick=()=>{
    const cur2=ensureCalendarCursor(),today=yangonDate();
    const inMonth=monthKeyOf(today)===cur2.year+"-"+String(cur2.month).padStart(2,"0");
    openCalendarEntry(null,inMonth?today
      :cur2.year+"-"+String(cur2.month).padStart(2,"0")+"-01");};
  $("calCopyBtn").onclick=copyCalendarMonth;
  $("calCsvBtn").onclick=exportCalendarCsv;
  pane.querySelectorAll("[data-cal-entry]").forEach(b=>b.onclick=e=>{
    e.stopPropagation();
    openCalendarEntry(calendarEntries.find(x=>x.id===b.dataset.calEntry));});
  pane.querySelectorAll("[data-cal-more]").forEach(b=>b.onclick=e=>{
    e.stopPropagation();calendarMode="list";
    lastClientDetailSig="";renderClientDetail();});
  pane.querySelectorAll("[data-cal-date]").forEach(cell=>{
    const open=()=>{if(canEditCalendar())openCalendarEntry(null,cell.dataset.calDate);};
    cell.onclick=open;
    cell.onkeydown=e=>{if(e.key==="Enter")open();};});
  pane.querySelectorAll("[data-cal-row]").forEach(row=>
    row.onclick=()=>openCalendarEntry(
      calendarEntries.find(x=>x.id===row.dataset.calRow)));
  pane.querySelectorAll("[data-cal-task]").forEach(b=>b.onclick=e=>{
    e.stopPropagation();
    const entry=calendarEntries.find(x=>x.id===b.dataset.calTask);
    const task=entry&&tasks.find(x=>x.id===entry.task_id);
    if(task)openTask(task);});
  pane.querySelectorAll("[data-cal-create-task]").forEach(b=>b.onclick=async e=>{
    e.stopPropagation();
    const entry=calendarEntries.find(x=>x.id===b.dataset.calCreateTask);
    if(entry)await createTaskFromCalendar(entry);});
}
function fillCalendarOptions(entry){
  const fill=(id,values,prefix,current)=>{
    $(id).innerHTML=values.map(v=>
      `<option value="${v}" ${current===v?"selected":""}>${esc(t(prefix+v))}</option>`).join("");};
  fill("calPlatform",CAL_PLATFORMS,"cal_platform_",entry?.platform||"facebook");
  fill("calFormat",CAL_FORMATS,"cal_format_",entry?.format||"static");
  fill("calStatus",CAL_STATUSES,"cal_status_",entry?.status||"idea");
  $("calAssignee").innerHTML=`<option value="">${esc(t("unassigned"))}</option>`+
    profiles.filter(p=>p.active).map(p=>
      `<option value="${p.id}" ${entry?.assignee_id===p.id?"selected":""}>${esc(p.display_name)} (${esc(ROLES[p.role]||"")})</option>`).join("");}
function openCalendarEntry(entry,dateStr){
  const client=selectedClient();if(!client)return;
  editingCalendarEntryId=entry?.id||null;
  $("calendarModalTitle").textContent=t(entry?"cal_entry_edit":"cal_entry_new");
  $("calendarModalClient").textContent=client.name+" · "+t("cal_title");
  $("calTitle").value=entry?.title||"";
  $("calDate").value=entry?.entry_date||dateStr||yangonDate();
  $("calTime").value=(entry?.entry_time||"").slice(0,5);
  $("calVisualCaption").value=entry?.visual_caption||"";
  $("calContentDirections").value=entry?.content_directions||"";
  $("calPostLink").value=entry?.post_link||"";
  $("calError").textContent="";
  fillCalendarOptions(entry);
  const task=entry?.task_id?tasks.find(x=>x.id===entry.task_id):null;
  $("calendarCreateTaskBtn").textContent=t(task?"cal_open_task":"cal_create_task");
  $("deleteCalendarBtn").classList.toggle("hidden",
    !(entry&&(me.role==="owner"||["account","hr"].includes(me.role)
      ||entry.created_by===me.id)));
  $("calendarModal").classList.remove("hidden");
  $("calTitle").focus();}
function closeCalendarEntry(){$("calendarModal").classList.add("hidden");}
async function saveCalendarRecord(payload,id){
  if(DEMO){const d=demoDB();
    const row=(d.calendar||[]).find(e=>e.id===id);
    if(row)Object.assign(row,payload,{updated_at:nowISO()});
    else d.calendar.push({id,created_by:me.id,task_id:null,
      created_at:nowISO(),...payload});
    if(!demoSave(d))return null;
    return d.calendar.find(e=>e.id===id);}
  const{data,error}=await sb.from("content_calendar")
    .upsert({id,...payload},{onConflict:"id"}).select().single();
  if(error){toast(t("save_failed",{msg:error.message}));return null;}
  return data;}
async function saveCalendarEntry(){
  const client=selectedClient();if(!client)return null;
  const title=$("calTitle").value.trim(),date=$("calDate").value;
  if(!title){$("calError").textContent=t("cal_title_required");
    $("calTitle").focus();return null;}
  if(!date){$("calError").textContent=t("cal_date_required");
    $("calDate").focus();return null;}
  const existing=calendarEntries.find(e=>e.id===editingCalendarEntryId);
  const payload={client_id:client.id,entry_date:date,
    entry_time:$("calTime").value||null,title,
    platform:$("calPlatform").value,format:$("calFormat").value,
    status:$("calStatus").value,
    visual_caption:$("calVisualCaption").value.trim(),
    content_directions:$("calContentDirections").value.trim(),
    assignee_id:$("calAssignee").value||null,
    post_link:$("calPostLink").value.trim(),
    task_id:existing?.task_id||null,
    created_by:existing?.created_by||me.id};
  const saved=await saveCalendarRecord(payload,editingCalendarEntryId||uid());
  if(!saved)return null;
  editingCalendarEntryId=saved.id;
  await logActivity("calendar_saved",
    "Content Calendar: "+client.name+" — "+title,client.name,
    "content_calendar",saved.id);
  return saved;}
async function deleteCalendarEntry(){
  const entry=calendarEntries.find(e=>e.id===editingCalendarEntryId);
  if(!entry||!confirm(t("cal_delete_confirm")))return;
  if(DEMO){const d=demoDB();
    d.calendar=(d.calendar||[]).filter(e=>e.id!==entry.id);
    d.tasks.forEach(x=>{if(x.calendar_entry_id===entry.id)x.calendar_entry_id=null;});
    demoSave(d);}
  else{const{error}=await sb.from("content_calendar").delete().eq("id",entry.id);
    if(error){toast(t("save_failed",{msg:error.message}));return;}}
  closeCalendarEntry();lastClientDetailSig="";
  toast(t("cal_deleted"));await loadAll();}
async function createTaskFromCalendar(entry){
  const client=clientById(entry.client_id)||selectedClient();
  if(!client)return null;
  const existing=entry.task_id?tasks.find(x=>x.id===entry.task_id):null;
  if(existing){openTask(existing);return existing;}
  const deadline=new Date(entry.entry_date+"T"
    +(entry.entry_time?entry.entry_time.slice(0,5):"17:00")+":00+06:30").toISOString();
  const created=await createTask({title:entry.title,client_name:client.name,
    client_id:client.id,calendar_entry_id:entry.id,
    visual_caption:entry.visual_caption||"",
    content_directions:entry.content_directions||"",
    status:"brief",priority:"normal",assignee_id:entry.assignee_id||null,
    deadline,attachment_url:entry.post_link||""});
  if(!created)return null;
  await saveCalendarRecord({client_id:client.id,entry_date:entry.entry_date,
    entry_time:entry.entry_time||null,title:entry.title,
    platform:entry.platform,format:entry.format,status:entry.status,
    visual_caption:entry.visual_caption||"",
    content_directions:entry.content_directions||"",
    assignee_id:entry.assignee_id||null,post_link:entry.post_link||"",
    task_id:created.id,created_by:entry.created_by||me.id},entry.id);
  toast(t("cal_task_created"));lastClientDetailSig="";
  await loadAll();
  return tasks.find(x=>x.id===created.id)||created;}
function buildCalendarText(client,year,month){
  const list=entriesForMonth(client,year,month);
  const lines=[client.name+" — "+t("cal_title")+" · "+fmtMonthTitle(year,month),""];
  if(!list.length)lines.push(t("cal_none_month"));
  list.forEach(e=>{
    lines.push(e.entry_date+(e.entry_time?" "+e.entry_time.slice(0,5):"")
      +" | "+t("cal_platform_"+e.platform)+" | "+t("cal_format_"+e.format)
      +" | "+e.title+" | "+t("cal_status_"+e.status)
      +(e.assignee_id?" | "+nameOf(e.assignee_id):""));
    if(e.visual_caption)lines.push("  Visual Caption: "+e.visual_caption);
    if(e.content_directions)lines.push("  Content Directions: "+e.content_directions);
    if(e.post_link)lines.push("  "+e.post_link);});
  return lines.join("\n");}
function csvCell(v){
  const s=String(v??"");
  return /[",\n]/.test(s)?'"'+s.replace(/"/g,'""')+'"':s;}
function buildCalendarCsv(client,year,month){
  const head=["Client","Date","Time","Platform","Format","Title","Visual Caption",
    "Content Directions","Status","Assignee","Post link","Task stage"];
  const rows=entriesForMonth(client,year,month).map(e=>{
    const task=e.task_id?tasks.find(x=>x.id===e.task_id):null;
    return [client.name,e.entry_date,(e.entry_time||"").slice(0,5),
      t("cal_platform_"+e.platform),t("cal_format_"+e.format),e.title,
      e.visual_caption||"",e.content_directions||"",t("cal_status_"+e.status),
      e.assignee_id?nameOf(e.assignee_id):"",e.post_link||"",
      task?statusLabel(task.status):""].map(csvCell).join(",");});
  return [head.map(csvCell).join(","),...rows].join("\n");}
async function copyCalendarMonth(){
  const client=selectedClient();if(!client)return;
  const cur=ensureCalendarCursor();
  const text=buildCalendarText(client,cur.year,cur.month);
  try{await navigator.clipboard.writeText(text);toast(t("cal_copied"));}
  catch(e){toast(t("report_copy_failed"));}}
function exportCalendarCsv(){
  const client=selectedClient();if(!client)return;
  const cur=ensureCalendarCursor();
  const csv="\ufeff"+buildCalendarCsv(client,cur.year,cur.month);
  const name=(client.name||"client").replace(/[^\w-]+/g,"-")
    +"-content-calendar-"+cur.year+"-"+String(cur.month).padStart(2,"0")+".csv";
  const a=document.createElement("a");
  a.href=URL.createObjectURL(new Blob([csv],{type:"text/csv;charset=utf-8"}));
  a.download=name;document.body.appendChild(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(a.href),1000);}
window.Clients={openClient,closeClientDetail,startNewClient,saveSelectedClient,
  saveCalendarEntry,createTaskFromCalendar,buildCalendarText,buildCalendarCsv,
  monthStats,seedClients,blankClient,
  _state:()=>({clients,calendarEntries,selectedClientId,clientTab,calendarCursor})};


/* ---------------- VIRTUAL OFFICE ROOM ----------------
   2D office scene (CSS/SVG only). Presence modes drive avatar position:
   check-in -> own desk, Work Mode -> typing at desk, Break -> dining room
   at the back, Meeting -> meeting corner, Games -> sofa corner,
   Away -> wandering the walkway, check-out -> walks out the door.
   Demo: seeded teammates simulate movement (labelled in the UI).
   Real: public.presence rows (own-row write, team read) + realtime. */
const ROOM_MODES=["out","desk","work","break","meeting","games","away"];
const ROOM_MODE_ICONS={out:"○",desk:"▦",work:"⌨",break:"◉",meeting:"◎",games:"◆",away:"↝"};
const ROOM_MODE_ZONE={out:"entrance",desk:"desks",work:"desks",break:"dining",
  meeting:"meeting",games:"games",away:"corridor"};
const ROOM_PROFILE_STATUS={out:"available",desk:"available",work:"busy",
  break:"available",meeting:"meeting",games:"available",away:"available"};
const ROOM_DESKS=[];
[52,68,84].forEach(y=>[15,29,43,57].forEach(x=>ROOM_DESKS.push({x,y})));
const ROOM_SPOTS={
  entrance:[{x:50,y:94},{x:44,y:94},{x:56,y:94},{x:38,y:94},{x:62,y:94}],
  meeting:[{x:11,y:15},{x:17,y:11},{x:23,y:15},{x:11,y:24},{x:23,y:24},{x:17,y:27}],
  dining:[{x:65,y:15},{x:75,y:13},{x:85,y:15},{x:65,y:25},{x:75,y:27},{x:85,y:25},{x:92,y:20}],
  games:[{x:80,y:66},{x:88,y:66},{x:80,y:79},{x:88,y:79},{x:84,y:88}],
  corridor:[{x:24,y:36},{x:42,y:36},{x:60,y:36},{x:72,y:44},{x:72,y:58},{x:34,y:94},{x:66,y:94}]};
let roomAvatarPos={}, roomSelectedId=null, roomSceneLang="";
let roomTimerInt=null, roomWanderInt=null, roomWanderStep=0;

function seedDemoPresence(profileList){
  const today=yangonDate(),now=Date.now();
  const seed={ "demo-owner":{mode:"work",mins:42,breaks:1,breakMins:12},
    "demo-hr":{mode:"meeting",mins:18,breaks:0,breakMins:0},
    "demo-account":{mode:"desk",mins:25,breaks:1,breakMins:15},
    "demo-content":{mode:"work",mins:55,breaks:1,breakMins:10},
    "demo-graphic":{mode:"break",mins:6,breaks:2,breakMins:18} };
  return (profileList||[]).map(p=>{
    const cfg=seed[p.id]||{mode:"out",mins:0,breaks:0,breakMins:0};
    return {user_id:p.id,mode:cfg.mode,zone:ROOM_MODE_ZONE[cfg.mode],
      work_date:today,mode_since:new Date(now-cfg.mins*60000).toISOString(),
      break_count:cfg.breaks,break_total_seconds:cfg.breakMins*60,
      work_total_seconds:cfg.mode==="work"?cfg.mins*60:0,
      updated_at:nowISO()};});
}
function ensureDemoPresenceDay(d){
  const today=yangonDate();
  const stale=(d.presence||[]).some(r=>r.work_date!==today);
  if(!stale&&(d.presence||[]).length)return;
  const fresh=seedDemoPresence(d.profiles||[]);
  /* Keep the current user's same-day row if it exists; reset demo teammates. */
  d.presence=fresh;
  if(Array.isArray(d.presence_log))
    d.presence_log=d.presence_log.filter(x=>x.work_date===today);
}
function roomDeskIndex(profileId){
  const list=profiles.filter(p=>p.active!==false);
  const i=list.findIndex(p=>p.id===profileId);
  return i<0?0:i%ROOM_DESKS.length;
}
function roomSpotFor(profile,mode){
  const list=profiles.filter(p=>p.active!==false);
  const idx=Math.max(0,list.findIndex(p=>p.id===profile.id));
  if(mode==="desk"||mode==="work"){
    const d=ROOM_DESKS[roomDeskIndex(profile.id)];
    const overflow=Math.floor(idx/ROOM_DESKS.length);
    return {x:d.x+(overflow?2.2:0),y:d.y+5.2};
  }
  const spots=ROOM_SPOTS[ROOM_MODE_ZONE[mode]]||ROOM_SPOTS.corridor;
  return spots[idx%spots.length];
}
function attendanceToday(userId){
  return attendance.find(a=>a.user_id===userId&&a.work_date===yangonDate())||null;
}
function checkedInNow(userId){
  const a=attendanceToday(userId);
  return !!(a&&a.check_in&&!a.check_out);
}
function presenceRow(userId){
  return presenceRows.find(r=>r.user_id===userId&&r.work_date===yangonDate())||null;
}
function roomModeOf(profile){
  const row=presenceRow(profile.id);
  if(row&&ROOM_MODES.includes(row.mode)){
    /* Attendance wins for the current user / real mode. */
    if(!DEMO||profile.id===(me&&me.id)){
      if(!checkedInNow(profile.id))return "out";
      if(row.mode==="out"){
        const att=attendanceToday(profile.id);
        /* An explicit walk-out after check-in wins; a stale "out" row
           from before check-in means the avatar should be at the desk. */
        return att&&row.explicit_out&&row.updated_at>att.check_in?"out":"desk";
      }
    }
    return row.mode;
  }
  if(checkedInNow(profile.id))return "desk";
  return "out";
}
function roomPeople(){
  return profiles.filter(p=>p.active!==false)
    .map(p=>({profile:p,mode:roomModeOf(p),row:presenceRow(p.id),
      attendance:attendanceToday(p.id)}));
}
function roomInOffice(){
  return roomPeople().filter(x=>x.mode!=="out");
}
function fmtRoomDuration(seconds){
  seconds=Math.max(0,Math.floor(seconds||0));
  const h=Math.floor(seconds/3600),m=Math.floor(seconds%3600/60),s=seconds%60;
  if(h)return h+"h "+String(m).padStart(2,"0")+"m";
  if(m)return m+"m "+String(s).padStart(2,"0")+"s";
  return s+"s";
}
function roomModeElapsed(row){
  if(!row||!row.mode_since)return 0;
  return Math.max(0,(Date.now()-new Date(row.mode_since).getTime())/1000);
}
function roomBreakStats(userId,date,now=new Date()){
  const row=presenceRows.find(r=>r.user_id===userId&&r.work_date===date);
  if(!row)return {count:0,minutes:0,workMinutes:0};
  let breakSec=Number(row.break_total_seconds)||0;
  let workSec=Number(row.work_total_seconds)||0;
  const elapsed=row.mode_since
    ?Math.max(0,(now-new Date(row.mode_since))/1000):0;
  if(row.mode==="break")breakSec+=elapsed;
  if(row.mode==="work")workSec+=elapsed;
  return {count:Number(row.break_count)||0,
    minutes:Math.round(breakSec/60),workMinutes:Math.round(workSec/60)};
}
function roomAvatarHtml(person){
  const p=person.profile,mode=person.mode;
  const bodyColour=hashColour(p.display_name);
  return `<button type="button" class="room-avatar mode-${mode}${me&&p.id===me.id?" is-me":""}"
      data-room-avatar="${esc(p.id)}" data-mode="${mode}" data-zone="${ROOM_MODE_ZONE[mode]}"
      aria-label="${esc(p.display_name)} — ${esc(t("room_mode_"+mode))}">
    <span class="room-avatar-bubble" aria-hidden="true">${ROOM_MODE_ICONS[mode]}</span>
    <span class="room-avatar-figure" aria-hidden="true">
      <span class="room-avatar-head">${avatarInner(p)}</span>
      <span class="room-avatar-body" style="background:${bodyColour}"></span>
      <span class="room-avatar-legs"><i></i><i></i></span>
      ${mode==="work"?'<span class="room-laptop"></span>':""}
      ${mode==="break"?'<span class="room-plate"><i></i></span>':""}
    </span>
    <span class="room-avatar-name">${esc(p.display_name.split(" ")[0])}</span>
    <span class="room-avatar-shadow" aria-hidden="true"></span>
  </button>`;
}
function buildOfficeScene(){
  const scene=$("officeScene");if(!scene)return;
  const lang=window.I18N?I18N.lang:"my";
  if(scene.dataset.built==="1"&&roomSceneLang===lang)return;
  roomSceneLang=lang;scene.dataset.built="1";
  const desks=ROOM_DESKS.map((d,i)=>`
    <div class="office-desk" style="left:${((d.x-4)/63*100).toFixed(1)}%;top:${((d.y-42)/52*100).toFixed(1)}%" aria-hidden="true">
      <span class="desk-monitor"><i></i></span><span class="desk-top"></span>
      <span class="desk-chair"></span><span class="desk-num">${i+1}</span>
    </div>`).join("");
  scene.innerHTML=`
    <div class="office-floor" aria-hidden="true"></div>
    <div class="office-zone zone-meeting"><span class="zone-label">${esc(t("room_zone_meeting"))}</span>
      <div class="meeting-table" aria-hidden="true"><i></i><i></i><i></i></div>
      <div class="office-board" aria-hidden="true">ONE.A</div></div>
    <div class="office-zone zone-dining"><span class="zone-label">${esc(t("room_zone_dining"))}</span>
      <div class="dining-table" aria-hidden="true">
        <span class="food-plate f1"></span><span class="food-plate f2"></span>
        <span class="food-plate f3"></span><span class="coffee-cup c1"></span>
        <span class="coffee-cup c2"></span></div>
      <div class="dining-counter" aria-hidden="true"><i></i><i></i><i></i></div></div>
    <div class="office-zone zone-desks"><span class="zone-label">${esc(t("room_zone_desks"))}</span>${desks}</div>
    <div class="office-zone zone-games"><span class="zone-label">${esc(t("room_zone_games"))}</span>
      <div class="office-sofa" aria-hidden="true"><i></i><i></i></div>
      <div class="office-tv" aria-hidden="true">ONE</div>
      <div class="office-rug" aria-hidden="true"></div></div>
    <div class="office-corridor" aria-hidden="true"><span>${esc(t("room_zone_corridor"))}</span></div>
    <div class="office-wall-sign" aria-hidden="true"><span class="wall-logo">1</span>
      <span><b>ONE.A</b><small>ONE TEAM, ONE VISION.</small></span></div>
    <div class="office-plant plant-a" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="office-plant plant-b" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="office-plant plant-c" aria-hidden="true"><i></i><i></i><i></i></div>
    <div class="office-door" aria-hidden="true"><span>${esc(t("room_zone_entrance"))}</span><i></i></div>
    <div id="roomAvatarLayer" class="room-avatar-layer"></div>`;
}
function roomWaypointPath(from,to){
  if(reducedMotion())return [to];
  const pts=[from];
  const corridorY=36;
  const fromZoneY=from.y<32,toZoneY=to.y<32;
  if(Math.abs(from.x-to.x)>3&&(fromZoneY!==toZoneY||from.y>88||to.y>88)){
    pts.push({x:from.x,y:corridorY});
    pts.push({x:to.x,y:corridorY});
  }else if(Math.abs(from.y-to.y)>18){
    pts.push({x:from.x,y:corridorY});
    pts.push({x:to.x,y:corridorY});
  }
  pts.push(to);
  return pts.filter((pt,i)=>i===0
    ||Math.abs(pt.x-pts[i-1].x)>0.5||Math.abs(pt.y-pts[i-1].y)>0.5);
}
function moveRoomAvatar(el,profileId,to,animate=true){
  const from=roomAvatarPos[profileId]||{x:50,y:94};
  roomAvatarPos[profileId]={...to};
  el.dataset.x=String(to.x);el.dataset.y=String(to.y);
  clearTimeout(el._roomMoveTimer);
  if(!animate||reducedMotion()){
    el.classList.remove("walking");
    el.style.left=to.x+"%";el.style.top=to.y+"%";
    el.style.zIndex=String(20+Math.round(to.y));
    return;
  }
  const path=roomWaypointPath(from,to);
  let i=1;
  const step=()=>{
    if(i>=path.length){el.classList.remove("walking");return;}
    const prev=path[i-1],next=path[i];
    const dist=Math.hypot(next.x-prev.x,next.y-prev.y);
    const dur=Math.max(280,Math.min(1500,dist*34));
    el.classList.add("walking");
    el.classList.toggle("facing-left",next.x<prev.x-0.5);
    el.style.transitionDuration=dur+"ms";
    el.style.left=next.x+"%";el.style.top=next.y+"%";
    el.style.zIndex=String(20+Math.round(next.y));
    i++;
    el._roomMoveTimer=setTimeout(step,dur+30);
  };
  /* Start from the stored position so transitions have somewhere to go. */
  el.style.transitionDuration="0ms";
  el.style.left=from.x+"%";el.style.top=from.y+"%";
  void el.offsetWidth;
  step();
}
function renderRoomAvatars(people){
  const layer=$("roomAvatarLayer");if(!layer)return;
  const inOffice=people.filter(x=>x.mode!=="out");
  const seen=new Set();
  inOffice.forEach(person=>{
    const p=person.profile;seen.add(p.id);
    let el=layer.querySelector(`[data-room-avatar="${CSS.escape(p.id)}"]`);
    const target=roomSpotFor(p,person.mode);
    if(!el){
      const wrap=document.createElement("div");
      wrap.innerHTML=roomAvatarHtml(person);
      el=wrap.firstElementChild;
      layer.appendChild(el);
      el.onclick=()=>openRoomAvatarCard(p.id);
      /* New arrivals walk in from the entrance door. */
      roomAvatarPos[p.id]={x:50,y:94};
      moveRoomAvatar(el,p.id,target,true);
    }else{
      const prevMode=el.dataset.mode;
      if(prevMode!==person.mode){
        const wrap=document.createElement("div");
        wrap.innerHTML=roomAvatarHtml(person);
        const fresh=wrap.firstElementChild;
        fresh.style.left=el.style.left;fresh.style.top=el.style.top;
        fresh.style.zIndex=el.style.zIndex;
        el.replaceWith(fresh);el=fresh;
        el.onclick=()=>openRoomAvatarCard(p.id);
      }
      moveRoomAvatar(el,p.id,target,true);
    }
  });
  layer.querySelectorAll("[data-room-avatar]").forEach(el=>{
    if(!seen.has(el.dataset.roomAvatar)){
      const id=el.dataset.roomAvatar;
      moveRoomAvatar(el,id,{x:50,y:96},true);
      setTimeout(()=>{el.remove();delete roomAvatarPos[id];},
        reducedMotion()?0:1700);
    }});
}
function roomPersonRow(person){
  const p=person.profile;
  return `<button type="button" class="room-person-row" data-room-person="${esc(p.id)}">
    ${avatarHtml(p.id)}
    <span class="room-person-meta"><b>${esc(p.display_name)}</b>
    <small>${esc(ROLES[p.role]||"")} · ${esc(t("room_mode_"+person.mode))}</small></span>
    <span class="room-person-icon mode-${person.mode}" aria-hidden="true">${ROOM_MODE_ICONS[person.mode]}</span>
  </button>`;
}
function renderRoom(){
  if(!me||!$("officeScene"))return;
  buildOfficeScene();
  const people=roomPeople();
  const inOffice=people.filter(x=>x.mode!=="out");
  const out=people.filter(x=>x.mode==="out");
  renderRoomAvatars(people);
  const summary=$("roomPresenceSummary");
  if(summary)summary.innerHTML=`<strong>${inOffice.length}</strong>
    <span>${esc(t("room_in_count",{n:inOffice.length}))}</span>
    <span class="room-summary-avatars">${inOffice.slice(0,8)
      .map(x=>avatarHtml(x.profile.id)).join("")}</span>`;
  const badge=$("roomNavBadge");
  if(badge){badge.textContent=String(inOffice.length);
    badge.classList.toggle("hidden",inOffice.length===0);}
  $("roomInList").innerHTML=inOffice.length
    ?inOffice.map(roomPersonRow).join("")
    :emptyState(t("room_none_in"),"spark");
  $("roomOutList").innerHTML=out.length
    ?out.map(roomPersonRow).join("")
    :emptyState(t("room_everyone_in"),"spark");
  document.querySelectorAll("[data-room-person]").forEach(b=>
    b.onclick=()=>openRoomAvatarCard(b.dataset.roomPerson));
  const myMode=roomModeOf(me);
  const checked=checkedInNow(me.id);
  $("roomMyModeLabel").textContent=t("room_mode_"+myMode);
  document.querySelectorAll("[data-room-mode]").forEach(b=>{
    b.classList.toggle("active",b.dataset.roomMode===myMode);
    b.disabled=!checked;
    b.setAttribute("aria-pressed",String(b.dataset.roomMode===myMode));});
  const checkBtn=$("roomCheckInBtn");
  if(checkBtn)checkBtn.classList.toggle("hidden",checked);
  const note=$("roomDemoNote");
  if(note)note.classList.toggle("hidden",!DEMO);
  updateRoomTimers();
  if(roomSelectedId)renderRoomAvatarCard(roomSelectedId,false);
  startRoomLoops();
}
function updateRoomTimers(){
  const el=$("roomModeTimer");if(!el||!me)return;
  const row=presenceRow(me.id),mode=roomModeOf(me);
  if(mode==="out"||!row){el.textContent="";return;}
  const elapsed=fmtRoomDuration(roomModeElapsed(row));
  const stats=roomBreakStats(me.id,yangonDate());
  el.textContent=(mode==="work"?t("room_work_timer",{time:elapsed})
    :mode==="break"?t("room_break_timer",{time:elapsed})
    :t("room_mode_timer",{mode:t("room_mode_"+mode),time:elapsed}))
    +" · "+t("room_break_total",{n:stats.count,mins:stats.minutes});
}
function renderRoomDashboard(){
  const wrap=$("dashRoom");if(!wrap||!me)return;
  const inOffice=roomInOffice();
  const badge=$("roomNavBadge");
  if(badge){badge.textContent=String(inOffice.length);
    badge.classList.toggle("hidden",inOffice.length===0);}
  if(!inOffice.length){
    wrap.innerHTML=emptyState(t("dash_room_empty"),"spark")
      +`<button type="button" class="btn primary room-dash-open" data-room-open>${esc(t("dash_room_open"))}</button>`;
  }else{
    const counts={};
    inOffice.forEach(x=>counts[x.mode]=(counts[x.mode]||0)+1);
    wrap.innerHTML=`<div class="room-dash-strip">
      <div class="room-dash-avatars">${inOffice.slice(0,10).map(x=>
        `<span class="room-dash-avatar" title="${esc(x.profile.display_name)} — ${esc(t("room_mode_"+x.mode))}">
          ${avatarHtml(x.profile.id)}<i class="mode-${x.mode}">${ROOM_MODE_ICONS[x.mode]}</i></span>`).join("")}</div>
      <div class="room-dash-meta"><strong>${esc(t("dash_room_in",{n:inOffice.length}))}</strong>
        <span>${Object.keys(counts).map(m=>
          `${esc(t("room_mode_"+m))} ${counts[m]}`).join(" · ")}</span></div>
      <button type="button" class="btn primary" data-room-open>${esc(t("dash_room_open"))}</button>
    </div>`;
  }
  wrap.querySelectorAll("[data-room-open]").forEach(b=>
    b.onclick=()=>showView("room"));
}
function openRoomAvatarCard(profileId){
  roomSelectedId=profileId;
  renderRoomAvatarCard(profileId,true);
}
function renderRoomAvatarCard(profileId,focusCard=true){
  const card=$("roomAvatarCard");if(!card)return;
  const person=roomPeople().find(x=>x.profile.id===profileId);
  if(!person){card.classList.add("hidden");return;}
  const p=person.profile,pos=roomAvatarPos[p.id]||roomSpotFor(p,person.mode);
  card.classList.remove("hidden");
  card.style.left=Math.min(88,Math.max(12,pos.x))+"%";
  card.style.top=Math.max(4,pos.y-16)+"%";
  card.innerHTML=`
    <button type="button" class="room-card-close" data-room-card-close aria-label="Close">✕</button>
    <div class="room-card-head">${avatarHtml(p.id)}
      <div><strong>${esc(p.display_name)}</strong>
      <span>${esc(ROLES[p.role]||"")}${p.title?" · "+esc(p.title):""}</span></div></div>
    <p class="room-card-mode mode-${person.mode}">${ROOM_MODE_ICONS[person.mode]}
      ${esc(t("room_mode_"+person.mode))}</p>
    <p class="muted small">${person.attendance&&person.attendance.check_in
      ?esc(t("room_checked_in_at",{time:fmtDT(person.attendance.check_in)}))
      :esc(t("room_not_checked_in"))}</p>
    <div class="row gap">
      <button type="button" class="btn primary small-btn" data-room-message>${esc(t("room_message"))}</button>
      <button type="button" class="btn ghost small-btn" data-room-profile>${esc(t("room_view_profile"))}</button>
    </div>`;
  card.querySelector("[data-room-card-close]").onclick=()=>{
    roomSelectedId=null;card.classList.add("hidden");};
  card.querySelector("[data-room-message]").onclick=()=>{
    card.classList.add("hidden");showView("chat");
    const input=$("msgInput");
    if(input){input.value="@"+p.display_name.split(" ")[0]+" ";input.focus();}};
  card.querySelector("[data-room-profile]").onclick=()=>{
    card.classList.add("hidden");openMemberProfile(p.id);};
  if(focusCard&&currentView!=="room")showView("room");
}
async function setRoomMode(mode,opts={}){
  if(!me||!ROOM_MODES.includes(mode))return false;
  if(mode!=="out"&&!checkedInNow(me.id)&&!opts.force){
    toast(t("room_checkin_first"));showView("attendance");return false;
  }
  const today=yangonDate(),now=new Date();
  const prev=presenceRow(me.id);
  const prevMode=prev?prev.mode:"out";
  let breakTotal=Number(prev?.break_total_seconds)||0;
  let workTotal=Number(prev?.work_total_seconds)||0;
  let breakCount=Number(prev?.break_count)||0;
  if(prev&&prev.mode_since){
    const elapsed=Math.max(0,(now-new Date(prev.mode_since))/1000);
    if(prevMode==="break")breakTotal+=elapsed;
    if(prevMode==="work")workTotal+=elapsed;
  }
  if(mode==="break"&&prevMode!=="break")breakCount+=1;
  const spot=roomSpotFor(me,mode);
  const row={user_id:me.id,mode,zone:ROOM_MODE_ZONE[mode],work_date:today,
    x:spot.x,y:spot.y,mode_since:now.toISOString(),explicit_out:mode==="out",
    break_count:breakCount,break_total_seconds:Math.round(breakTotal),
    work_total_seconds:Math.round(workTotal),updated_at:now.toISOString()};
  presenceRows=presenceRows.filter(r=>!(r.user_id===me.id&&r.work_date===today));
  presenceRows.push(row);
  me.status=ROOM_PROFILE_STATUS[mode];
  const mine=profiles.find(p=>p.id===me.id);
  if(mine)mine.status=me.status;
  if(DEMO){
    const d=demoDB();
    d.presence=(d.presence||[]).filter(r=>!(r.user_id===me.id&&r.work_date===today));
    d.presence.push(row);
    if(!Array.isArray(d.presence_log))d.presence_log=[];
    d.presence_log.push({id:uid(),user_id:me.id,mode,work_date:today,
      started_at:now.toISOString()});
    const prof=d.profiles.find(p=>p.id===me.id);
    if(prof)prof.status=me.status;
    demoSave(d);
  }else if(sb){
    const{error}=await sb.from("presence").upsert(row,{onConflict:"user_id,work_date"});
    if(error)toast(t("save_failed",{msg:error.message}));
    await sb.from("profiles").update({status:me.status}).eq("id",me.id);
  }
  renderMe();renderRoom();renderRoomDashboard();
  if(!opts.silent&&prevMode!==mode){
    await logActivity("room_mode",
      opts.fromAttendance
        ?(mode==="out"?t("room_left"):t("room_entered"))
        :t("room_activity_mode",{mode:t("room_mode_"+mode)}),
      "","presence",me.id);
    if(DEMO){const d=demoDB();activity=d.activity;}
  }
  return true;
}
function tickRoomWander(force=false){
  if(!DEMO||!me)return null;
  if(!force&&(document.hidden||currentView!=="room"))return null;
  const mates=profiles.filter(p=>p.active!==false&&p.id!==me.id);
  if(!mates.length)return null;
  roomWanderStep+=1;
  const person=mates[roomWanderStep%mates.length];
  const cycle=["work","break","meeting","games","desk","away"];
  const current=roomModeOf(person);
  let next=cycle[(cycle.indexOf(current)+1+roomWanderStep)%cycle.length];
  if(next===current)next=cycle[(cycle.indexOf(current)+1)%cycle.length];
  const today=yangonDate(),spot=roomSpotFor(person,next);
  const prev=presenceRow(person.id);
  const row={user_id:person.id,mode:next,zone:ROOM_MODE_ZONE[next],
    work_date:today,x:spot.x,y:spot.y,mode_since:nowISO(),
    break_count:(Number(prev?.break_count)||0)+(next==="break"?1:0),
    break_total_seconds:Number(prev?.break_total_seconds)||0,
    work_total_seconds:Number(prev?.work_total_seconds)||0,
    updated_at:nowISO()};
  presenceRows=presenceRows.filter(r=>!(r.user_id===person.id&&r.work_date===today));
  presenceRows.push(row);
  const d=demoDB();
  d.presence=(d.presence||[]).filter(r=>!(r.user_id===person.id&&r.work_date===today));
  d.presence.push(row);demoSave(d);
  renderRoom();renderRoomDashboard();
  return {user_id:person.id,mode:next};
}
function startRoomLoops(){
  if(!roomTimerInt)roomTimerInt=setInterval(()=>{
    if(!document.hidden)updateRoomTimers();},1000);
  if(DEMO&&!roomWanderInt)
    roomWanderInt=setInterval(()=>tickRoomWander(false),16000);
}
window.Room={setRoomMode,tickRoomWander,renderRoom,roomModeOf,roomInOffice,
  roomBreakStats,ROOM_MODES,
  _state:()=>({presenceRows,roomAvatarPos,currentView})};


function fillPriorityOptions(){
  const sel=$("tPriority"),cur=sel.value||"normal";
  sel.innerHTML=["low","normal","high","urgent"].map(v=>
    `<option value="${v}">${priLabel(v)}</option>`).join("");
  sel.value=cur;
}
/* ---------------- UI BINDING ---------------- */
function bindUI(){
  document.querySelectorAll("[data-room-mode]").forEach(b=>
    b.onclick=()=>setRoomMode(b.dataset.roomMode));
  const roomCheckInBtn=$("roomCheckInBtn");
  if(roomCheckInBtn)roomCheckInBtn.onclick=()=>showView("attendance");
  $("mainNav").querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>showView(b.dataset.view));
  $("navMoreBtn").onclick=openMoreSheet;
  document.querySelectorAll("#moreSheet [data-view]").forEach(b=>b.onclick=()=>{
    closeMoreSheet();showView(b.dataset.view);});
  document.querySelectorAll("[data-close-more]").forEach(b=>b.onclick=closeMoreSheet);
  $("moreProfileBtn").onclick=()=>{closeMoreSheet();openProfile();};
  document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>{
    showView(b.dataset.goto);
    if(b.dataset.goto==="tasks"&&["owner","account"].includes(me.role))openTask(null);
  });
  $("globalSearch").addEventListener("input",e=>{
    if(currentView!=="tasks")showView("tasks");
    $("taskSearch").value=e.target.value;renderBoard();
  });
  document.querySelectorAll("[data-game-card]").forEach(card=>card.onclick=()=>
    enterGame(card.dataset.gameCard));
  $("roomBackBtn").onclick=()=>exitGameRoom();
  const syncDifficulty=()=>{
    const cur=window.Games?Games.getDifficulty():"hard";
    document.querySelectorAll("[data-difficulty]").forEach(b=>
      b.classList.toggle("active",b.dataset.difficulty===cur));};
  document.querySelectorAll("[data-difficulty]").forEach(b=>b.onclick=()=>{
    if(window.Games)Games.setDifficulty(b.dataset.difficulty);
    syncDifficulty();
    toast(t("bot_level",{level:t("diff_"+b.dataset.difficulty)}));
    if(currentGame&&currentView==="games")enterGame(currentGame);});
  syncDifficulty();
  $("taskSearch").oninput=renderBoard;$("taskFilterMine").onchange=renderBoard;
  ["boardClientFilter","boardAssigneeFilter","boardPriorityFilter"]
    .forEach(id=>$(id).onchange=renderBoard);
  $("boardClearFilters").onclick=()=>{
    $("taskSearch").value="";$("globalSearch").value="";
    $("taskFilterMine").value="";$("boardClientFilter").value="";
    $("boardAssigneeFilter").value="";$("boardPriorityFilter").value="";
    renderBoard();};
  $("newTaskBtn").onclick=()=>openTask(null);
  /* clients + content calendar */
  $("addClientBtn").onclick=startNewClient;
  $("clientBackBtn").onclick=closeClientDetail;
  $("clientSearch").addEventListener("input",renderClientList);
  $("clientStatusFilter").addEventListener("change",renderClientList);
  document.querySelectorAll("[data-client-tab]").forEach(b=>b.onclick=()=>{
    clientTab=b.dataset.clientTab;lastClientDetailSig="";renderClientDetail();});
  document.querySelectorAll("[data-close-calendar]").forEach(b=>
    b.onclick=closeCalendarEntry);
  $("saveCalendarBtn").onclick=async()=>{
    const saved=await saveCalendarEntry();
    if(saved){closeCalendarEntry();lastClientDetailSig="";
      toast(t("cal_saved"));await loadAll();}};
  $("deleteCalendarBtn").onclick=deleteCalendarEntry;
  $("calendarCreateTaskBtn").onclick=async()=>{
    const entry=calendarEntries.find(e=>e.id===editingCalendarEntryId);
    const existing=entry?.task_id?tasks.find(x=>x.id===entry.task_id):null;
    if(existing){closeCalendarEntry();openTask(existing);return;}
    const saved=await saveCalendarEntry();
    if(!saved)return;
    closeCalendarEntry();
    await loadAll();
    const fresh=calendarEntries.find(e=>e.id===saved.id)||saved;
    const created=await createTaskFromCalendar(fresh);
    if(created)openTask(created);};
  $("saveTaskBtn").onclick=saveTask;
  document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>
    $("taskModal").classList.add("hidden"));
  $("deleteTaskBtn").onclick=async()=>{if(!editingTask||!confirm(t("confirm_delete")))return;
    if(DEMO){const d=demoDB();d.tasks=d.tasks.filter(t=>t.id!==editingTask.id);demoSave(d);}
    else{const{error}=await sb.from("tasks").delete().eq("id",editingTask.id);
      if(error){toast(error.message);return;}}
    $("taskModal").classList.add("hidden");await loadAll();};
  $("revisionBtn").onclick=()=>{if(!editingTask)return;
    $("revisionForm").classList.remove("hidden");$("revNote").focus();};
  $("cancelRevisionBtn").onclick=()=>$("revisionForm").classList.add("hidden");
  $("submitRevisionBtn").onclick=requestRevision;
  $("resubmitBtn").onclick=resubmitRevision;
  $("dashReportBtn").onclick=()=>openDailyReport();
  $("navReportBtn").onclick=()=>openDailyReport();
  $("moreReportBtn").onclick=()=>{closeMoreSheet();openDailyReport();};
  document.querySelectorAll("[data-close-report]").forEach(b=>b.onclick=closeDailyReport);
  $("copyReportBtn").onclick=copyDailyReport;
  $("printReportBtn").onclick=()=>window.print();
  $("addCommentBtn").onclick=async()=>{const body=$("commentInput").value.trim();
    if(!body||!editingTask){if(!editingTask)toast(t("save_task_first"));return;}
    $("commentInput").value="";
    if(DEMO){const d=demoDB();d.comments.push({id:uid(),task_id:editingTask.id,
      author_id:me.id,body,created_at:nowISO()});demoSave(d);}
    else await sb.from("task_comments").insert({task_id:editingTask.id,author_id:me.id,body});
    await renderComments();renderBoard();};
  $("checkInBtn").onclick=()=>checkInOut("in");
  $("checkOutBtn").onclick=()=>checkInOut("out");
  $("refreshGeoBtn").onclick=refreshLocation;
  ["officeLat","officeLng","officeRadius"].forEach(id=>
    $(id).addEventListener("input",()=>{officeFormDirty=true;}));
  $("setOfficeHereBtn").onclick=async()=>{
    await refreshLocation();
    if(!myPos){toast(t("no_location_perm"));return;}
    officeFormDirty=true;
    $("officeLat").value=myPos.lat.toFixed(6);
    $("officeLng").value=myPos.lng.toFixed(6);
    if(!$("officeRadius").value)$("officeRadius").value=CFG.DEFAULT_OFFICE_RADIUS_M||200;
    toast(t("pin_taken",{acc:myPos.accuracy}));
  };
  $("saveOfficeBtn").onclick=()=>saveOfficeSettings(
    parseFloat($("officeLat").value),parseFloat($("officeLng").value),$("officeRadius").value);
  ["actPerson","actClient","actDate"].forEach(id=>$(id).oninput=renderActivity);
  $("actClear").onclick=()=>{$("actPerson").value="";$("actClient").value="";$("actDate").value="";renderActivity();};
  $("notifBtn").onclick=e=>{e.stopPropagation();
    const panel=$("notifPanel"),open=panel.classList.contains("hidden");
    panel.classList.toggle("hidden",!open);
    $("notifBtn").setAttribute("aria-expanded",String(open));
    if(open){renderNotifications();renderNotifPerm();}};
  $("notifPanel").addEventListener("click",e=>e.stopPropagation());
  document.addEventListener("click",()=>{
    $("notifPanel").classList.add("hidden");
    $("notifBtn").setAttribute("aria-expanded","false");});
  document.addEventListener("keydown",e=>{
    if(!$("imageLightbox").classList.contains("hidden")){
      if(e.key==="Escape")closeImageLightbox();
      if(e.key==="ArrowLeft")stepLightbox(-1);
      if(e.key==="ArrowRight")stepLightbox(1);
      return;}
    if(e.key==="Escape"){$("notifPanel").classList.add("hidden");closeDailyReport();
      closeMoreSheet();closeProfile();$("memberModal").classList.add("hidden");
      $("memePicker").classList.add("hidden");closeCalendarEntry();}});
  $("notifMarkAll").onclick=markAllNotificationsRead;
  $("notifEnableBtn").onclick=enableBrowserNotifications;
  $("sideProfileBtn").onclick=openProfile;
  $("topProfileBtn").onclick=openProfile;
  document.querySelectorAll("[data-close-profile]").forEach(b=>b.onclick=closeProfile);
  document.querySelectorAll("[data-close-member]").forEach(b=>b.onclick=()=>
    $("memberModal").classList.add("hidden"));
  $("saveProfileBtn").onclick=saveProfile;
  $("pStatus").onchange=fillStatusOptions;
  $("pRemovePhoto").onclick=()=>{pendingAvatar="";
    $("pAvatarPreview").innerHTML=esc(initials($("pName").value||me.display_name));};
  $("pPhotoInput").addEventListener("change",async e=>{
    const file=e.target.files&&e.target.files[0];e.target.value="";
    if(!file)return;
    try{pendingAvatar=await processProfilePhoto(file);
      $("pAvatarPreview").innerHTML=`<img src="${esc(pendingAvatar)}" alt="">`;
      $("pError").textContent="";}
    catch(err){$("pError").textContent=err.message||t("err_photo_read");}});
  $("previewBirthdayBtn").onclick=()=>{birthdayPreview=!birthdayPreview;
    renderBirthdays();
    if(birthdayPreview)$("birthdayBanner").scrollIntoView?.({behavior:"smooth",block:"start"});};
  $("sendMsgBtn").onclick=sendMessage;
  $("videoCallBtn").onclick=()=>startMeeting("video",false);
  $("voiceCallBtn").onclick=()=>startMeeting("voice",false);
  $("startMeetingBtn").onclick=()=>startMeeting("video",true);
  $("msgInput").onkeydown=e=>{if(e.key==="Enter")sendMessage();};
  /* chat photos: attach button, drag & drop, paste */
  $("attachImageBtn").onclick=()=>$("chatImageInput").click();
  $("chatImageInput").addEventListener("change",async e=>{
    const files=[...(e.target.files||[])];e.target.value="";
    await addChatImageFiles(files);});
  const chatMain=document.querySelector(".chat-main");
  if(chatMain){
    ["dragenter","dragover"].forEach(ev=>chatMain.addEventListener(ev,e=>{
      e.preventDefault();chatMain.classList.add("drag-over");}));
    ["dragleave","drop"].forEach(ev=>chatMain.addEventListener(ev,e=>{
      e.preventDefault();
      if(ev==="drop"||e.target===chatMain)chatMain.classList.remove("drag-over");}));
    chatMain.addEventListener("drop",async e=>{
      const files=e.dataTransfer&&e.dataTransfer.files;
      if(files&&files.length)await addChatImageFiles(files);});
  }
  document.addEventListener("paste",async e=>{
    if(currentView!=="chat")return;
    const items=[...((e.clipboardData&&e.clipboardData.items)||[])];
    const files=items.filter(i=>i.type&&i.type.startsWith("image/"))
      .map(i=>i.getAsFile()).filter(Boolean);
    if(files.length){e.preventDefault();await addChatImageFiles(files);}});
  /* memes & stickers */
  $("memeBtn").onclick=()=>{
    if($("memePicker").classList.contains("hidden"))openMemePicker("stickers");
    else $("memePicker").classList.add("hidden");};
  $("memePickerClose").onclick=()=>$("memePicker").classList.add("hidden");
  $("memeTabStickers").onclick=()=>switchMemeTab("stickers");
  $("memeTabMaker").onclick=()=>switchMemeTab("maker");
  $("memeSearch").addEventListener("input",renderStickerGrid);
  ["memeTopText","memeBottomText"].forEach(id=>
    $(id).addEventListener("input",drawMeme));
  $("memeBgInput").addEventListener("change",e=>{
    const file=e.target.files&&e.target.files[0];e.target.value="";
    if(!file)return;
    if(!/^image\//.test(file.type||"")){toast(t("err_image_type"));return;}
    if(file.size>10*1024*1024){toast(t("err_image_size"));return;}
    const r=new FileReader();
    r.onload=()=>{const img=new Image();
      img.onload=()=>{memeBgImage=img;memeTemplate="custom";
        renderMemeTemplates();drawMeme();};
      img.onerror=()=>toast(t("err_image_read"));
      img.src=r.result;};
    r.onerror=()=>toast(t("err_image_read"));
    r.readAsDataURL(file);});
  $("memeSendBtn").onclick=sendMeme;
  /* lightbox */
  $("lightboxClose").onclick=closeImageLightbox;
  $("lightboxPrev").onclick=()=>stepLightbox(-1);
  $("lightboxNext").onclick=()=>stepLightbox(1);
  $("imageLightbox").addEventListener("click",e=>{
    if(e.target===$("imageLightbox"))closeImageLightbox();});
  $("newChannelBtn").onclick=async()=>{
    const name=(prompt(t("channel_prompt"))||"").trim()
      .toLowerCase().replace(/[^a-z0-9-]/g,"-");
    if(!name)return;
    if(DEMO){const d=demoDB();d.channels.push({id:"ch-"+name+"-"+Date.now(),name,kind:"client",client_name:name});demoSave(d);}
    else{const{error}=await sb.from("channels").insert({name,kind:"client",client_name:name,created_by:me.id});
      if(error){toast(error.message);return;}}
    await loadAll();};
  /* Games are entered one at a time from the lounge cards (enterGame). */
}
document.addEventListener("DOMContentLoaded",async()=>{
  /* Mobile keyboard: lift the sticky chat composer above the keyboard. */
  try{
    const vv=window.visualViewport;
    if(vv){
      const syncKeyboard=()=>{
        const kb=Math.max(0,window.innerHeight-vv.height-vv.offsetTop);
        document.documentElement.style.setProperty("--kb",(kb>60?kb:0)+"px");
      };
      vv.addEventListener("resize",syncKeyboard);
      vv.addEventListener("scroll",syncKeyboard);
      syncKeyboard();
    }
  }catch(e){console.error(e);}
  try{registerServiceWorker();}catch(e){console.error(e);}
  try{applyI18n();}catch(e){console.error(e);}
  try{fillPriorityOptions();}catch(e){console.error(e);}
  try{await init();}
  catch(e){console.error(e);
    /* Never leave a blank page: fall back to the login view with the error. */
    $("appView").classList.add("hidden");
    $("loginView").classList.remove("hidden");
    const el=$("loginError");if(el)el.textContent=String(e&&e.message||e);}
});
