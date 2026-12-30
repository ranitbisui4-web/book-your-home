-- CampusNest: Row-Level Security (RLS) Policies
-- Ensures every table enforces role-based access (FR-03, NFR Security, TC-11)

create or replace function has_role(check_role app_role)
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from user_roles
    where user_id = auth.uid() and role = check_role
  );
$$;

-- Enable RLS on all tables
alter table colleges enable row level security;
alter table areas enable row level security;
alter table profiles enable row level security;
alter table user_roles enable row level security;
alter table properties enable row level security;
alter table rooms enable row level security;
alter table beds enable row level security;
alter table listings enable row level security;
alter table verification_checks enable row level security;
alter table safety_checks enable row level security;
alter table vacancy_confirmations enable row level security;
alter table stay_requests enable row level security;
alter table shortlists enable row level security;
alter table condition_reports enable row level security;
alter table rent_receipts enable row level security;
alter table complaints enable row level security;
alter table mess_groups enable row level security;
alter table mess_members enable row level security;
alter table meal_marks enable row level security;
alter table market_expenses enable row level security;
alter table month_closes enable row level security;
alter table veg_items enable row level security;
alter table daily_prices enable row level security;
alter table delivery_partners enable row level security;
alter table delivery_runs enable row level security;
alter table veg_orders enable row level security;
alter table order_items enable row level security;
alter table books enable row level security;
alter table book_listings enable row level security;
alter table book_requests enable row level security;
alter table wanted_books enable row level security;
alter table reviews enable row level security;
alter table sponsors enable row level security;
alter table reports enable row level security;
alter table strikes enable row level security;
alter table audit_logs enable row level security;
alter table outbox enable row level security;

-- Public catalogs
create policy "colleges_public_read" on colleges for select using (true);
create policy "areas_public_read" on areas for select using (true);
create policy "veg_items_public_read" on veg_items for select using (true);
create policy "daily_prices_public_read" on daily_prices for select using (true);
create policy "daily_prices_admin_write" on daily_prices for all using (has_role('admin'));
create policy "sponsors_public_read" on sponsors for select using (active = true or has_role('admin'));
create policy "sponsors_admin_write" on sponsors for all using (has_role('admin'));

-- Profiles & Roles
create policy "profiles_self_or_admin" on profiles
  for select using (id = auth.uid() or has_role('admin'));
create policy "profiles_self_update" on profiles
  for update using (id = auth.uid()) with check (id = auth.uid());
create policy "user_roles_read" on user_roles
  for select using (user_id = auth.uid() or has_role('admin'));
create policy "user_roles_admin_write" on user_roles
  for all using (has_role('admin'));

-- Properties & Listings
create policy "properties_read" on properties for select using (true);
create policy "properties_owner_write" on properties
  for all using (owner_id = auth.uid() or has_role('admin'));

create policy "listings_public_read" on listings
  for select using (
    status in ('live', 'unconfirmed')
    or has_role('admin')
    or has_role('verifier')
    or exists (select 1 from properties p where p.id = property_id and p.owner_id = auth.uid())
  );
create policy "listings_owner_insert" on listings
  for insert with check (
    exists (select 1 from properties p where p.id = property_id and p.owner_id = auth.uid())
    or has_role('admin')
  );
create policy "listings_admin_or_owner_update" on listings
  for update using (
    has_role('admin')
    or exists (select 1 from properties p where p.id = property_id and p.owner_id = auth.uid())
  );

create policy "rooms_public_read" on rooms for select using (true);
create policy "beds_public_read" on beds for select using (true);
create policy "verification_read" on verification_checks for select using (true);
create policy "verification_write" on verification_checks
  for insert with check (has_role('admin') or has_role('verifier'));
create policy "safety_read" on safety_checks for select using (true);
create policy "safety_write" on safety_checks
  for insert with check (has_role('admin') or has_role('verifier'));

create policy "vacancy_owner_insert" on vacancy_confirmations
  for insert with check (owner_id = auth.uid() or has_role('admin'));

-- Stay requests
create policy "stay_requests_read" on stay_requests
  for select using (
    student_id = auth.uid()
    or has_role('admin')
    or exists (
      select 1 from listings l
      join properties p on p.id = l.property_id
      where l.id = listing_id and p.owner_id = auth.uid()
    )
  );
