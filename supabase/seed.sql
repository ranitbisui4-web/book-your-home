-- CampusNest: Supabase Seed Data (Jadavpur University College Area)
insert into colleges (id, name, name_bn, city, location) values
  ('11111111-1111-1111-1111-111111111111', 'Jadavpur University', 'যাদবপুর বিশ্ববিদ্যালয়', 'Kolkata', st_geogfromtext('POINT(88.3712 22.4989)'))
on conflict (id) do nothing;

insert into areas (id, college_id, name, name_bn, avg_commute_cost_monthly, center) values
  ('22222222-2222-2222-2222-222222222201', '11111111-1111-1111-1111-111111111111', '8B Bus Stand', '৮বি বাস স্ট্যান্ড', 0, st_geogfromtext('POINT(88.3715 22.4963)')),
  ('22222222-2222-2222-2222-222222222202', '11111111-1111-1111-1111-111111111111', 'Sulekha More', 'সুলেখা মোড়', 300, st_geogfromtext('POINT(88.3728 22.4910)')),
  ('22222222-2222-2222-2222-222222222203', '11111111-1111-1111-1111-111111111111', 'Selimpur', 'সেলিমপুর', 450, st_geogfromtext('POINT(88.3629 22.5021)')),
  ('22222222-2222-2222-2222-222222222204', '11111111-1111-1111-1111-111111111111', 'Santoshpur', 'সন্তোষপুর', 500, st_geogfromtext('POINT(88.3845 22.4922)'))
on conflict (id) do nothing;

insert into veg_items (id, name, name_bn, unit, category) values
  ('33333333-3333-3333-3333-333333333301', 'Potato (Jyoti)', 'আলু (জ্যোতি)', 'kg', 'staple'),
  ('33333333-3333-3333-3333-333333333302', 'Onion', 'পেঁয়াজ', 'kg', 'staple'),
  ('33333333-3333-3333-3333-333333333303', 'Tomato', 'টমেটো', 'kg', 'vegetable'),
  ('33333333-3333-3333-3333-333333333304', 'Spinach (Palong)', 'পালং শাক', 'bundle', 'greens'),
  ('33333333-3333-3333-3333-333333333305', 'Brinjal', 'বেগুন', 'kg', 'vegetable'),
  ('33333333-3333-3333-3333-333333333306', 'Cauliflower', 'ফুলকপি', 'pc', 'vegetable'),
  ('33333333-3333-3333-3333-333333333307', 'Pointed Gourd (Potol)', 'পটল', '500g', 'vegetable'),
  ('33333333-3333-3333-3333-333333333308', 'Green Chilli & Coriander', 'কাঁচা লঙ্কা ও ধনেপাতা', 'pack', 'herbs')
on conflict (id) do nothing;

insert into sponsors (title, description, category, cta_url, label) values
  ('Basak Stationery & Print', '10% student discount on semester project binding near 8B Bus Stand.', 'stationery', '#stationery', 'Sponsored'),
  ('Pally Cycles Repair', 'Monthly cycle checkup & puncture service for ₹99 near Sulekha.', 'cycle', '#cycles', 'Sponsored')
on conflict do nothing;
