-- CampusNest: Phase 3 Additive Schema Alignment, Legacy ID Preservation,
-- DPDP Anonymization & Atomic Transactional RPCs.
-- STRICTLY NON-DESTRUCTIVE: does not drop tables, columns, or existing data.
-- Run after 0001_campusnest_schema.sql, 0002_rls_policies.sql, and 0003_security_postgis_hardening.sql.

-- ============================================================
-- 1. Missing Tables
-- ============================================================

create table if not exists search_demand_events (
  id uuid primary key default gen_random_uuid(),
  area_id uuid references areas(id) on delete set null,
  max_rent integer not null default 0 check (max_rent >= 0),
  property_type text not null default 'all',
  created_at timestamptz not null default now()
);

create table if not exists saved_stays (
  user_id uuid not null references profiles(id) on delete cascade,
  listing_id uuid not null references listings(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, listing_id)
);

alter table search_demand_events enable row level security;
alter table saved_stays enable row level security;

drop policy if exists "search_demand_staff_read" on search_demand_events;
create policy "search_demand_staff_read" on search_demand_events
  for select using (has_role('owner') or has_role('admin'));
drop policy if exists "search_demand_no_direct_client_insert" on search_demand_events;
create policy "search_demand_no_direct_client_insert" on search_demand_events
  for insert with check (false);

drop policy if exists "saved_stays_self_rw" on saved_stays;
create policy "saved_stays_self_rw" on saved_stays
  for all using (user_id = auth.uid() or has_role('admin'))
  with check (user_id = auth.uid() or has_role('admin'));

-- ============================================================
-- 2. Legacy ID Columns & Snapshot Fields (Additive Only)
-- ============================================================

alter table colleges add column if not exists legacy_id text unique;
alter table areas add column if not exists legacy_id text unique;
alter table profiles add column if not exists legacy_id text unique;
alter table profiles add column if not exists deleted_at timestamptz;
alter table profiles add column if not exists anonymized_at timestamptz;

alter table properties add column if not exists legacy_id text unique;
alter table rooms add column if not exists legacy_id text unique;
alter table beds add column if not exists legacy_id text unique;
alter table listings add column if not exists legacy_id text unique;
alter table safety_checks add column if not exists legacy_id text unique;
alter table stay_requests add column if not exists legacy_id text unique;
alter table shortlists add column if not exists legacy_id text unique;
alter table condition_reports add column if not exists legacy_id text unique;
alter table rent_receipts add column if not exists legacy_id text unique;
alter table complaints add column if not exists legacy_id text unique;

alter table mess_groups add column if not exists legacy_id text unique;
alter table meal_marks add column if not exists legacy_id text unique;
alter table market_expenses add column if not exists legacy_id text unique;
alter table month_closes add column if not exists legacy_id text unique;
alter table month_closes add column if not exists closed_by_name text;

alter table veg_items add column if not exists legacy_id text unique;
alter table veg_orders add column if not exists legacy_id text unique;

alter table books add column if not exists legacy_id text unique;
alter table book_listings add column if not exists legacy_id text unique;
alter table wanted_books add column if not exists legacy_id text unique;

alter table reviews add column if not exists legacy_id text unique;
alter table sponsors add column if not exists legacy_id text unique;
alter table reports add column if not exists legacy_id text unique;
alter table reports add column if not exists target_label text;
alter table strikes add column if not exists legacy_id text unique;
alter table strikes add column if not exists issued_by_name text;
alter table audit_logs add column if not exists legacy_id text unique;
alter table audit_logs add column if not exists actor_name text;
alter table outbox add column if not exists legacy_id text unique;

-- Helpful lookup indexes for migrated queries
create index if not exists stay_requests_student_status_idx on stay_requests (student_id, status);
create index if not exists stay_requests_listing_status_idx on stay_requests (listing_id, status);
create index if not exists market_expenses_mess_month_idx on market_expenses (mess_id, month_key);
create index if not exists daily_prices_date_idx on daily_prices (price_date desc);
create index if not exists audit_logs_created_idx on audit_logs (created_at desc);
create index if not exists search_demand_area_idx on search_demand_events (area_id, created_at desc);

