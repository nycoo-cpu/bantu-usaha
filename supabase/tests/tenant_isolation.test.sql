begin;

create extension if not exists pgtap with schema extensions;
set local search_path = public, extensions, auth, storage;
select plan(32);

insert into auth.users (id, aud, role, email, created_at, updated_at)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'authenticated', 'authenticated', 'tenant-a@example.test', now(), now()),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'authenticated', 'authenticated', 'tenant-b@example.test', now(), now()),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'authenticated', 'authenticated', 'admin@example.test', now(), now()),
  ('dddddddd-dddd-4ddd-8ddd-dddddddddddd', 'authenticated', 'authenticated', 'tenant-c@example.test', now(), now()),
  ('eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee', 'authenticated', 'authenticated', 'tenant-d@example.test', now(), now());

insert into public.businesses (
  id, owner_id, name, owner_name, owner_email, slug, whatsapp, state
) values
  ('11111111-1111-4111-8111-111111111111', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
    'Usaha A', 'Pemilik A', 'tenant-a@example.test', 'usaha-a-test', '6281234567890', 'active'),
  ('22222222-2222-4222-8222-222222222222', 'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
    'Usaha B', 'Pemilik B', 'tenant-b@example.test', 'usaha-b-test', '6281234567891', 'active');

insert into public.profiles (id, role, business_id, display_name)
values
  ('aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', 'owner', '11111111-1111-4111-8111-111111111111', 'Pemilik A'),
  ('bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb', 'owner', '22222222-2222-4222-8222-222222222222', 'Pemilik B'),
  ('cccccccc-cccc-4ccc-8ccc-cccccccccccc', 'super_admin', null, 'Super Admin');

insert into public.subscriptions (business_id, status, trial_started_at, trial_ends_at)
values
  ('11111111-1111-4111-8111-111111111111', 'trialing', now(), now() + interval '7 days'),
  ('22222222-2222-4222-8222-222222222222', 'trialing', now(), now() + interval '7 days');

insert into public.categories (id, business_id, name)
values
  ('33333333-3333-4333-8333-333333333333', '11111111-1111-4111-8111-111111111111', 'Makanan A'),
  ('44444444-4444-4444-8444-444444444444', '22222222-2222-4222-8222-222222222222', 'Makanan B');

insert into public.products (id, business_id, category_id, name, price)
values
  ('55555555-5555-4555-8555-555555555555', '11111111-1111-4111-8111-111111111111',
    '33333333-3333-4333-8333-333333333333', 'Menu A', 10000),
  ('66666666-6666-4666-8666-666666666666', '22222222-2222-4222-8222-222222222222',
    '44444444-4444-4444-8444-444444444444', 'Menu B', 12000);

insert into public.orders (
  id, business_id, customer_name, customer_phone, order_type, total
) values
  ('77777777-7777-4777-8777-777777777777', '11111111-1111-4111-8111-111111111111',
    'Pelanggan A', '6281234567890', 'pickup', 10000),
  ('88888888-8888-4888-8888-888888888888', '22222222-2222-4222-8222-222222222222',
    'Pelanggan B', '6281234567891', 'pickup', 12000);

insert into public.order_items (
  order_id, business_id, product_id, product_name, unit_price, quantity
) values
  ('77777777-7777-4777-8777-777777777777', '11111111-1111-4111-8111-111111111111',
    '55555555-5555-4555-8555-555555555555', 'Menu A', 10000, 1),
  ('88888888-8888-4888-8888-888888888888', '22222222-2222-4222-8222-222222222222',
    '66666666-6666-4666-8666-666666666666', 'Menu B', 12000, 1);

select throws_ok(
  $$insert into public.order_items (
      order_id, business_id, product_id, product_name, unit_price, quantity
    ) values (
      '77777777-7777-4777-8777-777777777777',
      '22222222-2222-4222-8222-222222222222',
      '66666666-6666-4666-8666-666666666666',
      'Menu B', 12000, 1
    )$$,
  '23503',
  null,
  'Item pesanan tidak dapat menghubungkan order dan produk dari tenant berbeda'
);

set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);

