/* ONE.A Workflow app — real mode: Supabase Auth + RLS tables.
   Demo mode (config placeholders): localStorage only, visibly labelled. */
"use strict";
const CFG = window.APP_CONFIG || {};
const DEMO = !CFG.SUPABASE_URL || CFG.SUPABASE_URL.includes("YOUR-PROJECT-REF")
          || !CFG.SUPABASE_ANON_KEY || CFG.SUPABASE_ANON_KEY.includes("YOUR_");
const ROLES = {owner:"Owner",hr:"HR",account:"Account",content:"Content",graphic:"Graphic"};
const STATUSES = ["brief","content","graphic","review","approve","posted","done"];
const statusLabel = v => t("status_"+v);
const priLabel = v => t("pri_"+(v||"normal"));
const VIEW_TITLES = {dashboard:"nav_dashboard",tasks:"nav_tasks",attendance:"nav_attendance",
  activity:"nav_activity",chat:"nav_chat",games:"nav_games",team:"nav_team"};
let currentView = "dashboard";
function showView(view){
  currentView=view;
  document.querySelectorAll("#mainNav [data-view]").forEach(x=>
    x.classList.toggle("active",x.dataset.view===view));
  document.querySelectorAll(".view").forEach(v=>v.classList.add("hidden"));
  $("view-"+view).classList.remove("hidden");
  $("pageTitle").textContent=t(VIEW_TITLES[view]||"nav_dashboard");
  if(view==="games"&&!$("gameArea").innerHTML)
    window.Games.renderChess($("gameArea"),saveScore);
  if(view==="attendance")refreshLocation();
}
window.onLangChange=()=>{ applyI18n(); $("pageTitle").textContent=t(VIEW_TITLES[currentView]||"nav_dashboard");
  if(me){renderAll(); fillPriorityOptions();}
  const g=document.querySelector("#gameTabs [data-game].active-game");
  if(g&&currentView==="games")g.click(); };
const $ = id => document.getElementById(id);
const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const uid = () => (crypto.randomUUID ? crypto.randomUUID() : "id-"+Date.now()+"-"+Math.random().toString(16).slice(2));
const nowISO = () => new Date().toISOString();
function yangonDate(d=new Date()){return new Intl.DateTimeFormat("en-CA",{timeZone:CFG.TIMEZONE||"Asia/Yangon"}).format(d);}
function yangonTime(d=new Date()){return new Intl.DateTimeFormat("en-GB",{timeZone:CFG.TIMEZONE||"Asia/Yangon",hour:"2-digit",minute:"2-digit",second:"2-digit",hour12:false}).format(d);}
function fmtDT(iso){if(!iso)return"—";return new Intl.DateTimeFormat(window.I18N&&I18N.lang==="my"?"my-MM":"en-GB",{timeZone:CFG.TIMEZONE||"Asia/Yangon",
  day:"2-digit",month:"short",hour:"2-digit",minute:"2-digit",hour12:true}).format(new Date(iso));}
function toast(t){const el=$("toast");el.textContent=t;el.classList.remove("hidden");
  setTimeout(()=>el.classList.add("hidden"),2600);}

