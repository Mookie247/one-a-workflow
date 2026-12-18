-- ============================================================
-- ONE.A Workflow — Supabase schema (run once in SQL Editor)
-- New project only. Do NOT run in the F5 / ONE.A website projects.
-- Security model: login required for everything (no anon access),
-- Row Level Security on every table, role checks in policies.
-- Roles: owner / hr / account / content / graphic
-- ============================================================

create extension if not exists pgcrypto;

-- ---------- tables ----------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null unique,
  display_name text not null,
  role text not null check (role in ('owner','hr','account','content','graphic')),
  active boolean not null default true,
  -- My Profile details (self-editable; role/active stay Owner-managed)
  title text not null default '',
  phone text not null default '',
  department text not null default '',
  bio text not null default '',
  birthday date,
  socials jsonb not null default '{}'::jsonb,
  status text not null default 'available'
    check (status in ('available','busy','meeting','leave')),
  status_msg text not null default '',
  avatar_url text not null default '', -- small resized data URL (no storage bucket yet)
  created_at timestamptz not null default now()
);
-- for databases created before the profile-detail columns existed:
alter table public.profiles add column if not exists title text not null default '';
alter table public.profiles add column if not exists phone text not null default '';
alter table public.profiles add column if not exists department text not null default '';
alter table public.profiles add column if not exists bio text not null default '';
alter table public.profiles add column if not exists birthday date;
alter table public.profiles add column if not exists socials jsonb not null default '{}'::jsonb;
alter table public.profiles add column if not exists status text not null default 'available';
alter table public.profiles add column if not exists status_msg text not null default '';
alter table public.profiles add column if not exists avatar_url text not null default '';

