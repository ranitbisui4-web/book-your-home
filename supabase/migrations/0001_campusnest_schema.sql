-- CampusNest: Full-Stack Schema Migration (PostgreSQL + PostGIS)
-- Covers Section 4.4 of CampusNest Full-Stack Web Project Plan

create extension if not exists "pgcrypto";
create extension if not exists "postgis";

-- Custom types
do $$ begin
  create type app_role as enum ('student', 'owner', 'delivery_partner', 'verifier', 'admin');
exception when duplicate_object then null; end $$;

do $$ begin
  create type trust_level as enum ('L0', 'L1', 'L2', 'L3');
exception when duplicate_object then null; end $$;

do $$ begin
  create type stay_listing_status as enum ('pending', 'live', 'unconfirmed', 'hidden', 'rejected');
exception when duplicate_object then null; end $$;

do $$ begin
  create type stay_request_status as enum ('pending', 'held', 'refused', 'expired', 'withdrawn', 'moved_in');
exception when duplicate_object then null; end $$;

do $$ begin
  create type veg_order_status as enum ('placed', 'locked', 'on_the_way', 'delivered', 'problem', 'cancelled');
exception when duplicate_object then null; end $$;

do $$ begin
  create type book_condition as enum ('like_new', 'good', 'fair');
exception when duplicate_object then null; end $$;

do $$ begin
  create type book_listing_status as enum ('for_sale', 'free', 'reserved', 'sold', 'expired', 'removed');
exception when duplicate_object then null; end $$;

do $$ begin
  create type book_request_status as enum ('pending', 'accepted', 'declined', 'expired', 'completed');
exception when duplicate_object then null; end $$;