let sb=null, me=null;
let profiles=[],tasks=[],attendance=[],activity=[],channels=[],messages=[],scores=[];
let currentChannel=null, editingTask=null;
let officeSettings=null;          // {latitude, longitude, radius_m} — set by Owner/HR, never hardcoded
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
function demoSeed(){
  const P=Object.keys(ROLES).map(r=>({id:"demo-"+r,email:r+"@demo.local",
    display_name:ROLES[r]+" (demo)",role:r,active:true}));
  const t=Date.now(),day=864e5;
  return {profiles:P,
    tasks:[
      {id:uid(),title:"Demo: Christmas static post",client_name:"Demo Client A",brief:"Visual caption + direction (demo)",
       status:"content",priority:"high",assignee_id:"demo-content",created_by:"demo-account",
       deadline:new Date(t+2*day).toISOString(),attachment_url:"",revision_count:0,created_at:nowISO()},
      {id:uid(),title:"Demo: Product carousel design",client_name:"Demo Client B",brief:"5 slides (demo)",
       status:"graphic",priority:"normal",assignee_id:"demo-graphic",created_by:"demo-account",
       deadline:new Date(t+3*day).toISOString(),attachment_url:"",revision_count:1,created_at:nowISO()},
      {id:uid(),title:"Demo: Monthly report deck",client_name:"Demo Client A",brief:"(demo)",
       status:"review",priority:"urgent",assignee_id:"demo-account",created_by:"demo-owner",
       deadline:new Date(t+day).toISOString(),attachment_url:"",revision_count:0,created_at:nowISO()}],
    comments:[],attendance:[],scores:[],
    office_settings:null, // demo: Owner/HR role sets it from the Check In/Out tab
    channels:[["general","team"],["content","team"],["graphic","team"],["account","team"]]
      .map(([name,kind])=>({id:"ch-"+name,name,kind,client_name:""})),
    messages:[{id:uid(),channel_id:"ch-general",sender_id:"demo-owner",
      body:"DEMO channel ပါ — real account ချိတ်ပြီးမှ team message အစစ်တွေ လာပါမယ်။",created_at:nowISO()}],
    activity:[{id:uid(),actor_id:"demo-owner",action:"demo",entity_type:"",entity_id:"",
      client_name:"",detail:"Demo workspace စတင်ထားပါတယ်",created_at:nowISO()}]};
}
function demoDB(){try{const d=JSON.parse(localStorage.getItem(DEMO_KEY));
  if(d&&d.profiles){if(!("office_settings" in d))d.office_settings=null;return d;}}
  catch(e){} const s=demoSeed();demoSave(s);return s;}
function demoSave(d){localStorage.setItem(DEMO_KEY,JSON.stringify(d));}

/* ---------------- DATA LAYER ---------------- */
async function loadAll(){
  if(DEMO){const d=demoDB();
    profiles=d.profiles;tasks=d.tasks;attendance=d.attendance;activity=d.activity;
    channels=d.channels;scores=d.scores;officeSettings=d.office_settings||null;
    if(!currentChannel&&channels.length)currentChannel=channels[0].id;
    messages=d.messages.filter(m=>m.channel_id===currentChannel);
  }else{
    const q=async(p)=>{const{data,error}=await p;if(error)throw error;return data||[];};
    [profiles,tasks,attendance,activity,channels,scores]=await Promise.all([
      q(sb.from("profiles").select("*").order("display_name")),
      q(sb.from("tasks").select("*").order("created_at",{ascending:false})),
      q(sb.from("attendance").select("*").order("work_date",{ascending:false}).limit(200)),
      q(sb.from("activity_log").select("*").order("created_at",{ascending:false}).limit(300)),
      q(sb.from("channels").select("*").order("created_at")),
      q(sb.from("game_scores").select("*").order("created_at",{ascending:false}).limit(50))]);
    if(!currentChannel&&channels.length)currentChannel=channels[0].id;
    messages=currentChannel?await q(sb.from("messages").select("*")
      .eq("channel_id",currentChannel).order("created_at").limit(200)):[];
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
    $("realLogin").classList.add("hidden");$("demoLogin").classList.remove("hidden");
    $("demoRoles").innerHTML=Object.entries(ROLES).map(([r,label])=>
      `<button class="btn" data-role="${r}">${label} (demo)</button>`).join("");
    $("demoRoles").querySelectorAll("button").forEach(b=>b.onclick=async()=>{
      const d=demoDB();me=d.profiles.find(p=>p.role===b.dataset.role);
      localStorage.setItem("onea_workflow_demo_me",me.id);await enterApp();});
    const saved=localStorage.getItem("onea_workflow_demo_me");
    if(saved){const d=demoDB();me=d.profiles.find(p=>p.id===saved);if(me)await enterApp();}
  }else{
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
  const doLogout=async()=>{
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
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"messages"},()=>loadAll())
    .on("postgres_changes",{event:"*",schema:"public",table:"tasks"},()=>loadAll())
    .on("postgres_changes",{event:"INSERT",schema:"public",table:"activity_log"},()=>loadAll())
    .subscribe();
}
async function enterApp(){
  $("loginView").classList.add("hidden");$("appView").classList.remove("hidden");
  $("meName").textContent=me.display_name;
  $("meAvatar").textContent=(me.display_name||"1").trim().charAt(0).toUpperCase();
  $("meRole").textContent=ROLES[me.role]+(DEMO?" · DEMO":"");
  $("navTeam").style.display=["owner","hr"].includes(me.role)?"":"none";
  $("officeSettingsPanel").classList.toggle("hidden",!["owner","hr"].includes(me.role));
  $("newTaskBtn").style.display=["owner","account"].includes(me.role)?"":"none";
  $("newChannelBtn").style.display=["owner","account","hr"].includes(me.role)?"":"none";
  await loadAll();
}

