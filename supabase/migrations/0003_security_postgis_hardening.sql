-- CampusNest: Phase 2 Security Hardening, Missing RLS Policies & PostGIS RPC Functions
-- Run after 0001_campusnest_schema.sql and 0002_rls_policies.sql

-- 1. Helper: check if a user is currently blocked or banned
create or replace function is_user_blocked(uid uuid)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from profiles
    where id = uid
      and (banned = true or (blocked_until is not null and blocked_until > now()))
  );
$$;

-- 2. Trigger: prevent non-admin users from self-modifying moderation or age-verification columns
create or replace function protect_profile_sensitive_columns()
returns trigger language plpgsql security definer as $$
begin
  if auth.uid() is not null and not has_role('admin') then
    if new.strike_count is distinct from old.strike_count
      or new.blocked_until is distinct from old.blocked_until
      or new.banned is distinct from old.banned
      or new.is_adult_confirmed is distinct from old.is_adult_confirmed
      or new.consent_given_at is distinct from old.consent_given_at
    then
      raise exception 'Forbidden: only admins can modify moderation or compliance fields on profiles.';
    end if;
  end if;
  new.updated_at := now();
  return new;
end;
$$;

drop trigger if exists trg_protect_profile_sensitive_columns on profiles;
create trigger trg_protect_profile_sensitive_columns
  before update on profiles
  for each row execute function protect_profile_sensitive_columns();

-- 3. Additional RLS policies missing from 0002
drop policy if exists "vacancy_read" on vacancy_confirmations;
create policy "vacancy_read" on vacancy_confirmations
  for select using (
    owner_id = auth.uid()
    or has_role('admin')
    or has_role('verifier')
  );

drop policy if exists "stay_requests_update" on stay_requests;
create policy "stay_requests_update" on stay_requests
  for update using (
    student_id = auth.uid()
    or has_role('admin')
    or exists (
      select 1 from listings l
      join properties p on p.id = l.property_id
      where l.id = listing_id and p.owner_id = auth.uid()
    )
  );

drop policy if exists "mess_groups_insert" on mess_groups;
create policy "mess_groups_insert" on mess_groups
  for insert with check (auth.uid() is not null and not is_user_blocked(auth.uid()));

drop policy if exists "mess_groups_manager_update" on mess_groups;
create policy "mess_groups_manager_update" on mess_groups
  for update using (manager_id = auth.uid() or has_role('admin'));

drop policy if exists "delivery_partners_read" on delivery_partners;
create policy "delivery_partners_read" on delivery_partners
  for select using (user_id = auth.uid() or has_role('admin'));

drop policy if exists "delivery_partners_admin_write" on delivery_partners;
create policy "delivery_partners_admin_write" on delivery_partners
  for all using (has_role('admin'));

drop policy if exists "delivery_runs_staff_write" on delivery_runs;
create policy "delivery_runs_staff_write" on delivery_runs
  for all using (has_role('admin') or has_role('delivery_partner'));

drop policy if exists "books_auth_insert" on books;
create policy "books_auth_insert" on books
  for insert with check (auth.uid() is not null and not is_user_blocked(auth.uid()));

drop policy if exists "book_requests_buyer_insert" on book_requests;
create policy "book_requests_buyer_insert" on book_requests
  for insert with check (buyer_id = auth.uid() and not is_user_blocked(auth.uid()));

drop policy if exists "book_requests_party_update" on book_requests;
create policy "book_requests_party_update" on book_requests
  for update using (
    buyer_id = auth.uid()
    or has_role('admin')
    or exists (select 1 from book_listings bl where bl.id = listing_id and bl.seller_id = auth.uid())
  );

-- Tighten write policies so blocked/banned users cannot create listings, orders, or books
drop policy if exists "stay_requests_student_insert" on stay_requests;
create policy "stay_requests_student_insert" on stay_requests
  for insert with check (student_id = auth.uid() and not is_user_blocked(auth.uid()));

drop policy if exists "veg_orders_student_insert" on veg_orders;
create policy "veg_orders_student_insert" on veg_orders
  for insert with check (student_id = auth.uid() and not is_user_blocked(auth.uid()));