select is((select count(*)::integer from public.businesses), 1, 'Owner hanya dapat membaca usaha sendiri');
select is((select count(*)::integer from public.products), 1, 'Owner hanya dapat membaca produk usaha sendiri');
select is((select count(*)::integer from public.orders), 1, 'Owner hanya dapat membaca pesanan usahanya sendiri');
select is((select count(*)::integer from public.order_items), 1, 'Owner hanya dapat membaca item pesanan usahanya sendiri');
update public.profiles set display_name = 'Pemilik A Diperbarui'
where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa';
select is(
  (select display_name from public.profiles where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'),
  'Pemilik A Diperbarui',
  'Owner dapat mengubah nama tampil tanpa mengubah hak akses'
);
select throws_ok(
  $$insert into public.products (business_id, name, price)
    values ('22222222-2222-4222-8222-222222222222', 'Produk lintas tenant', 5000)$$,
  '42501',
  null,
  'Owner tidak dapat menulis produk tenant lain'
);
select throws_ok(
  $$update public.profiles set role = 'super_admin'
    where id = 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa'$$,
  '42501',
  null,
  'Owner tidak dapat mengubah role sendiri'
);
select throws_ok(
  $$update public.businesses set state = 'suspended'
    where id = '11111111-1111-4111-8111-111111111111'$$,
  '42501',
  null,
  'Owner tidak dapat menonaktifkan atau mengaktifkan usahanya sendiri'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.create_public_order(uuid,text,text,public.order_kind,text,jsonb,text)',
    'EXECUTE'
  ),
  'Customer dan owner tidak dapat memanggil fungsi pembuatan order tepercaya'
);
select ok(
  not has_table_privilege('anon', 'public.orders', 'SELECT'),
  'Customer tidak dapat membaca tabel pesanan secara langsung'
);
reset role;
select set_config('request.jwt.claim.sub', '', true);
update public.subscriptions
set status = 'pending', trial_started_at = null, trial_ends_at = null
where business_id = '11111111-1111-4111-8111-111111111111';
update public.businesses set state = 'pending', activated_at = null
where id = '11111111-1111-4111-8111-111111111111';
set local role authenticated;
select set_config('request.jwt.claim.sub', 'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa', true);
select public.start_owner_trial(
  'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
  '11111111-1111-4111-8111-111111111111'
);
select is(
  (select state::text from public.businesses where id = '11111111-1111-4111-8111-111111111111'),
  'active',
  'RPC aktivasi owner mengubah undangan menjadi usaha aktif'
);
select is(
  (select status::text from public.subscriptions where business_id = '11111111-1111-4111-8111-111111111111'),
  'trialing',
  'RPC aktivasi memulai trial tujuh hari'
);
select is(
  public.get_public_menu('usaha-a-test')->'products'->0->>'name',
  'Menu A',
  'Menu publik hanya menampilkan data menu aktif yang diizinkan'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.admin_create_business(uuid,uuid,text,text,text,text,text)',
    'EXECUTE'
  ),
  'Pembuatan usaha transaksional hanya tersedia untuk server'
);
update public.products set is_available = false
where id = '55555555-5555-4555-8555-555555555555';
select is(
  public.get_public_menu('usaha-a-test')->'products'->0->>'is_available',
  'false',
  'Menu publik menampilkan status produk habis'
);
set local role service_role;
select throws_ok(
  $$select public.create_public_order(
      '11111111-1111-4111-8111-111111111111',
      'Pelanggan A',
      '6281234567890',
      'pickup',
      '',
      '[{"product_id":"55555555-5555-4555-8555-555555555555","quantity":1}]',
      '0123456789abcdef'
    )$$,
  'P0001',
  null,
  'Server menolak pesanan untuk produk yang sudah habis'
);
select public.admin_create_business(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  'dddddddd-dddd-4ddd-8ddd-dddddddddddd',
  'Pemilik C', 'Usaha C', 'tenant-c@example.test', 'usaha-c-test', '6281234567892'
);
reset role;
select is(
  (
    select count(*)::integer
    from public.businesses b
    join public.profiles p on p.business_id = b.id and p.id = b.owner_id
    join public.subscriptions s on s.business_id = b.id and s.status = 'pending'
    where b.owner_id = 'dddddddd-dddd-4ddd-8ddd-dddddddddddd'
  ),
  1,
  'Pembuatan owner membuat usaha, profil, dan langganan dalam satu transaksi'
);
set local role service_role;
select throws_ok(
  $$select public.admin_create_business(
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee',
      'Pemilik D', 'Usaha Duplikat', 'tenant-d@example.test', 'usaha-c-test', '6281234567893'
    )$$,
  '23505',
  null,
  'Kegagalan pembuatan usaha membatalkan transaksi'
);
reset role;
select is(
  (select count(*)::integer from public.businesses where owner_id = 'eeeeeeee-eeee-4eee-8eee-eeeeeeeeeeee'),
  0,
  'Transaksi gagal tidak meninggalkan usaha parsial'
);
select ok(
  not has_function_privilege(
    'authenticated',
    'public.record_manual_payment(uuid,uuid,text,uuid)',
    'EXECUTE'
  ),
  'Pencatatan dan aktivasi pembayaran manual hanya tersedia untuk server'
);
set local role service_role;
select public.record_manual_payment(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '11111111-1111-4111-8111-111111111111',
  'Pembayaran diterima dan dikonfirmasi melalui WhatsApp.',
  '99999999-9999-4999-8999-999999999999'
);
select public.record_manual_payment(
  'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
  '11111111-1111-4111-8111-111111111111',
  'Pembayaran diterima dan dikonfirmasi melalui WhatsApp.',
  '99999999-9999-4999-8999-999999999999'
);
select throws_ok(
  $$select public.record_manual_payment(
      'cccccccc-cccc-4ccc-8ccc-cccccccccccc',
      '22222222-2222-4222-8222-222222222222',
      'Pembayaran diterima dan dikonfirmasi melalui WhatsApp.',
      '99999999-9999-4999-8999-999999999999'
    )$$,
  'P0001',
  null,
  'Kunci idempotensi tidak dapat dipakai untuk usaha lain'
);
reset role;
select is(
  (
    select count(*)::integer from public.payments
    where business_id = '11111111-1111-4111-8111-111111111111'
      and payment_method = 'whatsapp_manual'
      and proof_path is null
      and payment_status = 'approved'
  ),
  1,
  'Pembayaran WhatsApp dicatat sebagai disetujui tanpa file bukti'
);
select is(
  (
    select count(*)::integer from public.payments
    where business_id = '22222222-2222-4222-8222-222222222222'
      and idempotency_key = '99999999-9999-4999-8999-999999999999'
  ),
  0,
  'Kegagalan pencatatan manual tidak meninggalkan pembayaran parsial untuk tenant lain'
);
select ok(
  (
    select status = 'active' and current_period_end > now() + interval '29 days'
    from public.subscriptions where business_id = '11111111-1111-4111-8111-111111111111'
  ),
  'Pembayaran manual yang disetujui mengaktifkan masa langganan 30 hari'
);
select is(
  (
    select count(*)::integer from public.payment_verification_history
    where business_id = '11111111-1111-4111-8111-111111111111'
      and actor_id = 'cccccccc-cccc-4ccc-8ccc-cccccccccccc'
      and decision = 'approved'
      and note = 'Pembayaran diterima dan dikonfirmasi melalui WhatsApp.'
  ),
  1,
  'Riwayat verifikasi pembayaran menyimpan Super Admin dan catatannya'
);