/* ---------------- RENDER ---------------- */
function renderAll(){if(!me)return;renderDashboard();renderBoard();renderAttendance();
  renderActivity();renderChat();renderTeam();renderScores();}
function renderDashboard(){
  const today=yangonDate();
  const mine=tasks.filter(t=>t.assignee_id===me.id&&!["done","posted"].includes(t.status));
  const overdue=tasks.filter(t=>t.deadline&&new Date(t.deadline)<new Date()
    &&!["done","posted"].includes(t.status));
  const inToday=attendance.filter(a=>a.work_date===today&&a.check_in);
  $("dashCards").innerHTML=[
    [tasks.filter(x=>!["done","posted"].includes(x.status)).length,t("stat_open")],
    [mine.length,t("stat_mine")],[overdue.length,t("stat_overdue")],
    [inToday.length,t("stat_checked")]].map(([n,l])=>
    `<div class="stat"><b>${n}</b><span>${l}</span></div>`).join("");
  const myAtt=attendance.find(a=>a.user_id===me.id&&a.work_date===today);
  $("dashToday").innerHTML=myAtt&&myAtt.check_in
    ?`${t("dash_checked_in",{time:"<b>"+fmtDT(myAtt.check_in)+"</b>"})}${myAtt.is_late?' <span class="late">('+t("dash_late")+')</span>':""}
      ${myAtt.check_out?" · "+t("dash_checked_out",{time:"<b>"+fmtDT(myAtt.check_out)+"</b>"}):" · "+t("dash_working")}`
    :t("dash_not_in");
  $("dashActivity").innerHTML=activity.slice(0,8).map(actHtml).join("")||"<p class='muted'>"+t("no_activity")+"</p>";
}
function actHtml(a){return `<div class="act"><b>${esc(nameOf(a.actor_id))}</b>
  <span class="role-pill">${esc(ROLES[roleOf(a.actor_id)]||"")}</span> ${esc(a.detail)}
  ${a.client_name?`· <i>${esc(a.client_name)}</i>`:""}<br><small>${fmtDT(a.created_at)}</small></div>`;}

function renderBoard(){
  const q=($("taskSearch").value||"").toLowerCase(),mineOnly=$("taskFilterMine").value==="mine";
  $("board").innerHTML=STATUSES.map(status=>{const label=statusLabel(status);
    const list=tasks.filter(t=>t.status===status
      &&(!mineOnly||t.assignee_id===me.id)
      &&(!q||(t.title+" "+t.client_name).toLowerCase().includes(q)));
    return `<div class="col"><h4>${label}<span class="count">${list.length}</span></h4>${list.map(t=>`
      <div class="task" data-task="${t.id}"><b>${esc(t.title)}</b>
      <div class="meta"><span class="k">${t("f_client")}</span> ${esc(t.client_name||"—")}<br><span class="k">${t("f_assignee")}</span> ${esc(nameOf(t.assignee_id))}
      ${t.deadline?`<br><span class="k">${t("f_deadline")}</span> ${fmtDT(t.deadline)}`:""}
      <br><span class="pri-${esc(t.priority)}">${esc(priLabel(t.priority))}</span>
      ${t.revision_count?` · ${t("revision")} ${t.revision_count}`:""}</div></div>`).join("")}</div>`;
  }).join("");
  $("board").querySelectorAll("[data-task]").forEach(el=>
    el.onclick=()=>openTask(tasks.find(t=>t.id===el.dataset.task)));
}