-- ============================================================
-- 3. Tighten RLS on Mess Groups & Stays Visibility
-- ============================================================

-- Allow members to insert meal marks/expenses only for mess groups they belong to
drop policy if exists "meal_marks_member_rw" on meal_marks;
create policy "meal_marks_member_rw" on meal_marks
  for all using (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = meal_marks.mess_id and mm.user_id = auth.uid())
  )
  with check (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = meal_marks.mess_id and mm.user_id = auth.uid())
  );

drop policy if exists "market_expenses_member_rw" on market_expenses;
create policy "market_expenses_member_rw" on market_expenses
  for all using (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = market_expenses.mess_id and mm.user_id = auth.uid())
  )
  with check (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = market_expenses.mess_id and mm.user_id = auth.uid())
  );

-- Restrict shortlists creation to authenticated, non-blocked users (no guest writes)
drop policy if exists "shortlists_owner" on shortlists;
create policy "shortlists_owner_read_write" on shortlists
  for all using (student_id = auth.uid() or has_role('admin'))
  with check ((student_id = auth.uid() and not is_user_blocked(auth.uid())) or has_role('admin'));

-- ============================================================
-- 4. DPDP-Compliant Account Anonymization (Preserves Financial & Audit History)
-- ============================================================

create or replace function anonymize_user_account_dpdp(p_user_id uuid)
returns jsonb
language plpgsql security definer as $$
declare
  v_anon_email text;
  v_shortlists_deleted integer := 0;
  v_wanted_deleted integer := 0;
  v_saved_deleted integer := 0;
begin
  -- Verify target profile exists
  if not exists (select 1 from profiles where id = p_user_id) then
    raise exception 'Profile not found' using errcode = 'P0002';
  end if;

  v_anon_email := 'deleted-' || replace(p_user_id::text, '-', '') || '@anonymized.campusnest.invalid';

  -- Remove non-financial personal discovery data
  delete from shortlists where student_id = p_user_id;
  get diagnostics v_shortlists_deleted = row_count;

  delete from wanted_books where student_id = p_user_id;
  get diagnostics v_wanted_deleted = row_count;

  delete from saved_stays where user_id = p_user_id;
  get diagnostics v_saved_deleted = row_count;

  -- Revoke all active roles & alerts; anonymize PII while retaining row for FK integrity
  -- on rent_receipts, market_expenses, month_closes, audit_logs, and reports.
  update profiles
  set
    full_name = 'Deleted User',
    email = v_anon_email,
    phone = null,
    course = null,
    email_alerts = false,
    push_alerts = false,
    banned = true,
    blocked_until = null,
    deleted_at = now(),
    anonymized_at = now(),
    updated_at = now()
  where id = p_user_id;

  delete from user_roles where user_id = p_user_id;

  insert into audit_logs (actor_id, actor_name, action, entity_type, entity_id, metadata)
  values (
    null,
    'System (DPDP)',
    'USER_DATA_ANONYMIZED_DPDP',
    'profile',
    p_user_id::text,
    jsonb_build_object(
      'shortlists_deleted', v_shortlists_deleted,
      'wanted_deleted', v_wanted_deleted,
      'saved_deleted', v_saved_deleted,
      'financial_records_preserved', true
    )
  );

  return jsonb_build_object(
    'anonymized', true,
    'user_id', p_user_id,
    'shortlists_deleted', v_shortlists_deleted,
    'wanted_deleted', v_wanted_deleted,
    'saved_deleted', v_saved_deleted
  );
end;
$$;

-- ============================================================
-- 5. Atomic Transactional RPCs
-- ============================================================

-- 5a. Accept stay request & create 48-hour bed hold (enforces partial unique indexes)
create or replace function accept_stay_hold_atomic(
  p_request_id uuid,
  p_actor_id uuid,
  p_hold_hours integer default 48
)
returns stay_requests
language plpgsql security definer as $$
declare
  v_req stay_requests;
  v_owner_id uuid;
  v_is_admin boolean;
  v_bed_occupied boolean;