select ok(
  not has_function_privilege(
    'authenticated',
    'public.create_payment_request(uuid,uuid,text,uuid)',
    'EXECUTE'
  ),
  'Pembuatan permintaan pembayaran hanya tersedia untuk server'
);
update public.app_settings
set payment_bank_name = 'Bank Uji',
    payment_account_name = 'Bantu Usaha',
    payment_account_number = '1234567890'
where id = 1;
set local role service_role;
select public.create_payment_request(
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  '22222222-2222-4222-8222-222222222222',
  '22222222-2222-4222-8222-222222222222/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf',
  '99999999-9999-4999-8999-999999999998'
);
select is(
  (
    select payment_status::text || ':' || payment_method || ':' || amount::text
      || ':' || proof_path
    from public.payments
    where idempotency_key = '99999999-9999-4999-8999-999999999998'
  ),
  'pending:bank_transfer:50000.00:22222222-2222-4222-8222-222222222222/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf',
  'Permintaan transfer menyimpan bukti, harga server, dan status menunggu verifikasi'
);
select is(
  (select status::text from public.subscriptions where business_id = '22222222-2222-4222-8222-222222222222'),
  'trialing',
  'Mengirim bukti transfer tidak mengaktifkan atau memperpanjang langganan'
);
select public.create_payment_request(
  'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
  '22222222-2222-4222-8222-222222222222',
  '22222222-2222-4222-8222-222222222222/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa.pdf',
  '99999999-9999-4999-8999-999999999998'
);
select is(
  (
    select count(*)::integer from public.payments
    where idempotency_key = '99999999-9999-4999-8999-999999999998'
  ),
  1,
  'Permintaan ulang dengan kunci idempotensi yang sama tidak menggandakan pembayaran'
);
select throws_ok(
  $$select public.create_payment_request(
      'aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa',
      '22222222-2222-4222-8222-222222222222',
      '22222222-2222-4222-8222-222222222222/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png',
      '99999999-9999-4999-8999-999999999997'
    )$$,
  '42501',
  null,
  'Owner tidak dapat mengajukan pembayaran untuk usaha tenant lain'
);
select throws_ok(
  $$select public.create_payment_request(
      'bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb',
      '22222222-2222-4222-8222-222222222222',
      '11111111-1111-4111-8111-111111111111/bbbbbbbb-bbbb-4bbb-8bbb-bbbbbbbbbbbb.png',
      '99999999-9999-4999-8999-999999999996'
    )$$,
  '22023',
  null,
  'Path bukti transfer tenant lain ditolak'
);
reset role;

select * from finish();
rollback;