/* ---------------- TASK MODAL ---------------- */
async function openTask(task){
  editingTask=task||null;
  $("taskModalTitle").textContent=task?t("task_edit"):t("task_new");
  $("tTitle").value=task?.title||"";$("tClient").value=task?.client_name||"";
  $("tBrief").value=task?.brief||"";$("tPriority").value=task?.priority||"normal";
  $("tLink").value=task?.attachment_url||"";
  $("tStatus").innerHTML=STATUSES.map(v=>
    `<option value="${v}" ${task?.status===v?"selected":""}>${statusLabel(v)}</option>`).join("");
  fillPriorityOptions();
  $("tAssignee").innerHTML=`<option value="">${t("unassigned")}</option>`+
    profiles.filter(p=>p.active).map(p=>
    `<option value="${p.id}" ${task?.assignee_id===p.id?"selected":""}>${esc(p.display_name)} (${ROLES[p.role]})</option>`).join("");
  $("tDeadline").value=task?.deadline?new Date(task.deadline).toISOString().slice(0,16):"";
  $("deleteTaskBtn").style.display=task&&(me.role==="owner"||task.created_by===me.id)?"":"none";
  $("revisionBtn").style.display=task?"":"none";
  $("taskModal").classList.remove("hidden");
  await renderComments();
}
async function renderComments(){
  let list=[];
  if(editingTask){
    if(DEMO)list=demoDB().comments.filter(c=>c.task_id===editingTask.id);
    else{const{data}=await sb.from("task_comments").select("*")
      .eq("task_id",editingTask.id).order("created_at");list=data||[];}
  }
  $("taskComments").innerHTML=list.map(c=>
    `<div class="act"><b>${esc(nameOf(c.author_id))}</b> ${esc(c.body)}<br><small>${fmtDT(c.created_at)}</small></div>`
    ).join("")||"<p class='muted small'>"+t("no_comments")+"</p>";
}
async function saveTask(){
  const payload={title:$("tTitle").value.trim(),client_name:$("tClient").value.trim(),
    brief:$("tBrief").value.trim(),status:$("tStatus").value,priority:$("tPriority").value,
    assignee_id:$("tAssignee").value||null,
    deadline:$("tDeadline").value?new Date($("tDeadline").value).toISOString():null,
    attachment_url:$("tLink").value.trim()};
  if(!payload.title){toast(t("title_required"));return;}
  if(DEMO){const d=demoDB();
    if(editingTask){Object.assign(d.tasks.find(t=>t.id===editingTask.id),payload);}
    else d.tasks.unshift({id:uid(),...payload,created_by:me.id,revision_count:0,created_at:nowISO()});
    demoSave(d);
    await logActivity(editingTask?"task_updated":"task_created",
      (editingTask?"Task ပြင်: ":"Task အသစ်: ")+payload.title,payload.client_name,"task",editingTask?.id||"");
  }else if(editingTask){
    const{error}=await sb.from("tasks").update(payload).eq("id",editingTask.id);
    if(error){toast(t("save_failed",{msg:error.message}));return;}
  }else{
    const{error}=await sb.from("tasks").insert({...payload,created_by:me.id});
    if(error){toast(t("save_failed",{msg:error.message}));return;}
  }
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
  $("attList").innerHTML=rows.length?`<table><tr><th>${t("th_person")}</th><th>${t("th_day")}</th><th>${t("th_in")}</th><th>${t("th_out")}</th><th>${t("th_duration")}</th><th>${t("th_location")}</th><th></th></tr>${
    rows.map(a=>`<tr><td>${esc(nameOf(a.user_id))}</td><td>${a.work_date}</td>
      <td>${fmtDT(a.check_in)}</td><td>${fmtDT(a.check_out)}</td>
      <td>${hoursBetween(a.check_in,a.check_out)}</td>
      <td>${a.check_in_distance_m!=null?fmtDist(Number(a.check_in_distance_m)):"—"}${a.check_out_outside?'<br><span class="late">'+t("outside_out_short")+'</span>':""}</td>
      <td>${a.is_late?'<span class="late">'+t("att_late")+'</span>':'<span class="ok">'+t("att_ontime")+'</span>'}</td></tr>`).join("")}</table>`
    :"<p class='muted'>"+t("no_records")+"</p>";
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
  toast(kind==="in"?t("checked_in_toast"):t("checked_out_toast"));await loadAll();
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
  $("activityList").innerHTML=list.map(actHtml).join("")||"<p class='muted'>"+t("no_activity_filter")+"</p>";
}
function renderChat(){
  $("channelList").innerHTML=channels.map(c=>
    `<button data-ch="${c.id}" class="${c.id===currentChannel?"active":""}">${esc(c.name)}${c.kind==="client"?" ·":""}</button>`).join("");
  $("channelList").querySelectorAll("[data-ch]").forEach(b=>b.onclick=async()=>{
    currentChannel=b.dataset.ch;await loadAll();});
  const ch=channels.find(c=>c.id===currentChannel);
  $("chatTitle").textContent=ch?"#"+ch.name:"—";
  $("messages").innerHTML=messages.map(m=>
    `<div class="msg ${m.sender_id===me.id?"mine":""}"><small>${esc(nameOf(m.sender_id))} · ${fmtDT(m.created_at)}</small>${esc(m.body)}</div>`).join("");
  $("messages").scrollTop=$("messages").scrollHeight;
}
async function sendMessage(){
  const body=$("msgInput").value.trim();if(!body||!currentChannel)return;
  $("msgInput").value="";
  if(DEMO){const d=demoDB();d.messages.push({id:uid(),channel_id:currentChannel,
    sender_id:me.id,body,created_at:nowISO()});demoSave(d);}
  else{const{error}=await sb.from("messages")
    .insert({channel_id:currentChannel,sender_id:me.id,body});
    if(error){toast(t("send_failed",{msg:error.message}));return;}}
  await loadAll();
}
function renderTeam(){
  $("teamList").innerHTML=`<table><tr><th>${t("th_name")}</th><th>${t("email")}</th><th>${t("th_role")}</th><th>${t("th_active")}</th></tr>${
    profiles.map(p=>`<tr><td>${esc(p.display_name)}</td><td>${esc(p.email)}</td>
    <td>${me.role==="owner"
      ?`<select data-role-for="${p.id}">${Object.entries(ROLES).map(([v,l])=>
        `<option value="${v}" ${p.role===v?"selected":""}>${l}</option>`).join("")}</select>`
      :ROLES[p.role]}</td>
    <td>${p.active?"●":"○"}</td></tr>`).join("")}</table>`;
  $("teamList").querySelectorAll("[data-role-for]").forEach(sel=>sel.onchange=async()=>{
    if(DEMO){const d=demoDB();d.profiles.find(p=>p.id===sel.dataset.roleFor).role=sel.value;demoSave(d);}
    else{const{error}=await sb.from("profiles").update({role:sel.value}).eq("id",sel.dataset.roleFor);
      if(error){toast(error.message);return;}}
    toast(t("role_changed"));await loadAll();});
}
function renderScores(){
  $("scoreList").innerHTML=scores.length?scores.slice(0,15).map(s=>
    `<div class="act"><b>${esc(nameOf(s.user_id))}</b> · ${esc(s.game)} · ${esc(s.result)} · ${s.score} ${t("pts")}
     <small>${fmtDT(s.created_at)}</small></div>`).join("")
    :"<p class='muted'>"+t("scores_empty")+"</p>";
}
async function saveScore(game,result,score){
  if(DEMO){const d=demoDB();d.scores.unshift({id:uid(),user_id:me.id,game,result,score,created_at:nowISO()});demoSave(d);}
  else await sb.from("game_scores").insert({user_id:me.id,game,result,score});
  await logActivity("game","Game ဆော့: "+game+" ("+result+")");
  if(!DEMO)await loadAll(); else {scores=demoDB().scores;renderScores();}
}