begin
  select * into v_req from stay_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;

  select p.owner_id into v_owner_id
  from listings l join properties p on p.id = l.property_id
  where l.id = v_req.listing_id;

  select exists (
    select 1 from user_roles where user_id = p_actor_id and role = 'admin'
  ) into v_is_admin;

  if v_owner_id is distinct from p_actor_id and not v_is_admin then
    raise exception 'Forbidden: only property owner or admin can accept holds.' using errcode = '42501';
  end if;

  select is_occupied into v_bed_occupied from beds where id = v_req.bed_id for update;
  if coalesce(v_bed_occupied, false) then
    raise exception 'Bed is already occupied.' using errcode = '23505';
  end if;

  -- Expire stale holds on this bed or student before checking uniqueness
  update stay_requests
  set status = 'expired', updated_at = now()
  where status = 'held'
    and hold_expires_at is not null
    and hold_expires_at <= now()
    and (bed_id = v_req.bed_id or student_id = v_req.student_id);

  -- Partial unique indexes one_hold_per_bed and one_hold_per_student guard races atomically
  update stay_requests
  set
    status = 'held',
    hold_expires_at = now() + make_interval(hours => p_hold_hours),
    updated_at = now()
  where id = p_request_id
  returning * into v_req;

  insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    p_actor_id,
    'BED_REQUEST_ACCEPT',
    'stay_request',
    v_req.id::text,
    jsonb_build_object('bed_id', v_req.bed_id, 'student_id', v_req.student_id, 'hold_hours', p_hold_hours)
  );

  return v_req;
end;
$$;

-- 5b. Move-in confirmation (atomically marks request moved_in and bed occupied)
create or replace function move_in_stay_atomic(
  p_request_id uuid,
  p_actor_id uuid
)
returns stay_requests
language plpgsql security definer as $$
declare
  v_req stay_requests;
  v_owner_id uuid;
  v_is_admin boolean;
begin
  select * into v_req from stay_requests where id = p_request_id for update;
  if not found then
    raise exception 'Request not found' using errcode = 'P0002';
  end if;

  select p.owner_id into v_owner_id
  from listings l join properties p on p.id = l.property_id
  where l.id = v_req.listing_id;

  select exists (
    select 1 from user_roles where user_id = p_actor_id and role = 'admin'
  ) into v_is_admin;

  if v_owner_id is distinct from p_actor_id and not v_is_admin then
    raise exception 'Forbidden: only property owner or admin can confirm move-in.' using errcode = '42501';
  end if;

  update beds set is_occupied = true where id = v_req.bed_id;

  update stay_requests
  set status = 'moved_in', updated_at = now()
  where id = p_request_id
  returning * into v_req;

  insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    p_actor_id,
    'BED_REQUEST_MOVE_IN',
    'stay_request',
    v_req.id::text,
    jsonb_build_object('bed_id', v_req.bed_id, 'student_id', v_req.student_id)
  );

  return v_req;
end;
$$;

-- 5c. Atomic mess monthly closing (computes rate, locks month, rotates manager)
create or replace function close_mess_month_atomic(
  p_mess_id uuid,
  p_month_key text,
  p_actor_id uuid
)
returns month_closes
language plpgsql security definer as $$
declare
  v_group mess_groups;
  v_is_admin boolean;
  v_total_spending integer;
  v_total_meals numeric(8,2);
  v_meal_rate numeric(10,2);
  v_member_count integer;
  v_fixed_per_member numeric(10,2);
  v_actor_name text;
  v_member_ids uuid[];
  v_curr_idx integer;
  v_next_manager uuid;
  v_close month_closes;
