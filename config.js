// ============================================================
// ONE.A Workflow — configuration
// Fill these two values AFTER creating the new Supabase project:
//   Supabase Dashboard -> Project Settings -> API
// Until then the app runs in clearly-labelled DEMO mode
// (localStorage only, no real team data).
// The anon/publishable key is safe in frontend code ONLY because
// Row Level Security (supabase/schema.sql) restricts every table
// to signed-in users. Never put the service_role key here.
// ============================================================
window.APP_CONFIG = {
  SUPABASE_URL: "https://YOUR-PROJECT-REF.supabase.co",
  SUPABASE_ANON_KEY: "YOUR_SUPABASE_ANON_KEY",
  WORK_START_TIME: "09:00", // check-ins after this are flagged late
  DEFAULT_OFFICE_RADIUS_M: 200, // geofence radius (GPS drift indoors); Owner/HR set the real office pin in the app
  TIMEZONE: "Asia/Yangon"
};