function fillPriorityOptions(){
  const sel=$("tPriority"),cur=sel.value||"normal";
  sel.innerHTML=["low","normal","high","urgent"].map(v=>
    `<option value="${v}">${priLabel(v)}</option>`).join("");
  sel.value=cur;
}
/* ---------------- UI BINDING ---------------- */
function bindUI(){
  $("mainNav").querySelectorAll("[data-view]").forEach(b=>b.onclick=()=>showView(b.dataset.view));
  document.querySelectorAll("[data-goto]").forEach(b=>b.onclick=()=>{
    showView(b.dataset.goto);
    if(b.dataset.goto==="tasks"&&["owner","account"].includes(me.role))openTask(null);
  });
  $("globalSearch").addEventListener("input",e=>{
    if(currentView!=="tasks")showView("tasks");
    $("taskSearch").value=e.target.value;renderBoard();
  });
  document.querySelectorAll("[data-game-card]").forEach(card=>card.onclick=()=>{
    document.querySelector(`#gameTabs [data-game="${card.dataset.gameCard}"]`).click();
    $("gameArea").scrollIntoView({behavior:"smooth",block:"start"});
  });
  $("taskSearch").oninput=renderBoard;$("taskFilterMine").onchange=renderBoard;
  $("newTaskBtn").onclick=()=>openTask(null);
  $("saveTaskBtn").onclick=saveTask;
  document.querySelectorAll("[data-close]").forEach(b=>b.onclick=()=>
    $("taskModal").classList.add("hidden"));
  $("deleteTaskBtn").onclick=async()=>{if(!editingTask||!confirm(t("confirm_delete")))return;
    if(DEMO){const d=demoDB();d.tasks=d.tasks.filter(t=>t.id!==editingTask.id);demoSave(d);}
    else{const{error}=await sb.from("tasks").delete().eq("id",editingTask.id);
      if(error){toast(error.message);return;}}
    $("taskModal").classList.add("hidden");await loadAll();};
  $("revisionBtn").onclick=async()=>{if(!editingTask)return;
    const n=(editingTask.revision_count||0)+1;
    if(DEMO){const d=demoDB();const t=d.tasks.find(t=>t.id===editingTask.id);
      t.revision_count=n;t.status="content";demoSave(d);}
    else await sb.from("tasks").update({revision_count:n,status:"content"}).eq("id",editingTask.id);
    await logActivity("revision","Revision တောင်း (#"+n+"): "+editingTask.title,
      editingTask.client_name,"task",editingTask.id);
    $("taskModal").classList.add("hidden");toast(t("revision_done"));await loadAll();};
  $("addCommentBtn").onclick=async()=>{const body=$("commentInput").value.trim();
    if(!body||!editingTask){if(!editingTask)toast(t("save_task_first"));return;}
    $("commentInput").value="";
    if(DEMO){const d=demoDB();d.comments.push({id:uid(),task_id:editingTask.id,
      author_id:me.id,body,created_at:nowISO()});demoSave(d);}
    else await sb.from("task_comments").insert({task_id:editingTask.id,author_id:me.id,body});
    await renderComments();};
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
  $("sendMsgBtn").onclick=sendMessage;
  $("msgInput").onkeydown=e=>{if(e.key==="Enter")sendMessage();};
  $("newChannelBtn").onclick=async()=>{
    const name=(prompt(t("channel_prompt"))||"").trim()
      .toLowerCase().replace(/[^a-z0-9-]/g,"-");
    if(!name)return;
    if(DEMO){const d=demoDB();d.channels.push({id:"ch-"+name+"-"+Date.now(),name,kind:"client",client_name:name});demoSave(d);}
    else{const{error}=await sb.from("channels").insert({name,kind:"client",client_name:name,created_by:me.id});
      if(error){toast(error.message);return;}}
    await loadAll();};
  $("gameTabs").querySelectorAll("[data-game]").forEach(b=>b.onclick=()=>{
    $("gameTabs").querySelectorAll("[data-game]").forEach(x=>x.classList.remove("active-game"));
    b.classList.add("active-game");
    const g=b.dataset.game;
    if(g==="chess")window.Games.renderChess($("gameArea"),saveScore);
    if(g==="uno")window.Games.renderUno($("gameArea"),saveScore);
    if(g==="shan")window.Games.renderShan($("gameArea"),saveScore);
  });
}
document.addEventListener("DOMContentLoaded",()=>{applyI18n();fillPriorityOptions();init();});
