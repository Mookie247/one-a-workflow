/* ONE.A Workflow i18n — English / Myanmar.
   Static strings: data-i18n / data-i18n-ph attributes in index.html.
   Dynamic strings: window.t("key", {var}) in app.js / games.js.
   Choice persisted in localStorage wf_lang, default Myanmar. */
(function () {
"use strict";
const DICT = {
en: {
  app_subtitle:"Agency team workspace — attendance, tasks, chat and games",
  email:"Email", password:"Password", login:"Log in",
  no_account:"No account yet? Ask the Owner / HR. Self sign-up is disabled.",
  demo_pick:"Pick a demo role to try everything:",
  demo_banner:"DEMO MODE — preview only, not real team data (localStorage)",
  demo_badge:"Demo",
  workspace:"Workspace", nav_dashboard:"Dashboard", nav_tasks:"Tasks",
  nav_attendance:"Check In / Out", nav_activity:"Activity", nav_chat:"Group Chat",
  nav_games:"Games Lounge", nav_team:"Team", logout:"Log out",
  search_ph:"Search tasks, clients…",
  dash_today:"Today at a glance", dash_recent:"Recent activity",
  quick_actions:"Quick actions", qa_new_task:"New task (Brief)", qa_checkin:"Check in / out",
  qa_chat:"Open group chat", qa_games:"Games lounge",
  stat_open:"Open tasks", stat_mine:"My tasks", stat_overdue:"Overdue", stat_checked:"Checked in today",
  dash_checked_in:"Checked in at {time}", dash_late:"Late", dash_checked_out:"Checked out at {time}",
  dash_working:"Working now", dash_not_in:"Not checked in yet today — open Check In / Out.",
  no_activity:"No activity yet",
  tasks_title:"Tasks — Workflow Board", new_task:"+ New task (Brief)",
  tasks_flow:"Account Brief → Content → Graphic → Internal Review → Approve → Posted / Done",
  task_search_ph:"Search client / task", filter_all:"All tasks", filter_mine:"My tasks",
  status_brief:"Brief (Account)", status_content:"Content", status_graphic:"Graphic",
  status_review:"Internal Review", status_approve:"Approve", status_posted:"Posted", status_done:"Done",
  pri_low:"Low", pri_normal:"Normal", pri_high:"High", pri_urgent:"Urgent",
  revision:"revision",
  att_title:"Check In / Check Out", att_not_in:"Not in yet today. Work starts {time}",
  att_in:"Checked in today: {time}", att_late:"Late", att_ontime:"On time",
  att_from_office:"{dist} from office", att_out:"checked out: {time}", att_outside_out:"checked out outside office",
  geo_initial:"Check-in only activates inside the office location.",
  geo_check:"Check location", geo_checking:"Checking your location…",
  geo_no_office:"Office location is not set yet — Owner/HR sets it below while at the office. Check-in stays inactive until then.",
  geo_prompt:"Check-in activates only within {radius} m of the office. Tap “Check location”.",
  geo_inside:"You are at the office — {dist} away (radius {radius} m, GPS accuracy ±{acc} m)",
  geo_outside:"You are outside the office — {dist} away (radius {radius} m). Check in when you arrive.",
  check_in:"Check In", check_out:"Check Out",
  att_policy:"Check-in: only inside the office radius. Check-out: anywhere (client meetings happen) — but outside check-outs are flagged for HR.",
  att_privacy:"Privacy: location is read only when you tap check-in / check-out. No continuous tracking.",
  office_title:"Office location (Owner / HR)",
  office_hint:"Most accurate: tap “Set office here” while physically at the office. Default radius 200 m (GPS drifts indoors).",
  latitude:"Latitude", longitude:"Longitude", radius_m:"Radius (metres)",
  set_office_here:"Set office location here", save:"Save",
  office_pin:"Current office pin: {lat}, {lng} · radius {radius} m",
  office_no_pin:"No office pin yet — team check-in unlocks after it is set.",
  att_list_team:"Today's team attendance (HR/Owner view)", att_list_mine:"My attendance",
  th_person:"Person", th_day:"Day", th_in:"In", th_out:"Out", th_duration:"Duration",
  th_location:"Location", th_name:"Name", th_role:"Role", th_active:"Active",
  hours:"{h} hrs", outside_out_short:"outside out", no_records:"No records yet",
  activity_title:"Activity View", act_all_people:"All people", act_client_ph:"Client name",
  clear:"Clear", no_activity_filter:"No activity matches",
  chat_title:"Group Chat", new_channel:"+ Client channel", msg_ph:"Write a message… (Enter to send)",
  send:"Send",
  games_title:"Games Lounge", games_sub:"Break time — play against the bots, scores are saved.",
  game_chess:"Chess", game_chess_desc:"You play White against the bot. Full legal moves.",
  game_uno:"UNO", game_uno_desc:"You against 3 bots. Skip, reverse, +2, wild, +4.",
  game_shan:"Shan Koe Mee", game_shan_desc:"Myanmar classic against 3 bots. Natural 8/9 wins.",
  play:"Play", scores_title:"Game Scores", scores_empty:"Scores will appear here after you play",
  pts:"pts",
  team_title:"Team — Staff & Roles",
  team_hint:"Real mode: Owner creates the user in Supabase Auth first, then sets the role here (see README).",
  task_new:"New task — Brief", task_edit:"Edit task", f_title:"Title",
  f_title_ph:"e.g. Christmas static post", f_client:"Client", f_client_ph:"Client name",
  f_brief:"Brief / Direction", f_status:"Status", f_priority:"Priority",
  f_assignee:"Assignee", f_deadline:"Deadline", f_link:"Drive / Attachment link",
  unassigned:"— Unassigned —", revision_btn:"Request revision", delete:"Delete",
  comments:"Comments", comment_ph:"Write a comment…", add:"Add", no_comments:"No comments yet",
  // toasts / alerts / errors
  login_failed:"Login failed: {msg}",
  no_profile:"Login works but no profile/role yet — ask the Owner to set your role.",
  inactive:"Account is inactive — contact HR/Owner.",
  title_required:"Please enter a title", saved:"Saved", save_failed:"Save failed: {msg}",
  confirm_delete:"Delete this task?", revision_done:"Revision requested",
  save_task_first:"Save the task first",
  geo_unsupported:"Location is not supported on this browser/device",
  geo_denied:"Location permission is off — allow Location for this site in browser settings",
  geo_timeout:"Location is taking long — step outside / near a window and try again",
  geo_unavailable:"Location unavailable — check GPS/Location services are on",
  no_office_yet:"Office location is not set yet",
  no_location_checkin:"No location, so check-in is not possible",
  outside_checkin:"Outside the office, check-in is not possible ({dist})",
  already_in:"Already checked in today", nothing_checkout:"Nothing to check out",
  checked_in_toast:"Checked in", checked_out_toast:"Checked out",
  bad_coords:"Latitude/Longitude look wrong",
  office_saved:"Office location saved",
  pin_taken:"Pin captured (accuracy ±{acc} m) — tap Save",
  no_location_perm:"No location — check permission",
  role_changed:"Role updated", send_failed:"Could not send: {msg}",
  channel_prompt:"Client channel name (e.g. client-name)",
  // games
  chess_title:"Chess — You are White vs Bot (Black)",
  chess_hint:"Tap a piece, then a highlighted square. Promotion is automatic Queen.",
  chess_mate_win:"Checkmate — you win!", chess_mate_lose:"Checkmate — bot wins",
  chess_stalemate:"Stalemate — draw", chess_your_turn:"Your turn", chess_bot:"Bot is thinking…",
  chess_check:"Check!", new_game:"New game",
  uno_title:"UNO — You vs 3 bots", uno_your_turn:"Your turn — match colour or number",
  uno_bot_turn:"Bot {n}'s turn…", uno_top:"Top card", uno_colour:"Current colour",
  uno_cards:"{n} cards", uno_choose_colour:"Choose a colour:", uno_draw:"Draw card",
  uno_win:"UNO — you win!", uno_lose:"Bot {n} wins",
  shan_title:"Shan Koe Mee — vs 3 bots",
  shan_hint:"Two cards totalling 8/9 is a Natural. On 5 or less you may draw a third. J/Q/K/10 = 0, A = 1. Points:",
  shan_deal:"Deal", shan_your_cards:"Your cards ({v} points)", shan_draw:"Draw one more",
  shan_stand:"Stand", shan_next:"Next round",
  shan_you:"You {v} points", shan_bot_win:"Bot {n}: {v} — you win +10",
  shan_bot_lose:"Bot {n}: {v} — you lose −10", shan_bot_draw:"Bot {n}: {v} — draw",
  shan_points:"Points: {p}"
},
my: {
  app_subtitle:"Agency team workspace — အလုပ်ဝင် / task / chat / games",
  email:"Email", password:"Password", login:"Login ဝင်မယ်",
  no_account:"Account မရှိသေးရင် Owner / HR ကို ပြောပါ။ Self sign-up ပိတ်ထားပါတယ်။",
  demo_pick:"Demo role တစ်ခုရွေးပြီး အကုန်စမ်းကြည့်ပါ:",
  demo_banner:"DEMO MODE — စမ်းသပ်ကြည့်ဖို့ပဲ၊ real team data မဟုတ်ပါ (localStorage)",
  demo_badge:"Demo",
  workspace:"Workspace", nav_dashboard:"Dashboard", nav_tasks:"Tasks အလုပ်",
  nav_attendance:"Check In/Out", nav_activity:"Activity", nav_chat:"Group Chat",
  nav_games:"Games Lounge", nav_team:"Team", logout:"Logout ထွက်မယ်",
  search_ph:"Task / client ရှာပါ…",
  dash_today:"ဒီနေ့ အခြေအနေ", dash_recent:"နောက်ဆုံး Activity",
  quick_actions:"အမြန်လုပ်ဆောင်ရန်", qa_new_task:"Task အသစ် (Brief)", qa_checkin:"Check in / out",
  qa_chat:"Group chat ဖွင့်မယ်", qa_games:"Games lounge",
  stat_open:"လုပ်နေဆဲ Tasks", stat_mine:"ကိုယ့်အလုပ်", stat_overdue:"Deadline ကျော်", stat_checked:"ဒီနေ့ Check-in ဝင်ပြီး",
  dash_checked_in:"Check-in: {time}", dash_late:"နောက်ကျ", dash_checked_out:"Check-out: {time}",
  dash_working:"အလုပ်လုပ်နေဆဲ", dash_not_in:"ဒီနေ့ check-in မဝင်ရသေးပါ — Check In/Out tab မှာ ဝင်ပါ။",
  no_activity:"Activity မရှိသေးပါ",
  tasks_title:"Tasks — Workflow Board", new_task:"+ Task အသစ် (Brief)",
  tasks_flow:"Account Brief → Content → Graphic → Internal Review → Approve → Posted / Done",
  task_search_ph:"Client / task ရှာပါ", filter_all:"အကုန်", filter_mine:"ကိုယ့်အလုပ်",
  status_brief:"Brief (Account)", status_content:"Content", status_graphic:"Graphic",
  status_review:"Internal Review", status_approve:"Approve", status_posted:"Posted", status_done:"Done",
  pri_low:"Low အနိမ့်", pri_normal:"Normal ပုံမှန်", pri_high:"High အမြင့်", pri_urgent:"Urgent အရေးကြီး",
  revision:"revision",
  att_title:"Check In / Check Out", att_not_in:"ဒီနေ့ မဝင်ရသေးပါ။ အလုပ်စချိန် {time}",
  att_in:"ဒီနေ့ check-in: {time}", att_late:"Late နောက်ကျ", att_ontime:"On time အချိန်မှန်",
  att_from_office:"ရုံးကနေ {dist}", att_out:"check-out: {time}", att_outside_out:"ရုံးအပြင်က check-out",
  geo_initial:"Check-in က ရုံး location အတွင်းမှာမှ Active ဖြစ်ပါမယ်။",
  geo_check:"Location စစ်မယ်", geo_checking:"Location စစ်နေပါတယ်…",
  geo_no_office:"ရုံး location မသတ်မှတ်ရသေးပါ — Owner/HR က ရုံးမှာနေချိန် အောက်မှာ သတ်မှတ်ပေးပါ။ သတ်မှတ်ပြီးမှ check-in ရပါမယ်။",
  geo_prompt:"ရုံး radius {radius} m အတွင်းမှာမှ Check-in Active ဖြစ်ပါမယ်။ “Location စစ်မယ်” ကို နှိပ်ပါ။",
  geo_inside:"ရုံးအတွင်း ရောက်နေပါတယ် — ရုံးကနေ {dist} (radius {radius} m, GPS accuracy ±{acc} m)",
  geo_outside:"ရုံးအပြင်မှာ ရှိနေပါတယ် — ရုံးကနေ {dist} (radius {radius} m)။ ရုံးရောက်မှ Check-in ရပါမယ်။",
  check_in:"Check In ဝင်မယ်", check_out:"Check Out ထွက်မယ်",
  att_policy:"Check-in: ရုံး radius အတွင်းမှာပဲ ရပါတယ်။ Check-out: client meeting ကနေ ပြန်ထွက်ရတာမျိုး ရှိနိုင်လို့ ဘယ်နေရာကမဆို ရပါတယ် — ဒါပေမဲ့ ရုံးအပြင်က check-out ဆိုရင် HR မြင်အောင် flag ပြထားပါမယ်။",
  att_privacy:"Privacy: location ကို check-in / check-out နှိပ်တဲ့ အချိန်မှာပဲ ဖတ်ပါတယ်။ အမြဲတမ်း tracking မလုပ်ပါ။",
  office_title:"ရုံး Location သတ်မှတ်ရန် (Owner / HR)",
  office_hint:"ရုံးမှာ ကိုယ်တိုင်ရောက်နေချိန် “ဒီနေရာကို ရုံးအဖြစ် သတ်မှတ်မယ်” ကို နှိပ်တာ အတိကျဆုံးပါ။ Radius default 200m (အဆောက်အအုံအတွင်း GPS လွဲတတ်လို့)။",
  latitude:"Latitude", longitude:"Longitude", radius_m:"Radius (metres)",
  set_office_here:"ဒီနေရာကို ရုံးအဖြစ် သတ်မှတ်မယ်", save:"Save သိမ်းမယ်",
  office_pin:"လက်ရှိ ရုံး pin: {lat}, {lng} · radius {radius} m",
  office_no_pin:"ရုံး pin မရှိသေးပါ — သတ်မှတ်ပြီးမှ team check-in ရပါမယ်။",
  att_list_team:"ဒီနေ့ Team မှတ်တမ်း (HR/Owner view)", att_list_mine:"ကိုယ့်မှတ်တမ်း",
  th_person:"လူ", th_day:"နေ့", th_in:"In", th_out:"Out", th_duration:"ကြာချိန်",
  th_location:"Location", th_name:"နာမည်", th_role:"Role", th_active:"Active",
  hours:"{h} နာရီ", outside_out_short:"အပြင်က out", no_records:"မှတ်တမ်း မရှိသေးပါ",
  activity_title:"Activity View", act_all_people:"လူ အကုန်", act_client_ph:"Client name",
  clear:"Clear ရှင်းမယ်", no_activity_filter:"Activity မရှိပါ",
  chat_title:"Group Chat", new_channel:"+ Client channel", msg_ph:"Message ရေးပါ… (Enter = ပို့)",
  send:"ပို့မယ်",
  games_title:"Games Lounge", games_sub:"အနားယူချိန် — bot တွေနဲ့ ဆော့ပါ၊ score သိမ်းထားပါမယ်။",
  game_chess:"Chess", game_chess_desc:"မင်း အဖြူ၊ Bot အမည်း။ Legal move အပြည့်။",
  game_uno:"UNO", game_uno_desc:"မင်း vs Bot ၃ ယောက်။ Skip, reverse, +2, wild, +4။",
  game_shan:"Shan Koe Mee ရှမ်းကိုးမီး", game_shan_desc:"မြန်မာ classic၊ Bot ၃ ယောက်နဲ့။ Natural ၈/၉ နိုင်။",
  play:"ဆော့မယ်", scores_title:"Game Scores", scores_empty:"Game ဆော့ပြီးရင် score ဒီမှာ ပေါ်မယ်",
  pts:"pts",
  team_title:"Team — Staff & Roles",
  team_hint:"Real mode: Owner က Supabase Auth မှာ user အရင်ဆောက်ပြီး ဒီမှာ role သတ်မှတ်ပါ (README ကြည့်ပါ)။",
  task_new:"Task အသစ် — Brief", task_edit:"Task ပြင်မယ်", f_title:"Title",
  f_title_ph:"ဥပမာ: Christmas static post", f_client:"Client", f_client_ph:"Client name",
  f_brief:"Brief / Direction", f_status:"Status", f_priority:"Priority",
  f_assignee:"Assignee တာဝန်ခံ", f_deadline:"Deadline", f_link:"Drive / Attachment link",
  unassigned:"— မသတ်မှတ်သေး —", revision_btn:"Revision တောင်းမယ်", delete:"Delete ဖျက်မယ်",
  comments:"Comments", comment_ph:"Comment ရေးပါ…", add:"ထည့်မယ်", no_comments:"Comment မရှိသေးပါ",
  login_failed:"Login မရပါ: {msg}",
  no_profile:"Login ရပေမဲ့ profile/role မရှိသေးပါ — Owner ကို role သတ်မှတ်ခိုင်းပါ။",
  inactive:"Account ပိတ်ထားပါတယ် (inactive) — HR/Owner ကို ဆက်သွယ်ပါ။",
  title_required:"Title ထည့်ပါ", saved:"သိမ်းပြီးပြီ", save_failed:"Save မရပါ: {msg}",
  confirm_delete:"Task ဖျက်မှာလား?", revision_done:"Revision တောင်းပြီးပြီ",
  save_task_first:"Task အရင် Save ပါ",
  geo_unsupported:"ဒီ browser/device မှာ location မရပါ",
  geo_denied:"Location permission ပိတ်ထားပါတယ် — browser setting မှာ ဒီ site အတွက် Location ကို Allow လုပ်ပေးပါ",
  geo_timeout:"Location ရဖို့ ကြာနေပါတယ် — အပြင်ဘက်/ပြတင်းပေါက်နား ထွက်ပြီး ထပ်စမ်းပါ",
  geo_unavailable:"Location မရပါ — GPS/Location service ဖွင့်ထားလား စစ်ပါ",
  no_office_yet:"ရုံး location မသတ်မှတ်ရသေးပါ",
  no_location_checkin:"Location မရလို့ check-in မရပါ",
  outside_checkin:"ရုံးအပြင်မှာ ရှိနေလို့ check-in မရပါ ({dist})",
  already_in:"ဒီနေ့ check-in ဝင်ပြီးသားပါ", nothing_checkout:"Check-out လုပ်စရာ မရှိပါ",
  checked_in_toast:"Check-in ပြီးပြီ", checked_out_toast:"Check-out ပြီးပြီ",
  bad_coords:"Latitude/Longitude မှားနေပါတယ်",
  office_saved:"ရုံး location သိမ်းပြီးပြီ",
  pin_taken:"ဒီနေရာ pin ယူပြီးပြီ (accuracy ±{acc} m) — Save နှိပ်ပါ",
  no_location_perm:"Location မရပါ — permission စစ်ပါ",
  role_changed:"Role ပြောင်းပြီးပြီ", send_failed:"ပို့မရပါ: {msg}",
  channel_prompt:"Client channel နာမည် (ဥပမာ: client-name)",
  chess_title:"Chess — မင်း အဖြူ (White) vs Bot အမည်း",
  chess_hint:"အကွက်ကို နှိပ်ပြီး ရွှေ့ပါ။ Promotion = Queen အလိုအလျောက်။",
  chess_mate_win:"Checkmate — မင်းနိုင်ပြီ!", chess_mate_lose:"Checkmate — Bot နိုင်သွားပြီ",
  chess_stalemate:"Stalemate — သရေ", chess_your_turn:"မင်းအလှည့်", chess_bot:"Bot စဉ်းစားနေတယ်…",
  chess_check:"Check!", new_game:"အသစ်ပြန်စ",
  uno_title:"UNO — မင်း vs Bot ၃ ယောက်", uno_your_turn:"မင်းအလှည့် — တူတဲ့ အရောင်/နံပါတ် ချပါ",
  uno_bot_turn:"Bot {n} အလှည့်…", uno_top:"အပေါ်ဆုံးကတ်", uno_colour:"လက်ရှိ အရောင်",
  uno_cards:"{n} ကတ်", uno_choose_colour:"အရောင်ရွေးပါ:", uno_draw:"ကတ်ဆွဲမယ် Draw",
  uno_win:"UNO — မင်းနိုင်ပြီ!", uno_lose:"Bot {n} နိုင်သွားပြီ",
  shan_title:"Shan Koe Mee ရှမ်းကိုးမီး — vs Bot ၃ ယောက်",
  shan_hint:"၂ ကတ် ပေါင်း ၈/၉ = Natural။ ၅ နှင့်အောက်ဆို တတိယကတ် ဆွဲလို့ရတယ်။ J/Q/K/10 = 0၊ A = 1။ Points:",
  shan_deal:"ကတ်ဝေမယ် Deal", shan_your_cards:"မင်းကတ် ({v} မှတ်)", shan_draw:"နောက်တစ်ကတ် ဆွဲမယ်",
  shan_stand:"ဒီအတိုင်း Stand", shan_next:"နောက်တစ်ပွဲ",
  shan_you:"မင်း {v} မှတ်", shan_bot_win:"Bot {n}: {v} — မင်းနိုင် +10",
  shan_bot_lose:"Bot {n}: {v} — မင်းရှုံး −10", shan_bot_draw:"Bot {n}: {v} — သရေ",
  shan_points:"Points: {p}"
}
};
let lang = localStorage.getItem("wf_lang") || "my";
if (!DICT[lang]) lang = "my";
function t(key, vars) {
  let s = (DICT[lang] && DICT[lang][key]) || DICT.en[key] || key;
  if (vars) for (const k in vars) s = s.split("{" + k + "}").join(vars[k]);
  return s;
}
function applyI18n(root) {
  (root || document).querySelectorAll("[data-i18n]").forEach(el => {
    el.textContent = t(el.getAttribute("data-i18n"));
  });
  (root || document).querySelectorAll("[data-i18n-ph]").forEach(el => {
    el.setAttribute("placeholder", t(el.getAttribute("data-i18n-ph")));
  });
  document.querySelectorAll(".lang-toggle [data-lang]").forEach(b => {
    b.classList.toggle("active", b.getAttribute("data-lang") === lang);
    b.setAttribute("aria-pressed", b.getAttribute("data-lang") === lang ? "true" : "false");
  });
  document.documentElement.lang = lang === "my" ? "my" : "en";
}
function setLang(next) {
  if (!DICT[next]) return;
  lang = next;
  localStorage.setItem("wf_lang", lang);
  applyI18n();
  if (typeof window.onLangChange === "function") window.onLangChange(lang);
}
window.I18N = { DICT, t, setLang, applyI18n, get lang() { return lang; } };
window.t = t;
document.addEventListener("DOMContentLoaded", () => {
  applyI18n();
  document.querySelectorAll(".lang-toggle [data-lang]").forEach(b => {
    b.addEventListener("click", () => setLang(b.getAttribute("data-lang")));
  });
});
})();