create policy "stay_requests_student_insert" on stay_requests
  for insert with check (student_id = auth.uid());

-- Shortlists (share token read via server)
create policy "shortlists_owner" on shortlists
  for all using (student_id = auth.uid() or has_role('admin'));

-- My Stay (strict privacy for TC-11!)
create policy "condition_reports_private" on condition_reports
  for select using (
    student_id = auth.uid()
    or has_role('admin')
    or exists (select 1 from properties p where p.id = property_id and p.owner_id = auth.uid())
  );
create policy "condition_reports_insert" on condition_reports
  for insert with check (student_id = auth.uid());

create policy "rent_receipts_private" on rent_receipts
  for select using (student_id = auth.uid() or owner_id = auth.uid() or has_role('admin'));
create policy "rent_receipts_student_insert" on rent_receipts
  for insert with check (student_id = auth.uid());
create policy "rent_receipts_owner_confirm" on rent_receipts
  for update using (owner_id = auth.uid() or has_role('admin'));

create policy "complaints_private" on complaints
  for select using (
    student_id = auth.uid()
    or has_role('admin')
    or exists (select 1 from properties p where p.id = property_id and p.owner_id = auth.uid())
  );
create policy "complaints_student_insert" on complaints
  for insert with check (student_id = auth.uid());

-- Mess accounts (members only)
create policy "mess_groups_member_read" on mess_groups
  for select using (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = id and mm.user_id = auth.uid())
  );
create policy "mess_members_read" on mess_members
  for select using (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = mess_id and mm.user_id = auth.uid())
  );
create policy "meal_marks_member_rw" on meal_marks
  for all using (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = mess_id and mm.user_id = auth.uid())
  );
create policy "market_expenses_member_rw" on market_expenses
  for all using (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = mess_id and mm.user_id = auth.uid())
  );
create policy "month_closes_member_read" on month_closes
  for select using (
    has_role('admin')
    or exists (select 1 from mess_members mm where mm.mess_id = mess_id and mm.user_id = auth.uid())
  );

-- Vegetable orders
create policy "veg_orders_read" on veg_orders
  for select using (student_id = auth.uid() or has_role('delivery_partner') or has_role('admin'));
create policy "veg_orders_student_insert" on veg_orders
  for insert with check (student_id = auth.uid());
create policy "veg_orders_update" on veg_orders
  for update using (student_id = auth.uid() or has_role('delivery_partner') or has_role('admin'));
create policy "order_items_read" on order_items
  for select using (
    has_role('delivery_partner') or has_role('admin')
    or exists (select 1 from veg_orders vo where vo.id = order_id and vo.student_id = auth.uid())
  );
create policy "delivery_runs_read" on delivery_runs
  for select using (has_role('delivery_partner') or has_role('admin'));

-- Book exchange
create policy "books_public_read" on books for select using (true);
create policy "book_listings_public_read" on book_listings for select using (status <> 'removed' or has_role('admin'));
create policy "book_listings_seller_write" on book_listings
  for all using (seller_id = auth.uid() or has_role('admin'));
create policy "book_requests_party_read" on book_requests
  for select using (
    buyer_id = auth.uid()
    or has_role('admin')
    or exists (select 1 from book_listings bl where bl.id = listing_id and bl.seller_id = auth.uid())
  );
create policy "wanted_books_public_read" on wanted_books for select using (true);
create policy "wanted_books_owner_write" on wanted_books for all using (student_id = auth.uid() or has_role('admin'));

-- Reviews, Reports, Strikes, Audit, Outbox
create policy "reviews_public_read" on reviews for select using (true);
create policy "reviews_insert_verified" on reviews for insert with check (reviewer_id = auth.uid() and verified_tx = true);
create policy "reports_admin_or_reporter" on reports
  for select using (reporter_id = auth.uid() or has_role('admin'));
create policy "reports_insert" on reports for insert with check (reporter_id = auth.uid());
create policy "reports_admin_update" on reports for update using (has_role('admin'));
create policy "strikes_admin_or_self" on strikes for select using (user_id = auth.uid() or has_role('admin'));
create policy "audit_logs_admin_only" on audit_logs for select using (has_role('admin'));
create policy "outbox_admin_only" on outbox for select using (has_role('admin'));