drop policy if exists "book_listings_seller_write" on book_listings;
create policy "book_listings_seller_read_write" on book_listings
  for all using (seller_id = auth.uid() or has_role('admin'))
  with check ((seller_id = auth.uid() and not is_user_blocked(auth.uid())) or has_role('admin'));

-- Explicitly deny client mutations on audit_logs and outbox (service-role only)
drop policy if exists "audit_logs_no_client_insert" on audit_logs;
create policy "audit_logs_no_client_insert" on audit_logs for insert with check (false);
drop policy if exists "outbox_no_client_insert" on outbox;
create policy "outbox_no_client_insert" on outbox for insert with check (false);

-- 4. PostGIS radius search RPC for location-based property queries (uses GiST index)
create or replace function find_stays_within_radius(
  center_lat double precision,
  center_lng double precision,
  radius_km double precision default 5.0,
  max_total_monthly integer default null,
  filter_property_type text default null,
  filter_gender text default null
)
returns table (
  listing_id uuid,
  property_id uuid,
  title text,
  title_bn text,
  property_type text,
  gender_allowed text,
  address text,
  lat double precision,
  lng double precision,
  distance_km double precision,
  rent_monthly integer,
  electricity_monthly integer,
  water_wifi_monthly integer,
  meal_estimate_monthly integer,
  maintenance_monthly integer,
  commute_monthly integer,
  total_monthly integer,
  deposit integer,
  broker_fee integer,
  status stay_listing_status,
  trust_level trust_level
)
language sql stable security definer as $$
  select
    l.id as listing_id,
    p.id as property_id,
    p.title,
    p.title_bn,
    p.property_type,
    p.gender_allowed,
    p.address,
    st_y(p.location::geometry) as lat,
    st_x(p.location::geometry) as lng,
    round((st_distance(
      p.location,
      st_setsrid(st_makepoint(center_lng, center_lat), 4326)::geography
    ) / 1000.0)::numeric, 2)::double precision as distance_km,
    l.rent_monthly,
    l.electricity_monthly,
    l.water_wifi_monthly,
    l.meal_estimate_monthly,
    l.maintenance_monthly,
    l.commute_monthly,
    (l.rent_monthly + l.electricity_monthly + l.water_wifi_monthly + l.meal_estimate_monthly + l.maintenance_monthly + l.commute_monthly) as total_monthly,
    l.deposit,
    l.broker_fee,
    l.status,
    l.trust_level
  from listings l
  join properties p on p.id = l.property_id
  where l.status in ('live', 'unconfirmed')
    and st_dwithin(
      p.location,
      st_setsrid(st_makepoint(center_lng, center_lat), 4326)::geography,
      radius_km * 1000.0
    )
    and (
      max_total_monthly is null
      or (l.rent_monthly + l.electricity_monthly + l.water_wifi_monthly + l.meal_estimate_monthly + l.maintenance_monthly + l.commute_monthly) <= max_total_monthly
    )
    and (filter_property_type is null or filter_property_type = '' or p.property_type = filter_property_type)
    and (
      filter_gender is null
      or filter_gender = ''
      or filter_gender = 'any'
      or p.gender_allowed = filter_gender
      or p.gender_allowed = 'any'
    )
  order by distance_km asc;
$$;

-- 5. Scoped shortlist lookup by share token (avoids exposing other students' shortlists)
create or replace function get_shortlist_by_token(share_token text)
returns table (
  id uuid,
  title text,
  listing_ids uuid[],
  created_at timestamptz
)
language sql stable security definer as $$
  select s.id, s.title, s.listing_ids, s.created_at
  from shortlists s
  where s.token = share_token
  limit 1;
$$;

-- Additional useful indexes
create index if not exists rent_receipts_student_idx on rent_receipts (student_id, created_at desc);
create index if not exists veg_orders_student_run_idx on veg_orders (student_id, run_date desc);
create index if not exists book_listings_status_course_idx on book_listings (status, course, semester);
create index if not exists reports_status_idx on reports (status, created_at desc);