begin
  select * into v_group from mess_groups where id = p_mess_id for update;
  if not found then
    raise exception 'Mess group not found' using errcode = 'P0002';
  end if;

  select exists (
    select 1 from user_roles where user_id = p_actor_id and role = 'admin'
  ) into v_is_admin;

  if v_group.manager_id is distinct from p_actor_id and not v_is_admin then
    raise exception 'Only the mess manager or admin can close the month.' using errcode = '42501';
  end if;

  if exists (select 1 from month_closes where mess_id = p_mess_id and month_key = p_month_key) then
    raise exception 'Month is already closed.' using errcode = '23505';
  end if;

  select coalesce(sum(amount), 0) into v_total_spending
  from market_expenses
  where mess_id = p_mess_id and month_key = p_month_key;

  select coalesce(sum(breakfast + lunch + dinner), 0) into v_total_meals
  from meal_marks
  where mess_id = p_mess_id and to_char(meal_date, 'YYYY-MM') = p_month_key;

  v_meal_rate := case when v_total_meals > 0 then round(v_total_spending / v_total_meals, 2) else 0 end;

  select array_agg(user_id order by joined_at asc, id asc) into v_member_ids
  from mess_members where mess_id = p_mess_id;
  v_member_count := coalesce(array_length(v_member_ids, 1), 0);
  v_fixed_per_member := case when v_member_count > 0 then round(v_group.fixed_cost_monthly::numeric / v_member_count, 2) else 0 end;

  select full_name into v_actor_name from profiles where id = p_actor_id;

  insert into month_closes (
    mess_id, month_key, total_spending, total_meals, meal_rate,
    fixed_cost_per_member, closed_by, closed_by_name, locked
  ) values (
    p_mess_id, p_month_key, v_total_spending, v_total_meals, v_meal_rate,
    v_fixed_per_member, p_actor_id, v_actor_name, true
  ) returning * into v_close;

  -- Rotate mess manager to the next member
  if v_member_count > 0 then
    v_curr_idx := coalesce(array_position(v_member_ids, v_group.manager_id), 1);
    v_next_manager := v_member_ids[(v_curr_idx % v_member_count) + 1];
    update mess_groups set manager_id = v_next_manager where id = p_mess_id;
  end if;

  insert into audit_logs (actor_id, actor_name, action, entity_type, entity_id, metadata)
  values (
    p_actor_id, v_actor_name, 'MESS_MONTH_CLOSED', 'month_close', v_close.id::text,
    jsonb_build_object('month_key', p_month_key, 'meal_rate', v_meal_rate, 'rotated_manager_to', v_next_manager)
  );

  return v_close;
end;
$$;

-- 5d. Atomic vegetable delivery confirmation (code check + idempotent mess expense)
create or replace function confirm_veg_delivery_atomic(
  p_order_id uuid,
  p_code text,
  p_mark_paid boolean,
  p_partner_id uuid
)
returns jsonb
language plpgsql security definer as $$
declare
  v_order veg_orders;
  v_is_staff boolean;
  v_expense_id uuid := null;
  v_item_summary text;
begin
  select exists (
    select 1 from user_roles where user_id = p_partner_id and role in ('delivery_partner', 'admin')
  ) into v_is_staff;

  if not v_is_staff then
    raise exception 'Only delivery partners or admins can confirm delivery.' using errcode = '42501';
  end if;

  select * into v_order from veg_orders where id = p_order_id for update;
  if not found then
    raise exception 'Order not found' using errcode = 'P0002';
  end if;

  if upper(trim(v_order.delivery_code)) is distinct from upper(trim(p_code)) then
    raise exception 'Wrong delivery code. Order was NOT marked delivered.' using errcode = '22023';
  end if;

  update veg_orders
  set
    status = 'delivered',
    paid = p_mark_paid,
    delivered_at = coalesce(delivered_at, now())
  where id = p_order_id
  returning * into v_order;

  if v_order.mess_id is not null then
    select id into v_expense_id from market_expenses where veg_order_id = v_order.id limit 1;
    if v_expense_id is null then
      select coalesce(string_agg(vi.name, ', '), 'Vegetables') into v_item_summary
      from (
        select vi.name from order_items oi join veg_items vi on vi.id = oi.veg_item_id
        where oi.order_id = v_order.id limit 3
      ) vi;

      insert into market_expenses (
        mess_id, month_key, paid_by_user_id, amount, description,
        source, veg_order_id, expense_date
      ) values (
        v_order.mess_id,
        to_char(v_order.run_date, 'YYYY-MM'),
        v_order.student_id,
        v_order.total,
        'CampusNest Veg Order (' || v_item_summary || ')',
        'veg_order',
        v_order.id,
        v_order.run_date
      ) returning id into v_expense_id;
    end if;
  end if;

  insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    p_partner_id, 'VEG_ORDER_DELIVERED', 'veg_order', v_order.id::text,
    jsonb_build_object('paid', v_order.paid, 'linked_expense_id', v_expense_id)
  );

  return jsonb_build_object(
    'order', to_jsonb(v_order),
    'linked_expense_id', v_expense_id
  );