create table if not exists public.tasks (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  client_name text not null default '',
  brief text not null default '',
  status text not null default 'brief'
    check (status in ('brief','content','graphic','review','revise','approve','posted','done')),
  priority text not null default 'normal'
    check (priority in ('low','normal','high','urgent')),
  assignee_id uuid references public.profiles(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  deadline timestamptz,
  attachment_url text not null default '',
  revision_count int not null default 0,
  sort_order double precision not null default 1000, -- board card order within a list (drag & drop)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
-- for databases created before sort_order existed:
alter table public.tasks add column if not exists sort_order double precision not null default 1000;
-- revision workflow + report timestamps (safe to re-run):
alter table public.tasks add column if not exists revisions jsonb not null default '[]'::jsonb;
-- Brief = exactly Visual Caption + Content Directions (old brief column kept):
alter table public.tasks add column if not exists visual_caption text not null default '';
alter table public.tasks add column if not exists content_directions text not null default '';
-- Head-level QC gate:
alter table public.profiles add column if not exists is_head boolean not null default false;
alter table public.tasks add column if not exists qc_status text not null default 'pending';
alter table public.tasks add column if not exists qc_by uuid references public.profiles(id) on delete set null;
alter table public.tasks add column if not exists qc_at timestamptz;
alter table public.tasks add column if not exists qc_checklist jsonb not null default '{}'::jsonb;
alter table public.tasks add column if not exists completed_at timestamptz;
alter table public.tasks add column if not exists posted_at timestamptz;
-- Final-result delivery: Creative delivers to the Account creator
-- (tasks.created_by already exists above). final_result holds
-- {link,note,delivered_by,delivered_at,delivered_to,opened_at,opened_by,
--  received_at,received_by}; superseded finals move to final_history.
alter table public.tasks add column if not exists final_result jsonb;
alter table public.tasks add column if not exists final_history jsonb not null default '[]'::jsonb;
alter table public.tasks add column if not exists final_delivered_at timestamptz;
alter table public.tasks add column if not exists final_received_at timestamptz;
alter table public.tasks add column if not exists final_received_by uuid references public.profiles(id) on delete set null;
-- status check for databases created before the Revise stage existed:
alter table public.tasks drop constraint if exists tasks_status_check;
alter table public.tasks add constraint tasks_status_check
  check (status in ('brief','content','graphic','review','revise','approve','posted','done'));

create table if not exists public.task_comments (
  id uuid primary key default gen_random_uuid(),
  task_id uuid not null references public.tasks(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  work_date date not null default (now() at time zone 'Asia/Yangon')::date,
  check_in timestamptz,
  check_out timestamptz,
  is_late boolean not null default false,
  note text not null default '',
  -- geofence evidence (location read only at check-in/out moment)
  check_in_lat double precision,
  check_in_lng double precision,
  check_in_distance_m double precision,
  check_in_accuracy_m double precision,
  check_out_lat double precision,
  check_out_lng double precision,
  check_out_distance_m double precision,
  check_out_accuracy_m double precision,
  check_out_outside boolean not null default false,
  unique (user_id, work_date)
);
-- for databases created before the geofence columns existed
alter table public.attendance add column if not exists check_in_lat double precision;
alter table public.attendance add column if not exists check_in_lng double precision;
alter table public.attendance add column if not exists check_in_distance_m double precision;
alter table public.attendance add column if not exists check_in_accuracy_m double precision;
alter table public.attendance add column if not exists check_out_lat double precision;
alter table public.attendance add column if not exists check_out_lng double precision;
alter table public.attendance add column if not exists check_out_distance_m double precision;
alter table public.attendance add column if not exists check_out_accuracy_m double precision;
alter table public.attendance add column if not exists check_out_outside boolean not null default false;

-- office geofence (singleton row id=1; pin is set by Owner/HR in the app
-- while physically at the office — no coordinates are hardcoded here)
create table if not exists public.office_settings (
  id int primary key check (id = 1),
  office_name text not null default 'Office',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  radius_m int not null default 200 check (radius_m between 20 and 5000),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table if not exists public.activity_log (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null,
  entity_type text not null default '',
  entity_id text not null default '',
  client_name text not null default '',
  detail text not null default '',
  created_at timestamptz not null default now()
);

create table if not exists public.channels (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  kind text not null default 'team' check (kind in ('team','client')),
  client_name text not null default '',
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  channel_id uuid not null references public.channels(id) on delete cascade,
  sender_id uuid not null references public.profiles(id) on delete cascade,
  body text not null default '' check (char_length(body) <= 4000),
  kind text not null default 'text' check (kind in ('text','image','sticker','meme')),
  image_urls jsonb not null default '[]'::jsonb,
  image_url text,
  sticker_id text,
  created_at timestamptz not null default now(),
  check (char_length(body) >= 1 or image_urls <> '[]'::jsonb or sticker_id is not null)
);
-- chat photos / stickers / memes on existing databases
alter table public.messages add column if not exists kind text not null default 'text';
alter table public.messages add column if not exists image_urls jsonb not null default '[]'::jsonb;
alter table public.messages add column if not exists image_url text;
alter table public.messages add column if not exists sticker_id text;
alter table public.messages alter column body set default '';
alter table public.messages drop constraint if exists messages_body_check;
alter table public.messages add constraint messages_body_check
  check (char_length(body) <= 4000
         and (char_length(body) >= 1 or image_urls <> '[]'::jsonb
              or sticker_id is not null));

create table if not exists public.game_scores (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  game text not null check (game in ('chess','uno','shan')),
  result text not null default '',
  score int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists idx_tasks_status on public.tasks(status);
create index if not exists idx_tasks_assignee on public.tasks(assignee_id);
create index if not exists idx_messages_channel on public.messages(channel_id, created_at);
create index if not exists idx_activity_created on public.activity_log(created_at desc);
create index if not exists idx_attendance_date on public.attendance(work_date);

-- ---------- helpers ----------
create or replace function public.current_role()
returns text language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid() and active
$$;

create or replace function public.is_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role() = 'owner', false)
$$;

create or replace function public.is_hr_or_owner()
returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.current_role() in ('owner','hr'), false)
$$;

create or replace function public.haversine_m(
  lat1 double precision, lng1 double precision,
  lat2 double precision, lng2 double precision)
returns double precision language sql immutable as $$
  select 2 * 6371000 * asin(sqrt(
    sin(radians(lat2 - lat1) / 2) ^ 2
    + cos(radians(lat1)) * cos(radians(lat2))
      * sin(radians(lng2 - lng1) / 2) ^ 2))
$$;

-- ---------- geofenced check-in / check-out (the enforcement) ----------
-- The frontend button state is UX only. These RPCs re-validate on the
-- server: signed-in active profile, office pin set, distance <= radius,
-- one check-in per Yangon day. Direct attendance INSERT/UPDATE for your
-- OWN row is blocked by RLS below, so there is no bypass around the RPC.
-- Check-out is allowed anywhere (client meetings) but flagged outside.
create or replace function public.check_in(
  p_lat double precision, p_lng double precision,
  p_accuracy double precision default null)
returns public.attendance
language plpgsql security definer set search_path = public as $$
declare
  v_office public.office_settings;
  v_dist double precision;
  v_today date := (now() at time zone 'Asia/Yangon')::date;
  v_late boolean := (now() at time zone 'Asia/Yangon')::time > time '09:00';
  v_row public.attendance;
begin
  if auth.uid() is null or public.current_role() is null then
    raise exception 'Login လိုပါတယ် (not signed in or no active profile)';
  end if;
  if p_lat is null or p_lng is null
     or p_lat not between -90 and 90 or p_lng not between -180 and 180 then
    raise exception 'Location မရပါ (valid GPS coordinates required)';
  end if;
  select * into v_office from public.office_settings where id = 1;
  if v_office.latitude is null or v_office.longitude is null then
    raise exception 'ရုံး location မသတ်မှတ်ရသေးပါ (office location not set by Owner/HR yet)';
  end if;
  v_dist := public.haversine_m(p_lat, p_lng, v_office.latitude, v_office.longitude);
  if v_dist > v_office.radius_m then
    raise exception 'ရုံးအပြင်မှာ ရှိနေလို့ check-in မရပါ — ရုံးကနေ % m (radius % m)',
      round(v_dist), v_office.radius_m;
  end if;
  select * into v_row from public.attendance
   where user_id = auth.uid() and work_date = v_today;
  if found and v_row.check_in is not null then
    raise exception 'ဒီနေ့ check-in ဝင်ပြီးသားပါ (already checked in today)';
  end if;
  if found then
    update public.attendance set
      check_in = now(), is_late = v_late,
      check_in_lat = p_lat, check_in_lng = p_lng,
      check_in_distance_m = v_dist, check_in_accuracy_m = p_accuracy
     where id = v_row.id returning * into v_row;
  else
    insert into public.attendance
      (user_id, work_date, check_in, is_late,
       check_in_lat, check_in_lng, check_in_distance_m, check_in_accuracy_m)
    values (auth.uid(), v_today, now(), v_late, p_lat, p_lng, v_dist, p_accuracy)
    returning * into v_row;
  end if;
  insert into public.activity_log(actor_id, action, entity_type, entity_id, detail)
  values (auth.uid(), 'check_in', 'attendance', v_row.id::text,
          'Check-in ဝင်ပြီ' || case when v_late then ' (Late)' else '' end
          || ' · ရုံးကနေ ' || round(v_dist) || ' m');
  return v_row;
end $$;

create or replace function public.check_out(
  p_lat double precision default null, p_lng double precision default null,
  p_accuracy double precision default null)
returns public.attendance
language plpgsql security definer set search_path = public as $$
declare
  v_office public.office_settings;
  v_dist double precision;
  v_outside boolean := true;
  v_today date := (now() at time zone 'Asia/Yangon')::date;
  v_row public.attendance;
begin
  if auth.uid() is null or public.current_role() is null then
    raise exception 'Login လိုပါတယ် (not signed in or no active profile)';
  end if;
  select * into v_row from public.attendance
   where user_id = auth.uid() and work_date = v_today;
  if not found or v_row.check_in is null then
    raise exception 'ဒီနေ့ check-in မဝင်ရသေးပါ (no check-in today)';
  end if;
  if v_row.check_out is not null then
    raise exception 'Check-out လုပ်ပြီးသားပါ (already checked out)';
  end if;
  select * into v_office from public.office_settings where id = 1;
  if p_lat is not null and p_lng is not null
     and v_office.latitude is not null and v_office.longitude is not null then
    v_dist := public.haversine_m(p_lat, p_lng, v_office.latitude, v_office.longitude);
    v_outside := v_dist > v_office.radius_m;
  end if;
  update public.attendance set
    check_out = now(),
    check_out_lat = p_lat, check_out_lng = p_lng,
    check_out_distance_m = v_dist, check_out_accuracy_m = p_accuracy,
    check_out_outside = v_outside
   where id = v_row.id returning * into v_row;
  insert into public.activity_log(actor_id, action, entity_type, entity_id, detail)
  values (auth.uid(), 'check_out', 'attendance', v_row.id::text,
          'Check-out ထွက်ပြီ' || case when v_outside then ' (ရုံးအပြင်)' else '' end);
  return v_row;
end $$;

revoke all on function public.check_in(double precision, double precision, double precision) from public, anon;
revoke all on function public.check_out(double precision, double precision, double precision) from public, anon;
grant execute on function public.check_in(double precision, double precision, double precision) to authenticated;
grant execute on function public.check_out(double precision, double precision, double precision) to authenticated;

-- ---------- triggers ----------
create or replace function public.touch_updated_at()
returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end $$;

drop trigger if exists trg_tasks_touch on public.tasks;
create trigger trg_tasks_touch before update on public.tasks
  for each row execute function public.touch_updated_at();

-- activity log for task create / status change (server-side, cannot be faked by client)
create or replace function public.log_task_activity()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    insert into public.activity_log(actor_id, action, entity_type, entity_id, client_name, detail)
    values (auth.uid(), 'task_created', 'task', new.id::text, new.client_name,
            'Task အသစ်: ' || new.title);
  elsif tg_op = 'UPDATE' and old.status is distinct from new.status then
    insert into public.activity_log(actor_id, action, entity_type, entity_id, client_name, detail)
    values (auth.uid(), 'task_status', 'task', new.id::text, new.client_name,
            new.title || ': ' || old.status || ' → ' || new.status);
  end if;
  return new;
end $$;

drop trigger if exists trg_tasks_activity on public.tasks;
create trigger trg_tasks_activity after insert or update on public.tasks
  for each row execute function public.log_task_activity();

-- only Owner may change a role / deactivate someone
create or replace function public.guard_profile_role()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if (new.role is distinct from old.role or new.active is distinct from old.active)
     and not public.is_owner() then
    raise exception 'Only Owner can change roles';
  end if;
  if new.email is distinct from old.email and not public.is_owner() then
    raise exception 'Email is managed by Owner/Auth';
  end if;
  return new;
end $$;

drop trigger if exists trg_profiles_guard on public.profiles;
create trigger trg_profiles_guard before update on public.profiles
  for each row execute function public.guard_profile_role();

-- ---------- RLS ----------
alter table public.profiles      enable row level security;
alter table public.tasks         enable row level security;
alter table public.task_comments enable row level security;
alter table public.attendance    enable row level security;
alter table public.office_settings enable row level security;
alter table public.activity_log  enable row level security;
alter table public.channels      enable row level security;
alter table public.messages      enable row level security;
alter table public.game_scores   enable row level security;

-- profiles: team can see each other; Owner manages; self can edit own name
drop policy if exists profiles_select on public.profiles;
create policy profiles_select on public.profiles for select to authenticated using (true);
drop policy if exists profiles_insert on public.profiles;
-- Owner-only: the very first Owner row is inserted from the SQL Editor
-- (postgres role, bypasses RLS). Self-insert is NOT allowed, otherwise a
-- signed-in user could create their own profile with role 'owner'.
create policy profiles_insert on public.profiles for insert to authenticated
  with check (public.is_owner());
drop policy if exists profiles_update on public.profiles;
create policy profiles_update on public.profiles for update to authenticated
  using (public.is_owner() or id = auth.uid())
  with check (public.is_owner() or id = auth.uid());
drop policy if exists profiles_delete on public.profiles;
create policy profiles_delete on public.profiles for delete to authenticated
  using (public.is_owner());

-- tasks: whole team sees the board; Owner/Account create briefs;
-- assignee, creator, Account and Owner can update; Owner deletes
drop policy if exists tasks_select on public.tasks;
create policy tasks_select on public.tasks for select to authenticated using (true);
drop policy if exists tasks_insert on public.tasks;
create policy tasks_insert on public.tasks for insert to authenticated
  with check (public.current_role() in ('owner','account','hr','content','graphic')
              and created_by = auth.uid());
drop policy if exists tasks_update on public.tasks;
create policy tasks_update on public.tasks for update to authenticated
  using (public.current_role() in ('owner','account')
         or assignee_id = auth.uid() or created_by = auth.uid())
  with check (true);
drop policy if exists tasks_delete on public.tasks;
create policy tasks_delete on public.tasks for delete to authenticated
  using (public.is_owner() or created_by = auth.uid());

-- comments
drop policy if exists comments_select on public.task_comments;
create policy comments_select on public.task_comments for select to authenticated using (true);
drop policy if exists comments_insert on public.task_comments;
create policy comments_insert on public.task_comments for insert to authenticated
  with check (author_id = auth.uid());
drop policy if exists comments_delete on public.task_comments;
create policy comments_delete on public.task_comments for delete to authenticated
  using (author_id = auth.uid() or public.is_owner());

-- office geofence: team reads the pin/radius; only Owner/HR set it
drop policy if exists office_select on public.office_settings;
create policy office_select on public.office_settings for select to authenticated using (true);
drop policy if exists office_insert on public.office_settings;
create policy office_insert on public.office_settings for insert to authenticated
  with check (public.is_hr_or_owner());
drop policy if exists office_update on public.office_settings;
create policy office_update on public.office_settings for update to authenticated
  using (public.is_hr_or_owner()) with check (public.is_hr_or_owner());
drop policy if exists office_delete on public.office_settings;
create policy office_delete on public.office_settings for delete to authenticated
  using (public.is_owner());

-- attendance: own rows readable; HR/Owner see everyone.
-- NO direct insert/update of your OWN row — check-in/out go through the
-- geofence RPCs above. HR/Owner may still correct OTHER people's rows.
drop policy if exists attendance_select on public.attendance;
create policy attendance_select on public.attendance for select to authenticated
  using (user_id = auth.uid() or public.is_hr_or_owner());
drop policy if exists attendance_insert on public.attendance;
create policy attendance_insert on public.attendance for insert to authenticated
  with check (public.is_hr_or_owner() and user_id <> auth.uid());
drop policy if exists attendance_update on public.attendance;
create policy attendance_update on public.attendance for update to authenticated
  using (public.is_hr_or_owner() and user_id <> auth.uid())
  with check (public.is_hr_or_owner() and user_id <> auth.uid());
drop policy if exists attendance_delete on public.attendance;
create policy attendance_delete on public.attendance for delete to authenticated
  using (public.is_hr_or_owner() and user_id <> auth.uid());

-- activity: team timeline readable; you can only log as yourself
-- (task events are also written by the trigger above)
drop policy if exists activity_select on public.activity_log;
create policy activity_select on public.activity_log for select to authenticated using (true);
drop policy if exists activity_insert on public.activity_log;
create policy activity_insert on public.activity_log for insert to authenticated
  with check (actor_id = auth.uid());

-- channels / messages
drop policy if exists channels_select on public.channels;
create policy channels_select on public.channels for select to authenticated using (true);
drop policy if exists channels_insert on public.channels;
create policy channels_insert on public.channels for insert to authenticated
  with check (public.current_role() in ('owner','account','hr'));
drop policy if exists channels_update on public.channels;
create policy channels_update on public.channels for update to authenticated
  using (public.is_owner());
drop policy if exists channels_delete on public.channels;
create policy channels_delete on public.channels for delete to authenticated
  using (public.is_owner());

drop policy if exists messages_select on public.messages;
create policy messages_select on public.messages for select to authenticated using (true);
drop policy if exists messages_insert on public.messages;
create policy messages_insert on public.messages for insert to authenticated
  with check (sender_id = auth.uid());
drop policy if exists messages_delete on public.messages;
create policy messages_delete on public.messages for delete to authenticated
  using (sender_id = auth.uid() or public.is_owner());

-- chat image uploads (photos + meme maker). Private bucket: the app
-- uploads to chat-images/<channel_id>/<uuid>.jpg and stores a long-lived
-- signed URL in messages.image_urls. Authenticated team only.
insert into storage.buckets (id, name, public)
values ('chat-images', 'chat-images', false)
on conflict (id) do nothing;
drop policy if exists chat_images_select on storage.objects;
create policy chat_images_select on storage.objects for select to authenticated
  using (bucket_id = 'chat-images');
drop policy if exists chat_images_insert on storage.objects;
create policy chat_images_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'chat-images');
drop policy if exists chat_images_delete on storage.objects;
create policy chat_images_delete on storage.objects for delete to authenticated
  using (bucket_id = 'chat-images' and (owner = auth.uid() or public.is_owner()));

-- game scores
drop policy if exists scores_select on public.game_scores;
create policy scores_select on public.game_scores for select to authenticated using (true);
drop policy if exists scores_insert on public.game_scores;
create policy scores_insert on public.game_scores for insert to authenticated
  with check (user_id = auth.uid());

-- ---------- realtime ----------
-- (safe to re-run: ignore "already member" errors if they appear)
do $$ begin
  alter publication supabase_realtime add table public.messages;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.tasks;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.activity_log;
exception when duplicate_object then null; end $$;

-- ---------- seed office settings (pin intentionally empty) ----------
insert into public.office_settings (id, radius_m) values (1, 200)
on conflict (id) do nothing;

-- ---------- seed channels ----------
insert into public.channels (name, kind) values
  ('general','team'), ('content','team'), ('graphic','team'), ('account','team')
on conflict (name) do nothing;

-- ---------- daily work done reports (12:00 / 16:45 Asia/Yangon) ----------
-- Shared report history once Supabase is connected; until then the app
-- computes reports live and keeps snapshots in localStorage.
create table if not exists public.daily_reports (
  id uuid primary key default gen_random_uuid(),
  report_date date not null,
  slot text not null check (slot in ('midday','eod')),
  generated_at timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb,
  created_by uuid references public.profiles(id) on delete set null,
  unique (report_date, slot)
);
alter table public.daily_reports enable row level security;
drop policy if exists daily_reports_select on public.daily_reports;
create policy daily_reports_select on public.daily_reports for select to authenticated using (true);
drop policy if exists daily_reports_insert on public.daily_reports;
create policy daily_reports_insert on public.daily_reports for insert to authenticated
  with check (created_by = auth.uid());
drop policy if exists daily_reports_update on public.daily_reports;
create policy daily_reports_update on public.daily_reports for update to authenticated
  using (public.is_hr_or_owner()) with check (public.is_hr_or_owner());

-- ---------- birthday wishes ----------
-- One wish per person per birthday person per day (editable via upsert).
create table if not exists public.birthday_wishes (
  id uuid primary key default gen_random_uuid(),
  birthday_user_id uuid not null references public.profiles(id) on delete cascade,
  from_user_id uuid not null references public.profiles(id) on delete cascade,
  message text not null check (char_length(message) between 1 and 500),
  wish_date date not null default current_date,
  created_at timestamptz not null default now(),
  unique (from_user_id, birthday_user_id, wish_date)
);
alter table public.birthday_wishes enable row level security;
drop policy if exists birthday_wishes_select on public.birthday_wishes;
create policy birthday_wishes_select on public.birthday_wishes for select to authenticated using (true);
drop policy if exists birthday_wishes_insert on public.birthday_wishes;
create policy birthday_wishes_insert on public.birthday_wishes for insert to authenticated
  with check (from_user_id = auth.uid());
drop policy if exists birthday_wishes_update on public.birthday_wishes;
create policy birthday_wishes_update on public.birthday_wishes for update to authenticated
  using (from_user_id = auth.uid()) with check (from_user_id = auth.uid());
drop policy if exists birthday_wishes_delete on public.birthday_wishes;
create policy birthday_wishes_delete on public.birthday_wishes for delete to authenticated
  using (from_user_id = auth.uid() or public.is_owner());
do $$ begin
  alter publication supabase_realtime add table public.birthday_wishes;
exception when duplicate_object then null; end $$;

-- ---------- clients (brands we handle) + content calendar ----------
-- Brand data store: contacts, package (text only), monthly quota,
-- account manager, guideline/Drive/asset links. No prices are seeded.
create table if not exists public.clients (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  industry text not null default '',
  logo_url text not null default '',
  brand_colour text not null default '',
  contact_person text not null default '',
  phone text not null default '',
  email text not null default '',
  facebook_url text not null default '',
  tiktok_url text not null default '',
  website text not null default '',
  package_name text not null default '',
  monthly_quota int check (monthly_quota is null or monthly_quota >= 0),
  account_manager_id uuid references public.profiles(id) on delete set null,
  start_date date,
  status text not null default 'active'
    check (status in ('active','paused','ended')),
  notes text not null default '',
  guideline_url text not null default '',
  drive_url text not null default '',
  assets jsonb not null default '[]'::jsonb, -- [{label,url}]
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tasks add column if not exists client_id uuid
  references public.clients(id) on delete set null;
create table if not exists public.content_calendar (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  entry_date date not null,
  entry_time time,
  platform text not null default 'facebook'
    check (platform in ('facebook','tiktok','instagram','youtube','other')),
  format text not null default 'static'
    check (format in ('static','motion','reel','video','carousel','story','live')),
  title text not null,
  visual_caption text not null default '',
  content_directions text not null default '',
  status text not null default 'idea'
    check (status in ('idea','draft','in_review','approved','posted')),
  assignee_id uuid references public.profiles(id) on delete set null,
  post_link text not null default '',
  task_id uuid references public.tasks(id) on delete set null,
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.tasks add column if not exists calendar_entry_id uuid
  references public.content_calendar(id) on delete set null;
create index if not exists idx_clients_status on public.clients(status);
create index if not exists idx_calendar_client_date
  on public.content_calendar(client_id, entry_date);
create index if not exists idx_tasks_client on public.tasks(client_id);

drop trigger if exists trg_clients_touch on public.clients;
create trigger trg_clients_touch before update on public.clients
  for each row execute function public.touch_updated_at();
drop trigger if exists trg_calendar_touch on public.content_calendar;
create trigger trg_calendar_touch before update on public.content_calendar
  for each row execute function public.touch_updated_at();

alter table public.clients enable row level security;
alter table public.content_calendar enable row level security;
-- clients: whole team reads brand data; Owner/Account/HR add & edit;
-- only Owner deletes.
drop policy if exists clients_select on public.clients;
create policy clients_select on public.clients for select to authenticated using (true);
drop policy if exists clients_insert on public.clients;
create policy clients_insert on public.clients for insert to authenticated
  with check (public.current_role() in ('owner','account','hr'));
drop policy if exists clients_update on public.clients;
create policy clients_update on public.clients for update to authenticated
  using (public.current_role() in ('owner','account','hr'))
  with check (public.current_role() in ('owner','account','hr'));
drop policy if exists clients_delete on public.clients;
create policy clients_delete on public.clients for delete to authenticated
  using (public.is_owner());
-- content calendar: team reads; creative/account roles plan entries;
-- delete by creator, Account/HR or Owner.
drop policy if exists calendar_select on public.content_calendar;
create policy calendar_select on public.content_calendar for select to authenticated using (true);
drop policy if exists calendar_insert on public.content_calendar;
create policy calendar_insert on public.content_calendar for insert to authenticated
  with check (public.current_role() in ('owner','account','hr','content','graphic')
              and created_by = auth.uid());
drop policy if exists calendar_update on public.content_calendar;
create policy calendar_update on public.content_calendar for update to authenticated
  using (public.current_role() in ('owner','account','hr','content','graphic'))
  with check (public.current_role() in ('owner','account','hr','content','graphic'));
drop policy if exists calendar_delete on public.content_calendar;
create policy calendar_delete on public.content_calendar for delete to authenticated
  using (created_by = auth.uid()
         or public.current_role() in ('owner','account','hr'));

-- client logo uploads. Private bucket: app uploads to
-- client-assets/clients/<client_id>/<uuid>.jpg and stores a signed URL.
insert into storage.buckets (id, name, public)
values ('client-assets', 'client-assets', false)
on conflict (id) do nothing;
drop policy if exists client_assets_select on storage.objects;
create policy client_assets_select on storage.objects for select to authenticated
  using (bucket_id = 'client-assets');
drop policy if exists client_assets_insert on storage.objects;
create policy client_assets_insert on storage.objects for insert to authenticated
  with check (bucket_id = 'client-assets'
              and public.current_role() in ('owner','account','hr'));
drop policy if exists client_assets_delete on storage.objects;
create policy client_assets_delete on storage.objects for delete to authenticated
  using (bucket_id = 'client-assets'
         and (owner = auth.uid() or public.is_owner()));

do $$ begin
  alter publication supabase_realtime add table public.clients;
exception when duplicate_object then null; end $$;
do $$ begin
  alter publication supabase_realtime add table public.content_calendar;
exception when duplicate_object then null; end $$;

-- Virtual Office Room presence: one row per person per Yangon work day.
-- mode drives avatar zone (desk/work/break/meeting/games/away/out);
-- x/y are scene percentages derived from mode + stable desk assignment.
create table if not exists public.presence (
  user_id uuid not null references public.profiles(id) on delete cascade,
  work_date date not null default (now() at time zone 'Asia/Yangon')::date,
  mode text not null default 'out'
    check (mode in ('out','desk','work','break','meeting','games','away')),
  zone text not null default 'entrance',
  x numeric,
  y numeric,
  mode_since timestamptz not null default now(),
  explicit_out boolean not null default false,
  break_count int not null default 0 check (break_count >= 0),
  break_total_seconds int not null default 0 check (break_total_seconds >= 0),
  work_total_seconds int not null default 0 check (work_total_seconds >= 0),
  updated_at timestamptz not null default now(),
  primary key (user_id, work_date)
);
create index if not exists idx_presence_work_date
  on public.presence(work_date);
drop trigger if exists trg_presence_touch on public.presence;
create trigger trg_presence_touch before update on public.presence
  for each row execute function public.touch_updated_at();
alter table public.presence enable row level security;
-- presence: whole team reads where everyone is; each person writes only
-- their own row.
drop policy if exists presence_select on public.presence;
create policy presence_select on public.presence for select to authenticated
  using (true);
drop policy if exists presence_insert on public.presence;
create policy presence_insert on public.presence for insert to authenticated
  with check (user_id = auth.uid());
drop policy if exists presence_update on public.presence;
create policy presence_update on public.presence for update to authenticated
  using (user_id = auth.uid())
  with check (user_id = auth.uid());
drop policy if exists presence_delete on public.presence;
create policy presence_delete on public.presence for delete to authenticated
  using (user_id = auth.uid() or public.is_owner());
do $$ begin
  alter publication supabase_realtime add table public.presence;
exception when duplicate_object then null; end $$;
