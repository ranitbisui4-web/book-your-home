-- CampusNest RLS Access Rules Verification (TC-04, TC-10, TC-11)
-- Run against a local Supabase instance after applying migrations 0001 & 0002.

-- 1. Verify unique partial indexes exist
select indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and indexname in ('one_hold_per_bed', 'one_hold_per_student', 'one_buyer_per_book', 'one_meal_mark_per_day');

-- 2. Verify RLS is enabled on every public table
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
order by tablename;

-- 3. Example TC-11 negative test (run inside a transaction with simulated student JWT):
-- set local role authenticated;
-- set local request.jwt.claims = '{"sub":"00000000-0000-0000-0000-000000000002"}';
-- select * from rent_receipts where student_id = '00000000-0000-0000-0000-000000000001'; -- MUST return 0 rows