end;
$$;

-- 5e. Atomic book reservation (prevents duplicate concurrent reservations via one_buyer_per_book)
create or replace function reserve_book_atomic(
  p_listing_id uuid,
  p_buyer_id uuid,
  p_hold_hours integer default 48
)
returns book_listings
language plpgsql security definer as $$
declare
  v_listing book_listings;
begin
  if is_user_blocked(p_buyer_id) then
    raise exception 'Your account is currently blocked.' using errcode = '42501';
  end if;

  select * into v_listing from book_listings where id = p_listing_id for update;
  if not found then
    raise exception 'Book not found' using errcode = 'P0002';
  end if;

  if v_listing.seller_id = p_buyer_id then
    raise exception 'You cannot reserve your own book.' using errcode = '22023';
  end if;

  if v_listing.status = 'sold' then
    raise exception 'This book has already been sold.' using errcode = '23505';
  end if;

  if v_listing.status = 'reserved' then
    raise exception 'This book is already reserved by another student.' using errcode = '23505';
  end if;

  insert into book_requests (listing_id, buyer_id, status, reservation_expires_at)
  values (p_listing_id, p_buyer_id, 'accepted', now() + make_interval(hours => p_hold_hours));

  update book_listings
  set status = 'reserved'
  where id = p_listing_id
  returning * into v_listing;

  insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (p_buyer_id, 'BOOK_RESERVED', 'book_listing', v_listing.id::text, jsonb_build_object('hold_hours', p_hold_hours));

  return v_listing;
end;
$$;

-- 5f. Atomic report resolution & strike escalation (warn -> 7d block -> ban)
create or replace function resolve_report_with_strike_atomic(
  p_report_id uuid,
  p_status text,
  p_resolution_note text,
  p_issue_strike boolean,
  p_immediate_ban boolean,
  p_admin_id uuid
)
returns reports
language plpgsql security definer as $$
declare
  v_report reports;
  v_target_user_id uuid := null;
  v_strike_num integer;
  v_action text;
  v_blocked_until timestamptz := null;
  v_banned boolean := false;
  v_admin_name text;
begin
  if not exists (select 1 from user_roles where user_id = p_admin_id and role = 'admin') then
    raise exception 'Admin role required.' using errcode = '42501';
  end if;

  select * into v_report from reports where id = p_report_id for update;
  if not found then
    raise exception 'Report not found' using errcode = 'P0002';
  end if;

  select full_name into v_admin_name from profiles where id = p_admin_id;

  if p_issue_strike then
    if v_report.target_type = 'user' then
      v_target_user_id := v_report.target_id;
    elsif v_report.target_type = 'listing' then
      select p.owner_id into v_target_user_id
      from listings l join properties p on p.id = l.property_id
      where l.id = v_report.target_id;
    elsif v_report.target_type = 'book_listing' then
      select seller_id into v_target_user_id
      from book_listings where id = v_report.target_id;
    end if;

    if v_target_user_id is not null then
      select strike_count + 1 into v_strike_num from profiles where id = v_target_user_id for update;

      if p_immediate_ban or v_strike_num >= 3 then
        v_action := 'ban';
        v_banned := true;
      elsif v_strike_num = 2 then
        v_action := 'block_7d';
        v_blocked_until := now() + interval '7 days';
      else
        v_action := 'warning';
      end if;

      update profiles
      set
        strike_count = v_strike_num,
        blocked_until = coalesce(v_blocked_until, blocked_until),
        banned = v_banned or banned,
        updated_at = now()
      where id = v_target_user_id;

      insert into strikes (user_id, report_id, strike_number, action, reason, issued_by, issued_by_name)
      values (v_target_user_id, v_report.id, v_strike_num, v_action, p_resolution_note, p_admin_id, v_admin_name);
    end if;
  end if;

  update reports
  set
    status = p_status,
    resolution_note = p_resolution_note,
    strike_issued = p_issue_strike and v_target_user_id is not null,
    updated_at = now()
  where id = p_report_id
  returning * into v_report;

  insert into audit_logs (actor_id, actor_name, action, entity_type, entity_id, metadata)
  values (
    p_admin_id, v_admin_name, 'REPORT_RESOLVED', 'report', v_report.id::text,
    jsonb_build_object('status', v_report.status, 'strike_issued', v_report.strike_issued)
  );

  return v_report;