-- 1. Users & Geography
create table if not exists colleges (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_bn text not null,
  city text not null,
  location geography(point, 4326) not null,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists areas (
  id uuid primary key default gen_random_uuid(),
  college_id uuid not null references colleges(id) on delete cascade,
  name text not null,
  name_bn text not null,
  avg_commute_cost_monthly integer not null default 300,
  center geography(point, 4326) not null,
  created_at timestamptz not null default now()
);

create table if not exists profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text not null,
  email text not null unique,
  phone text,
  language text not null default 'en' check (language in ('en', 'bn')),
  is_adult_confirmed boolean not null default false check (is_adult_confirmed = true),
  college_id uuid references colleges(id),
  course text,
  semester integer check (semester between 1 and 10),
  email_alerts boolean not null default true,
  push_alerts boolean not null default false,
  consent_given_at timestamptz not null default now(),
  strike_count integer not null default 0,
  blocked_until timestamptz,
  banned boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists user_roles (
  user_id uuid not null references profiles(id) on delete cascade,
  role app_role not null,
  assigned_by uuid references profiles(id),
  assigned_at timestamptz not null default now(),
  primary key (user_id, role)
);

-- 2. Stays & Trust
create table if not exists properties (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references profiles(id) on delete cascade,
  college_id uuid not null references colleges(id),
  area_id uuid references areas(id),
  title text not null,
  title_bn text,
  property_type text not null check (property_type in ('mess', 'pg', 'hostel', 'flat')),
  gender_allowed text not null check (gender_allowed in ('boys', 'girls', 'any')),
  address text not null,
  location geography(point, 4326) not null,
  is_broker boolean not null default false,
  broker_fee integer not null default 0 check (broker_fee >= 0),
  rules text[] not null default '{}',
  amenities text[] not null default '{}',
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);
create index if not exists properties_location_gix on properties using gist (location);

create table if not exists rooms (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  label text not null,
  capacity integer not null check (capacity between 1 and 8),
  has_attached_bath boolean not null default false,
  has_ac boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists beds (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references rooms(id) on delete cascade,
  label text not null,
  is_occupied boolean not null default false,
  created_at timestamptz not null default now()
);

create table if not exists listings (
  id uuid primary key default gen_random_uuid(),
  property_id uuid not null references properties(id) on delete cascade,
  room_id uuid not null references rooms(id) on delete cascade,
  rent_monthly integer not null check (rent_monthly > 0),
  electricity_monthly integer not null default 0 check (electricity_monthly >= 0),
  water_wifi_monthly integer not null default 0 check (water_wifi_monthly >= 0),
  meal_estimate_monthly integer not null default 0 check (meal_estimate_monthly >= 0),
  maintenance_monthly integer not null default 0 check (maintenance_monthly >= 0),
  commute_monthly integer not null default 0 check (commute_monthly >= 0),
  deposit integer not null default 0 check (deposit >= 0),
  broker_fee integer not null default 0 check (broker_fee >= 0),
  notice_days integer not null default 30 check (notice_days >= 0),
  status stay_listing_status not null default 'pending',
  trust_level trust_level not null default 'L0',
  trust_expires_at timestamptz,
  last_vacancy_confirmed_at timestamptz,
  vacancy_prompt_sent_at timestamptz,
  odd_price_flag boolean not null default false,
  duplicate_photo_flag boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists listings_status_idx on listings (status, rent_monthly);

create table if not exists verification_checks (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  verifier_id uuid references profiles(id),
  level trust_level not null,
  phone_verified boolean not null default false,
  owner_id_checked boolean not null default false,
  site_visited boolean not null default false,
  notes text,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists safety_checks (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  verifier_id uuid not null references profiles(id),
  exit_clear boolean not null,
  electrical_safe_visual boolean not null,
  lighting_adequate boolean not null,
  water_clean_visual boolean not null,
  lockable_doors boolean not null,
  notes text,
  disclaimer text not null default 'Visual check only, not a structural safety certificate.',
  checked_at timestamptz not null default now()
);

create table if not exists vacancy_confirmations (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  owner_id uuid not null references profiles(id),
  vacant_beds_count integer not null check (vacant_beds_count >= 0),
  confirmed_at timestamptz not null default now()
);

create table if not exists stay_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references listings(id) on delete cascade,
  bed_id uuid not null references beds(id) on delete cascade,
  student_id uuid not null references profiles(id) on delete cascade,
  message text,
  status stay_request_status not null default 'pending',
  hold_expires_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Section 4.4 critical partial unique indexes
create unique index if not exists one_hold_per_bed
  on stay_requests (bed_id) where status = 'held';
create unique index if not exists one_hold_per_student
  on stay_requests (student_id) where status = 'held';

create table if not exists shortlists (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  token text not null unique,
  listing_ids uuid[] not null default '{}',
  title text not null default 'Shortlisted Stays',
  created_at timestamptz not null default now()
);

-- 3. My Stay
create table if not exists condition_reports (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade,
  phase text not null check (phase in ('move_in', 'move_out')),
  deposit_amount integer not null check (deposit_amount >= 0),
  notice_days integer not null check (notice_days >= 0),
  terms_summary text not null,
  photos text[] not null default '{}',
  created_at timestamptz not null default now()
);

create table if not exists rent_receipts (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  owner_id uuid not null references profiles(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade,
  month_label text not null,
  amount integer not null check (amount > 0),
  payment_method text not null check (payment_method in ('upi', 'cash')),
  upi_reference text,
  owner_confirmed boolean not null default false,
  owner_confirmed_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists complaints (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  property_id uuid not null references properties(id) on delete cascade,
  title text not null,
  description text not null,
  photos text[] not null default '{}',
  status text not null default 'open' check (status in ('open', 'acknowledged', 'in_progress', 'resolved')),
  owner_response text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 4. Mess Accounts
create table if not exists mess_groups (
  id uuid primary key default gen_random_uuid(),
  property_id uuid references properties(id),
  name text not null,
  fixed_cost_monthly integer not null default 0 check (fixed_cost_monthly >= 0),
  active_month text not null, -- YYYY-MM
  manager_id uuid references profiles(id),
  created_at timestamptz not null default now()
);

create table if not exists mess_members (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references mess_groups(id) on delete cascade,
  user_id uuid not null references profiles(id) on delete cascade,
  joined_at timestamptz not null default now(),
  unique (mess_id, user_id)
);

create table if not exists meal_marks (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references mess_members(id) on delete cascade,
  mess_id uuid not null references mess_groups(id) on delete cascade,
  meal_date date not null,
  breakfast numeric(3,1) not null default 0 check (breakfast >= 0),
  lunch numeric(3,1) not null default 0 check (lunch >= 0),
  dinner numeric(3,1) not null default 0 check (dinner >= 0),
  updated_by uuid references profiles(id),
  updated_at timestamptz not null default now()
);

create unique index if not exists one_meal_mark_per_day
  on meal_marks (member_id, meal_date);

create table if not exists market_expenses (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references mess_groups(id) on delete cascade,
  month_key text not null, -- YYYY-MM
  paid_by_user_id uuid not null references profiles(id),
  amount integer not null check (amount > 0),
  description text not null,
  bill_photo_url text,
  source text not null default 'manual' check (source in ('manual', 'veg_order')),
  veg_order_id uuid,
  expense_date date not null default current_date,
  created_at timestamptz not null default now()
);

create table if not exists month_closes (
  id uuid primary key default gen_random_uuid(),
  mess_id uuid not null references mess_groups(id) on delete cascade,
  month_key text not null,
  total_spending integer not null,
  total_meals numeric(8,2) not null,
  meal_rate numeric(10,2) not null,
  fixed_cost_per_member numeric(10,2) not null,
  closed_by uuid references profiles(id),
  closed_at timestamptz not null default now(),
  locked boolean not null default true,
  unique (mess_id, month_key)
);

-- 5. Vegetable Orders
create table if not exists veg_items (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  name_bn text not null,
  unit text not null default 'kg',
  category text not null default 'vegetable',
  active boolean not null default true
);

create table if not exists daily_prices (
  id uuid primary key default gen_random_uuid(),
  veg_item_id uuid not null references veg_items(id) on delete cascade,
  price_date date not null,
  price_per_unit integer not null check (price_per_unit > 0),
  available boolean not null default true,
  published_by uuid references profiles(id),
  created_at timestamptz not null default now(),
  unique (veg_item_id, price_date)
);

create table if not exists delivery_partners (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade unique,
  area_id uuid references areas(id),
  id_checked boolean not null default false,
  active boolean not null default true,
  pilot_guarantee_per_round integer not null default 200,
  created_at timestamptz not null default now()
);

create table if not exists delivery_runs (
  id uuid primary key default gen_random_uuid(),
  run_date date not null unique,
  partner_id uuid references delivery_partners(id),
  status text not null default 'pending' check (status in ('pending', 'shopping', 'delivering', 'completed')),
  locked_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists veg_orders (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  mess_id uuid references mess_groups(id),
  run_date date not null,
  status veg_order_status not null default 'placed',
  subtotal integer not null check (subtotal >= 150),
  delivery_fee integer not null default 10,
  total integer not null,
  payment_method text not null default 'cash' check (payment_method in ('cash', 'upi')),
  paid boolean not null default false,
  delivery_code text not null,
  out_of_stock_pref text not null default 'skip' check (out_of_stock_pref in ('replace', 'skip')),
  is_standing_weekly boolean not null default false,
  gate_note text,
  problem_note text,
  problem_photo_url text,
  problem_reported_at timestamptz,
  delivered_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null references veg_orders(id) on delete cascade,
  veg_item_id uuid not null references veg_items(id),
  quantity numeric(5,2) not null check (quantity > 0),
  unit_price integer not null check (unit_price > 0),
  market_actual_price integer,
  price_alert_approved boolean,
  line_total integer not null
);

-- 6. Book Exchange
create table if not exists books (
  id uuid primary key default gen_random_uuid(),
  isbn text unique,
  title text not null,
  author text not null,
  edition text,
  mrp integer not null check (mrp > 0),
  course text not null,
  semester integer not null check (semester between 1 and 10),
  subject text not null,
  created_at timestamptz not null default now()
);

create table if not exists book_listings (
  id uuid primary key default gen_random_uuid(),
  book_id uuid not null references books(id) on delete cascade,
  seller_id uuid not null references profiles(id) on delete cascade,
  condition book_condition not null,
  asking_price integer not null check (asking_price >= 0),
  is_free boolean not null default false,
  is_bundle boolean not null default false,
  bundle_note text,
  is_original_confirmed boolean not null default true check (is_original_confirmed = true),
  pickup_spot text not null,
  status book_listing_status not null default 'for_sale',
  expires_at timestamptz not null default (now() + interval '60 days'),
  created_at timestamptz not null default now()
);

create table if not exists book_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid not null references book_listings(id) on delete cascade,
  buyer_id uuid not null references profiles(id) on delete cascade,
  status book_request_status not null default 'pending',
  reservation_expires_at timestamptz,
  created_at timestamptz not null default now()
);

create unique index if not exists one_buyer_per_book
  on book_requests (listing_id) where status = 'accepted';

create table if not exists wanted_books (
  id uuid primary key default gen_random_uuid(),
  student_id uuid not null references profiles(id) on delete cascade,
  title text not null,
  course text not null,
  semester integer not null check (semester between 1 and 10),
  subject text not null,
  max_budget integer,
  fulfilled boolean not null default false,
  created_at timestamptz not null default now()
);

-- 7. Safety, Reviews, Sponsors & System
create table if not exists reviews (
  id uuid primary key default gen_random_uuid(),
  reviewer_id uuid not null references profiles(id) on delete cascade,
  target_type text not null check (target_type in ('stay', 'veg_order', 'book_sale')),
  target_id uuid not null,
  rating integer not null check (rating between 1 and 5),
  comment text,
  verified_tx boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists sponsors (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  description text not null,
  category text not null check (category in ('stationery', 'tiffin', 'cycle', 'library', 'coaching')),
  cta_url text not null,
  label text not null default 'Sponsored' check (label = 'Sponsored'),
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists reports (
  id uuid primary key default gen_random_uuid(),
  reporter_id uuid not null references profiles(id),
  target_type text not null check (target_type in ('listing', 'user', 'veg_order', 'book_listing')),
  target_id uuid not null,
  reason text not null,
  details text,
  status text not null default 'open' check (status in ('open', 'reviewing', 'resolved', 'dismissed')),
  resolution_note text,
  strike_issued boolean not null default false,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists strikes (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references profiles(id) on delete cascade,
  report_id uuid references reports(id),
  strike_number integer not null check (strike_number >= 1),
  action text not null check (action in ('warning', 'block_7d', 'ban')),
  reason text not null,
  issued_by uuid references profiles(id),
  issued_at timestamptz not null default now()
);

create table if not exists audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_id uuid references profiles(id),
  action text not null,
  entity_type text not null,
  entity_id text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table if not exists outbox (
  id uuid primary key default gen_random_uuid(),
  channel text not null check (channel in ('email', 'push', 'partner_dispatch')),
  recipient_id uuid references profiles(id),
  event_type text not null,
  payload jsonb not null,
  attempts integer not null default 0,
  sent_at timestamptz,
  last_error text,
  created_at timestamptz not null default now()
);