end;
$$;

-- 5g. Atomic safety verification & trust-level update
create or replace function complete_safety_check_atomic(
  p_listing_id uuid,
  p_verifier_id uuid,
  p_trust_level trust_level,
  p_exit_clear boolean,
  p_electrical_safe boolean,
  p_lighting_adequate boolean,
  p_water_clean boolean,
  p_lockable_doors boolean,
  p_phone_verified boolean,
  p_owner_id_checked boolean,
  p_site_visited boolean,
  p_notes text
)
returns safety_checks
language plpgsql security definer as $$
declare
  v_check safety_checks;
  v_expires timestamptz := now() + interval '90 days';
begin
  if not exists (
    select 1 from user_roles where user_id = p_verifier_id and role in ('verifier', 'admin')
  ) then
    raise exception 'Field verifier or admin role required.' using errcode = '42501';
  end if;

  if not exists (select 1 from listings where id = p_listing_id) then
    raise exception 'Listing not found' using errcode = 'P0002';
  end if;

  insert into verification_checks (
    listing_id, verifier_id, level, phone_verified, owner_id_checked, site_visited, notes, expires_at
  ) values (
    p_listing_id, p_verifier_id, p_trust_level, p_phone_verified, p_owner_id_checked, p_site_visited, p_notes, v_expires
  );

  insert into safety_checks (
    listing_id, verifier_id, exit_clear, electrical_safe_visual, lighting_adequate,
    water_clean_visual, lockable_doors, notes, disclaimer
  ) values (
    p_listing_id, p_verifier_id, p_exit_clear, p_electrical_safe, p_lighting_adequate,
    p_water_clean, p_lockable_doors, p_notes, 'Visual check only, not a structural safety certificate.'
  ) returning * into v_check;

  update listings
  set trust_level = p_trust_level, trust_expires_at = v_expires, updated_at = now()
  where id = p_listing_id;

  insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    p_verifier_id, 'SAFETY_CHECK_COMPLETED', 'listing', p_listing_id::text,
    jsonb_build_object('trust_level', p_trust_level, 'visual_only', true)
  );

  return v_check;
end;
$$;

-- 5h. Atomic vacancy staleness sweep (14d unconfirmed -> 30d hidden)
create or replace function run_vacancy_staleness_job(p_actor_id uuid)
returns jsonb
language plpgsql security definer as $$
declare
  v_unconfirmed integer := 0;
  v_hidden integer := 0;
begin
  if not exists (select 1 from user_roles where user_id = p_actor_id and role = 'admin') then
    raise exception 'Admin role required.' using errcode = '42501';
  end if;

  update listings
  set status = 'hidden', updated_at = now()
  where status in ('live', 'unconfirmed')
    and (last_vacancy_confirmed_at is null or last_vacancy_confirmed_at < now() - interval '30 days');
  get diagnostics v_hidden = row_count;

  update listings
  set status = 'unconfirmed', updated_at = now()
  where status = 'live'
    and last_vacancy_confirmed_at >= now() - interval '30 days'
    and last_vacancy_confirmed_at < now() - interval '14 days';
  get diagnostics v_unconfirmed = row_count;

  insert into audit_logs (actor_id, action, entity_type, entity_id, metadata)
  values (
    p_actor_id, 'STALENESS_JOB_EXECUTED', 'system', 'vacancy_check',
    jsonb_build_object('marked_unconfirmed', v_unconfirmed, 'marked_hidden', v_hidden)
  );

  return jsonb_build_object(
    'markedUnconfirmed', v_unconfirmed,
    'markedHidden', v_hidden
  );
end;
$$;
