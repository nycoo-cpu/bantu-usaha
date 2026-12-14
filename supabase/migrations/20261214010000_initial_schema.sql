create extension if not exists pgcrypto with schema extensions;

create type public.app_role as enum ('super_admin', 'owner');
create type public.business_state as enum ('pending', 'active', 'suspended');
create type public.order_state as enum ('baru', 'dikonfirmasi', 'diproses', 'siap', 'selesai', 'ditolak');
create type public.order_kind as enum ('dine_in', 'pickup', 'delivery');
create type public.payment_state as enum ('pending', 'approved', 'rejected');
create type public.subscription_state as enum ('pending', 'trialing', 'active', 'expired');

create table public.businesses (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid unique references auth.users(id) on delete set null,
  name text not null check (char_length(btrim(name)) between 2 and 120),
  owner_name text not null check (char_length(btrim(owner_name)) between 2 and 120),
  owner_email text not null,
  slug text not null unique check (slug ~ '^[a-z0-9]+(-[a-z0-9]+)*$' and char_length(slug) between 2 and 80),
  whatsapp text not null check (whatsapp ~ '^[0-9]{8,15}$'),
  address text not null default '' check (char_length(address) <= 500),
  logo_url text,
  operating_hours jsonb not null default '{}'::jsonb,
  state public.business_state not null default 'pending',
  activated_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  role public.app_role not null default 'owner',
  business_id uuid unique references public.businesses(id) on delete set null,
  display_name text not null default '' check (char_length(display_name) <= 120),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint profile_role_business_ck check (
    (role = 'super_admin' and business_id is null) or
    (role = 'owner' and business_id is not null)
  )
);

create table public.subscriptions (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null unique references public.businesses(id) on delete restrict,
  status public.subscription_state not null default 'trialing',
  trial_started_at timestamptz,
  trial_ends_at timestamptz,
  current_period_start timestamptz,
  current_period_end timestamptz,
  updated_at timestamptz not null default now(),
  constraint subscription_period_ck check (
    (status = 'pending' and trial_started_at is null and trial_ends_at is null and current_period_start is null and current_period_end is null) or
    (status = 'trialing' and trial_started_at is not null and trial_ends_at > trial_started_at) or
    (status = 'active' and current_period_start is not null and current_period_end > current_period_start) or
    status = 'expired'
  )
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  name text not null check (char_length(btrim(name)) between 1 and 80),
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id),
  unique (business_id, name)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  category_id uuid,
  name text not null check (char_length(btrim(name)) between 1 and 120),
  description text not null default '' check (char_length(description) <= 1000),
  price numeric(12,2) not null check (price > 0),
  image_path text,
  image_url text generated always as (image_path) stored,
  is_available boolean not null default true,
  sort_order integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id),
  foreign key (category_id, business_id) references public.categories(id, business_id) on delete set null (category_id)
);

create table public.orders (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  order_number bigint generated always as identity,
  customer_name text not null check (char_length(btrim(customer_name)) between 2 and 120),
  customer_phone text not null check (customer_phone ~ '^[0-9+ -]{8,20}$'),
  order_type public.order_kind not null,
  customer_note text not null default '' check (char_length(customer_note) <= 500),
  status public.order_state not null default 'baru',
  total numeric(12,2) not null check (total > 0),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (id, business_id)
);

create table public.order_items (
  id uuid primary key default gen_random_uuid(),
  order_id uuid not null,
  business_id uuid not null,
  product_id uuid,
  product_name text not null,
  unit_price numeric(12,2) not null check (unit_price > 0),
  quantity integer not null check (quantity between 1 and 99),
  line_total numeric(12,2) generated always as (unit_price * quantity) stored,
  created_at timestamptz not null default now(),
  foreign key (order_id, business_id) references public.orders(id, business_id) on delete cascade,
  foreign key (product_id, business_id) references public.products(id, business_id) on delete set null (product_id)
);

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete restrict,
  idempotency_key uuid unique,
  amount numeric(12,2) not null check (amount > 0),
  payment_method text not null default 'bank_transfer'
    check (payment_method in ('bank_transfer', 'whatsapp_manual')),
  proof_path text,
  proof_url text generated always as ('storage://payment-proofs/' || proof_path) stored,
  payment_status public.payment_state not null default 'pending',
  verification_note text not null default '' check (char_length(verification_note) <= 500),
  verified_at timestamptz,
  verified_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  constraint payment_verification_ck check (
    (payment_status = 'pending' and verified_at is null and verified_by is null) or
    (payment_status in ('approved', 'rejected') and verified_at is not null and verified_by is not null)
  ),
  constraint payment_proof_method_ck check (
    (payment_method = 'bank_transfer' and proof_path is not null) or
    (payment_method = 'whatsapp_manual' and proof_path is null)
  )
);

create table public.payment_verification_history (
  id uuid primary key default gen_random_uuid(),
  payment_id uuid not null references public.payments(id) on delete restrict,
  business_id uuid not null references public.businesses(id) on delete restrict,
  actor_id uuid not null references public.profiles(id) on delete restrict,
  decision public.payment_state not null check (decision in ('approved', 'rejected')),
  note text not null default '' check (char_length(note) <= 500),
  created_at timestamptz not null default now()
);

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  kind text not null check (kind in ('trial_2_days', 'trial_1_day', 'trial_ends_today', 'subscription_expired', 'payment_approved', 'payment_rejected', 'new_order')),
  dedupe_key text not null,
  title text not null check (char_length(title) between 1 and 120),
  message text not null check (char_length(message) between 1 and 500),
  read_at timestamptz,
  created_at timestamptz not null default now(),
  unique (business_id, dedupe_key)
);

create table public.activity_logs (
  id uuid primary key default gen_random_uuid(),
  business_id uuid references public.businesses(id) on delete set null,
  actor_id uuid references public.profiles(id) on delete set null,
  action text not null check (char_length(action) between 1 and 100),
  entity_type text not null check (char_length(entity_type) <= 80),
  entity_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table public.order_rate_limits (
  id uuid primary key default gen_random_uuid(),
  business_id uuid not null references public.businesses(id) on delete cascade,
  client_key text not null,
  created_at timestamptz not null default now()
);

create table public.app_settings (
  id integer primary key default 1 check (id = 1),
  support_whatsapp text not null default '6288985482591'
    check (support_whatsapp ~ '^[0-9]{8,15}$'),
  subscription_amount numeric(12,2) not null default 50000 check (subscription_amount > 0),
  updated_by uuid references public.profiles(id) on delete set null,
  updated_at timestamptz not null default now()
);

create index businesses_state_idx on public.businesses(state);
create index businesses_created_idx on public.businesses(created_at desc);
create index products_business_sort_idx on public.products(business_id, sort_order, name);
create index products_category_idx on public.products(business_id, category_id);
create index orders_business_created_idx on public.orders(business_id, created_at desc);
create index orders_business_status_idx on public.orders(business_id, status, created_at desc);
create index order_items_order_idx on public.order_items(order_id, business_id);
create index payments_business_created_idx on public.payments(business_id, created_at desc);
create index payments_status_created_idx on public.payments(payment_status, created_at desc);
create index notifications_business_created_idx on public.notifications(business_id, created_at desc);
create index activity_logs_business_created_idx on public.activity_logs(business_id, created_at desc);
create index order_rate_limits_created_idx on public.order_rate_limits(business_id, client_key, created_at desc);
create index order_rate_limits_created_at_idx on public.order_rate_limits(created_at);
create unique index payments_one_pending_per_business_idx
  on public.payments(business_id) where payment_status = 'pending';
create unique index businesses_owner_email_ci_idx on public.businesses (lower(owner_email));

create or replace function public.touch_updated_at()
returns trigger language plpgsql set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end;
$$;

create or replace function public.process_subscription_events()
returns void language plpgsql security definer
set search_path = ''
as $$
begin
  insert into public.notifications (business_id, kind, dedupe_key, title, message)
  select s.business_id, 'trial_2_days',
    'trial-2-days:' || extract(epoch from s.trial_started_at)::bigint::text,
    'Trial tersisa 2 hari', 'Masa trial usaha Anda tersisa 2 hari.'
  from public.subscriptions s
  where s.status = 'trialing' and s.trial_started_at is not null
    and now() >= s.trial_started_at + interval '4 days'
    and now() < s.trial_started_at + interval '5 days'
  on conflict (business_id, dedupe_key) do nothing;

  insert into public.notifications (business_id, kind, dedupe_key, title, message)
  select s.business_id, 'trial_1_day',
    'trial-1-day:' || extract(epoch from s.trial_started_at)::bigint::text,
    'Trial tersisa 1 hari', 'Masa trial usaha Anda tersisa 1 hari.'
  from public.subscriptions s
  where s.status = 'trialing' and s.trial_started_at is not null
    and now() >= s.trial_started_at + interval '5 days'
    and now() < s.trial_started_at + interval '6 days'
  on conflict (business_id, dedupe_key) do nothing;

  insert into public.notifications (business_id, kind, dedupe_key, title, message)
  select s.business_id, 'trial_ends_today',
    'trial-ends-today:' || extract(epoch from s.trial_started_at)::bigint::text,
    'Trial berakhir hari ini', 'Masa trial usaha Anda berakhir hari ini.'
  from public.subscriptions s
  where s.status = 'trialing' and s.trial_started_at is not null
    and now() >= s.trial_started_at + interval '6 days'
    and now() < s.trial_ends_at
  on conflict (business_id, dedupe_key) do nothing;

  insert into public.notifications (business_id, kind, dedupe_key, title, message)
  select s.business_id, 'subscription_expired',
    'subscription-expired:' || extract(epoch from coalesce(s.trial_ends_at, s.current_period_end))::bigint::text,
    'Langganan berakhir', 'Layanan usaha terkunci sementara. Data tetap tersimpan; ajukan pembayaran untuk memulihkan akses.'
  from public.subscriptions s
  where (
    (s.status = 'trialing' and s.trial_ends_at <= now()) or
    (s.status = 'active' and s.current_period_end <= now())
  )
  on conflict (business_id, dedupe_key) do nothing;

  with expired as (
    update public.subscriptions
    set status = 'expired'
    where (status = 'trialing' and trial_ends_at <= now())
       or (status = 'active' and current_period_end <= now())
    returning business_id
  )
  insert into public.activity_logs (business_id, action, entity_type, details)
  select business_id, 'subscription.expired', 'subscription',
    jsonb_build_object('expired_at', now())
  from expired;
end;
$$;

create trigger businesses_touch_updated before update on public.businesses
for each row execute function public.touch_updated_at();
create trigger profiles_touch_updated before update on public.profiles
for each row execute function public.touch_updated_at();
create trigger categories_touch_updated before update on public.categories
for each row execute function public.touch_updated_at();
create trigger products_touch_updated before update on public.products
for each row execute function public.touch_updated_at();
create trigger orders_touch_updated before update on public.orders
for each row execute function public.touch_updated_at();
create trigger subscriptions_touch_updated before update on public.subscriptions
for each row execute function public.touch_updated_at();

create or replace function public.is_super_admin()
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'super_admin'
  );
$$;

create or replace function public.guard_business_updates()
returns trigger language plpgsql security definer
set search_path = ''
as $$
declare
  is_owner boolean;
  valid_trial_activation boolean := false;
begin
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'owner' and p.business_id = old.id
  ) into is_owner;

  if is_owner then
    valid_trial_activation :=
      old.state = 'pending' and new.state = 'active'
      and old.activated_at is null
      and new.activated_at = transaction_timestamp()
      and exists (
        select 1 from public.subscriptions s
        where s.business_id = new.id
          and s.status = 'trialing'
          and s.trial_started_at = transaction_timestamp()
          and s.trial_ends_at = transaction_timestamp() + interval '7 days'
      );

    if new.owner_id is distinct from old.owner_id or
      new.owner_name is distinct from old.owner_name or
      new.owner_email is distinct from old.owner_email or
      ((new.state is distinct from old.state or new.activated_at is distinct from old.activated_at)
        and not valid_trial_activation)
    then
      raise exception 'Pemilik tidak dapat mengubah status atau kepemilikan usaha' using errcode = '42501';
    end if;
  elsif (select auth.uid()) is not null and not exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.role = 'super_admin'
  ) then
    raise exception 'Akses tidak diizinkan' using errcode = '42501';
  end if;

  return new;
end;
$$;

create trigger businesses_guard_update before update on public.businesses
for each row execute function public.guard_business_updates();

create or replace function public.guard_order_status_update()
returns trigger language plpgsql set search_path = ''
as $$
begin
  if new.business_id is distinct from old.business_id
    or new.customer_name is distinct from old.customer_name
    or new.customer_phone is distinct from old.customer_phone
    or new.order_type is distinct from old.order_type
    or new.customer_note is distinct from old.customer_note
    or new.total is distinct from old.total
    or new.order_number is distinct from old.order_number then
    raise exception 'Data pesanan selain status tidak dapat diubah' using errcode = '42501';
  end if;

  if new.status is distinct from old.status and not (
    (old.status = 'baru' and new.status in ('dikonfirmasi', 'ditolak')) or
    (old.status = 'dikonfirmasi' and new.status in ('diproses', 'ditolak')) or
    (old.status = 'diproses' and new.status in ('siap', 'ditolak')) or
    (old.status = 'siap' and new.status in ('selesai', 'ditolak'))
  ) then
    raise exception 'Perubahan status pesanan tidak valid' using errcode = '22023';
  end if;
  return new;
end;
$$;

create trigger orders_guard_status_update before update on public.orders
for each row execute function public.guard_order_status_update();

create or replace function public.owns_business(target_business_id uuid)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid())
      and p.role = 'owner'
      and p.business_id = target_business_id
  );
$$;

create or replace function public.business_has_access(target_business_id uuid)
returns boolean language sql stable security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.businesses b
    join public.subscriptions s on s.business_id = b.id
    where b.id = target_business_id
      and b.state = 'active'
      and (
        (s.status = 'trialing' and s.trial_ends_at > now()) or
        (s.status = 'active' and s.current_period_end > now())
      )
  );
$$;

create or replace function public.lookup_auth_user_id_by_email(p_email text)
returns uuid language sql stable security definer
set search_path = ''
as $$
  select u.id from auth.users u
  where lower(u.email) = lower(btrim(p_email))
  limit 1;
$$;

create or replace function public.admin_create_business(
  p_actor_id uuid,
  p_owner_id uuid,
  p_owner_name text,
  p_business_name text,
  p_owner_email text,
  p_slug text,
  p_whatsapp text
)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  created_business public.businesses%rowtype;
begin
  if not exists (
    select 1 from public.profiles p
    where p.id = p_actor_id and p.role = 'super_admin'
  ) then
    raise exception 'Hanya Super Admin yang dapat menambahkan usaha' using errcode = '42501';
  end if;

  if not exists (select 1 from auth.users u where u.id = p_owner_id) then
    raise exception 'Akun owner tidak ditemukan' using errcode = 'P0001';
  end if;

  insert into public.businesses (
    owner_id, name, owner_name, owner_email, slug, whatsapp, state
  ) values (
    p_owner_id, btrim(p_business_name), btrim(p_owner_name), lower(btrim(p_owner_email)),
    p_slug, p_whatsapp, 'pending'
  )
  returning * into created_business;

  insert into public.subscriptions (business_id, status)
  values (created_business.id, 'pending');

  insert into public.profiles (id, role, business_id, display_name)
  values (p_owner_id, 'owner', created_business.id, btrim(p_owner_name));

  insert into public.activity_logs (
    actor_id, business_id, action, entity_type, entity_id, details
  ) values (
    p_actor_id, created_business.id, 'owner.invited', 'business', created_business.id,
    jsonb_build_object('slug', created_business.slug)
  );

  return jsonb_build_object(
    'id', created_business.id,
    'name', created_business.name,
    'slug', created_business.slug
  );
end;
$$;

create or replace function public.get_public_menu(p_slug text)
returns jsonb language plpgsql stable security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if p_slug is null or p_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then
    return null;
  end if;

  select jsonb_build_object(
    'business', jsonb_build_object(
      'id', b.id,
      'name', b.name,
      'slug', b.slug,
      'whatsapp', b.whatsapp,
      'address', b.address,
      'logo_url', b.logo_url,
      'operating_hours', b.operating_hours
    ),
    'categories', coalesce((
      select jsonb_agg(jsonb_build_object('id', c.id, 'name', c.name, 'sort_order', c.sort_order) order by c.sort_order, c.name)
      from public.categories c where c.business_id = b.id
    ), '[]'::jsonb),
    'products', coalesce((
      select jsonb_agg(jsonb_build_object(
        'id', p.id, 'category_id', p.category_id, 'name', p.name,
        'description', p.description, 'price', p.price,
        'image_url', p.image_path, 'is_available', p.is_available, 'sort_order', p.sort_order
      ) order by p.sort_order, p.name)
      from public.products p
      where p.business_id = b.id and p.is_available
    ), '[]'::jsonb)
  )
  into result
  from public.businesses b
  where b.slug = p_slug and public.business_has_access(b.id);

  return result;
end;
$$;

create or replace function public.get_payment_instructions()
returns jsonb language plpgsql stable security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not public.owns_business((select p.business_id from public.profiles p where p.id = (select auth.uid()))) then
    raise exception 'Akses tidak diizinkan' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'support_whatsapp', s.support_whatsapp,
    'subscription_amount', s.subscription_amount
  )
  into result
  from public.app_settings s where s.id = 1;
  return result;
end;
$$;

create or replace function public.get_admin_dashboard_metrics()
returns jsonb language plpgsql stable security definer
set search_path = ''
as $$
declare
  result jsonb;
begin
  if not public.is_super_admin() then
    raise exception 'Akses khusus Super Admin' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'total_businesses', (select count(*) from public.businesses),
    'active_businesses', (
      select count(*) from public.businesses b join public.subscriptions s on s.business_id = b.id
      where b.state = 'active' and (
        (s.status = 'trialing' and s.trial_ends_at > now()) or
        (s.status = 'active' and s.current_period_end > now())
      )
    ),
    'trial_businesses', (
      select count(*) from public.businesses b join public.subscriptions s on s.business_id = b.id
      where b.state = 'active' and s.status = 'trialing' and s.trial_ends_at > now()
    ),
    'expired_businesses', (
      select count(*) from public.businesses b join public.subscriptions s on s.business_id = b.id
      where s.status = 'expired' or s.trial_ends_at <= now() or s.current_period_end <= now()
    ),
    'total_orders', (select count(*) from public.orders),
    'pending_payments', (
      select count(*) from public.payments where payment_status = 'pending'
    ),
    'verified_revenue', (
      select coalesce(sum(amount), 0) from public.payments where payment_status = 'approved'
    )
  )
  into result;
  return result;
end;
$$;

create or replace function public.get_owner_dashboard_metrics()
returns jsonb language plpgsql stable security definer
set search_path = ''
as $$
declare
  target_business_id uuid;
  result jsonb;
begin
  select p.business_id into target_business_id
  from public.profiles p
  where p.id = (select auth.uid()) and p.role = 'owner';
  if target_business_id is null then
    raise exception 'Profil owner tidak ditemukan' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'orders_today', (select count(*) from public.orders o
      where o.business_id = target_business_id and o.created_at >=
        (date_trunc('day', now() at time zone 'Asia/Jakarta') at time zone 'Asia/Jakarta')),
    'new_orders', (select count(*) from public.orders o
      where o.business_id = target_business_id and o.status = 'baru'),
    'processing_orders', (select count(*) from public.orders o
      where o.business_id = target_business_id and o.status = 'diproses'),
    'completed_orders', (select count(*) from public.orders o
      where o.business_id = target_business_id and o.status = 'selesai'),
    'available_products', (select count(*) from public.products p
      where p.business_id = target_business_id and p.is_available),
    'subscription_status', (select s.status from public.subscriptions s where s.business_id = target_business_id),
    'trial_ends_at', (select s.trial_ends_at from public.subscriptions s where s.business_id = target_business_id),
    'current_period_end', (select s.current_period_end from public.subscriptions s where s.business_id = target_business_id)
  )
  into result;
  return result;
end;
$$;

create or replace function public.create_public_order(
  p_business_id uuid,
  p_customer_name text,
  p_customer_phone text,
  p_order_type public.order_kind,
  p_customer_note text,
  p_items jsonb,
  p_client_key text
)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  new_order_id uuid;
  new_order_number bigint;
  calculated_total numeric(12,2);
  item_count integer;
  target_business_name text;
  target_whatsapp text;
  order_items_snapshot jsonb;
begin
  if p_customer_name is null or char_length(btrim(p_customer_name)) not between 2 and 120
    or p_customer_phone is null or p_customer_phone !~ '^[0-9+ -]{8,20}$'
    or p_customer_note is null or char_length(p_customer_note) > 500
    or p_client_key is null or char_length(p_client_key) not between 16 and 128 then
    raise exception 'Data pesanan tidak valid' using errcode = '22023';
  end if;
  if p_items is null or jsonb_typeof(p_items) is distinct from 'array' then
    raise exception 'Keranjang pesanan tidak valid' using errcode = '22023';
  end if;
  if jsonb_array_length(p_items) not between 1 and 30 then
    raise exception 'Keranjang pesanan tidak valid' using errcode = '22023';
  end if;
  if not public.business_has_access(p_business_id) then
    raise exception 'Usaha sedang tidak menerima pesanan' using errcode = 'P0001';
  end if;

  perform p.id
  from public.products p
  join jsonb_array_elements(p_items) i on p.id = (i->>'product_id')::uuid
  where p.business_id = p_business_id and p.is_available
  for share of p;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_business_id::text || ':' || p_client_key, 0)
  );

  select b.name, b.whatsapp into target_business_name, target_whatsapp
  from public.businesses b where b.id = p_business_id for share;

  delete from public.order_rate_limits
  where created_at < now() - interval '1 hour';

  if (select count(*) from public.order_rate_limits r
      where r.business_id = p_business_id and r.client_key = p_client_key
        and r.created_at > now() - interval '10 minutes') >= 5 then
    raise exception 'Terlalu banyak percobaan pesanan. Coba lagi beberapa saat.' using errcode = 'P0001';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_items) i
    where coalesce((i->>'quantity')::integer, 0) not between 1 and 99
      or coalesce(i->>'product_id', '') = ''
  ) then
    raise exception 'Jumlah produk tidak valid' using errcode = '22023';
  end if;

  if exists (
    select 1 from jsonb_array_elements(p_items) i
    group by i->>'product_id' having count(*) > 1
  ) then
    raise exception 'Produk duplikat pada keranjang' using errcode = '22023';
  end if;

  select count(*), coalesce(sum(p.price * (i->>'quantity')::integer), 0)
  into item_count, calculated_total
  from jsonb_array_elements(p_items) i
  join public.products p on p.id = (i->>'product_id')::uuid
  where p.business_id = p_business_id and p.is_available;

  if item_count <> jsonb_array_length(p_items) or calculated_total <= 0 then
    raise exception 'Produk tidak tersedia atau bukan milik usaha ini' using errcode = 'P0001';
  end if;

  insert into public.orders (
    business_id, customer_name, customer_phone, order_type, customer_note, total
  ) values (
    p_business_id, btrim(p_customer_name), btrim(p_customer_phone), p_order_type,
    btrim(p_customer_note), calculated_total
  ) returning id, order_number into new_order_id, new_order_number;

  insert into public.order_items (
    order_id, business_id, product_id, product_name, unit_price, quantity
  )
  select new_order_id, p_business_id, p.id, p.name, p.price, (i->>'quantity')::integer
  from jsonb_array_elements(p_items) i
  join public.products p on p.id = (i->>'product_id')::uuid
  where p.business_id = p_business_id and p.is_available;

  insert into public.order_rate_limits (business_id, client_key)
  values (p_business_id, p_client_key);

  insert into public.notifications (business_id, kind, dedupe_key, title, message)
  values (
    p_business_id, 'new_order', 'order:' || new_order_id::text,
    'Pesanan baru', 'Pesanan baru #' || new_order_number::text || ' diterima.'
  );

  insert into public.activity_logs (business_id, action, entity_type, entity_id, details)
  values (
    p_business_id, 'order.created', 'order', new_order_id,
    jsonb_build_object('order_number', new_order_number, 'total', calculated_total)
  );

  select coalesce(jsonb_agg(jsonb_build_object(
    'name', oi.product_name,
    'unit_price', oi.unit_price,
    'quantity', oi.quantity,
    'line_total', oi.line_total
  ) order by oi.created_at), '[]'::jsonb)
  into order_items_snapshot
  from public.order_items oi
  where oi.order_id = new_order_id and oi.business_id = p_business_id;

  return jsonb_build_object(
    'order_id', new_order_id,
    'order_number', new_order_number,
    'total', calculated_total,
    'business_name', target_business_name,
    'whatsapp', target_whatsapp,
    'items', order_items_snapshot
  );
end;
$$;

create or replace function public.verify_payment(
  p_payment_id uuid,
  p_actor_id uuid,
  p_decision public.payment_state,
  p_note text
)
returns void language plpgsql security definer
set search_path = ''
as $$
declare
  target public.payments%rowtype;
  now_at timestamptz := now();
begin
  if p_decision not in ('approved', 'rejected')
    or p_note is null or char_length(p_note) > 500 then
    raise exception 'Keputusan pembayaran tidak valid' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_actor_id and p.role = 'super_admin'
  ) then
    raise exception 'Hanya Super Admin yang dapat memverifikasi pembayaran' using errcode = '42501';
  end if;

  select * into target from public.payments where id = p_payment_id for update;
  if not found or target.payment_status <> 'pending' then
    raise exception 'Pembayaran tidak ditemukan atau sudah diverifikasi' using errcode = 'P0001';
  end if;

  update public.payments
  set payment_status = p_decision, verified_at = now_at, verified_by = p_actor_id,
      verification_note = btrim(p_note)
  where id = p_payment_id;

  insert into public.payment_verification_history (
    payment_id, business_id, actor_id, decision, note
  ) values (
    target.id, target.business_id, p_actor_id, p_decision, btrim(p_note)
  );

  if p_decision = 'approved' then
    update public.subscriptions
    set status = 'active',
        current_period_start = now_at,
        current_period_end = now_at + interval '30 days'
    where business_id = target.business_id;
    if not found then
      raise exception 'Data langganan usaha tidak ditemukan' using errcode = 'P0001';
    end if;
    insert into public.notifications (business_id, kind, dedupe_key, title, message)
    values (target.business_id, 'payment_approved', 'payment-approved:' || target.id::text,
      'Pembayaran diterima', 'Masa langganan aktif selama 30 hari.')
    on conflict (business_id, dedupe_key) do nothing;
  else
    insert into public.notifications (business_id, kind, dedupe_key, title, message)
    values (target.business_id, 'payment_rejected', 'payment-rejected:' || target.id::text,
      'Pembayaran ditolak', coalesce(nullif(btrim(p_note), ''), 'Silakan hubungi bantuan untuk informasi lebih lanjut.'))
    on conflict (business_id, dedupe_key) do nothing;
  end if;

  insert into public.activity_logs (
    business_id, actor_id, action, entity_type, entity_id, details
  ) values (
    target.business_id, p_actor_id, 'payment.' || p_decision::text,
    'payment', target.id, jsonb_build_object('amount', target.amount, 'note', btrim(p_note))
  );
end;
$$;

create or replace function public.record_manual_payment(
  p_actor_id uuid,
  p_business_id uuid,
  p_note text,
  p_idempotency_key uuid
)
returns uuid language plpgsql security definer
set search_path = ''
as $$
declare
  target_amount numeric(12,2);
  new_payment_id uuid;
  existing_business_id uuid;
begin
  if p_note is null or char_length(btrim(p_note)) not between 3 and 500 then
    raise exception 'Catatan pembayaran manual wajib diisi' using errcode = '22023';
  end if;
  if p_idempotency_key is null then
    raise exception 'ID permintaan pembayaran tidak valid' using errcode = '22023';
  end if;
  if not exists (
    select 1 from public.profiles p
    where p.id = p_actor_id and p.role = 'super_admin'
  ) then
    raise exception 'Hanya Super Admin yang dapat mencatat pembayaran' using errcode = '42501';
  end if;
  if not exists (
    select 1 from public.businesses b
    join public.subscriptions s on s.business_id = b.id
    where b.id = p_business_id and b.state = 'active'
  ) then
    raise exception 'Usaha belum aktif atau data langganan tidak ditemukan' using errcode = 'P0001';
  end if;

  select s.subscription_amount into target_amount
  from public.app_settings s where s.id = 1;

  insert into public.payments (
    business_id, idempotency_key, amount, payment_method, proof_path, payment_status
  ) values (
    p_business_id, p_idempotency_key, target_amount, 'whatsapp_manual', null, 'pending'
  )
  on conflict (idempotency_key) do nothing
  returning id into new_payment_id;

  if new_payment_id is null then
    select p.id, p.business_id into new_payment_id, existing_business_id
    from public.payments p where p.idempotency_key = p_idempotency_key;
    if existing_business_id is distinct from p_business_id then
      raise exception 'ID permintaan pembayaran sudah digunakan' using errcode = 'P0001';
    end if;
    return new_payment_id;
  end if;

  perform public.verify_payment(new_payment_id, p_actor_id, 'approved', btrim(p_note));
  return new_payment_id;
end;
$$;

create or replace function public.start_owner_trial(p_owner_id uuid, p_business_id uuid)
returns void language plpgsql security definer
set search_path = ''
as $$
declare
  current_status public.subscription_state;
begin
  if not exists (
    select 1 from public.businesses b
    where b.id = p_business_id and b.owner_id = p_owner_id and b.state in ('pending', 'active')
  ) then
    raise exception 'Undangan usaha tidak aktif' using errcode = '42501';
  end if;

  if (select auth.uid()) <> p_owner_id
    or not exists (
      select 1 from public.profiles p
      where p.id = p_owner_id and p.role = 'owner' and p.business_id = p_business_id
    ) then
    raise exception 'Akses tidak diizinkan' using errcode = '42501';
  end if;

    select s.status into current_status
    from public.subscriptions s where s.business_id = p_business_id for update;
    if not found then
      raise exception 'Data langganan usaha tidak ditemukan' using errcode = 'P0001';
    end if;
    if current_status = 'pending' then
      update public.subscriptions
      set status = 'trialing',
          trial_started_at = now(),
          trial_ends_at = now() + interval '7 days'
      where business_id = p_business_id;
      update public.businesses
      set state = 'active', activated_at = coalesce(activated_at, now())
      where id = p_business_id and owner_id = p_owner_id and state = 'pending';
    end if;
end;
$$;

alter table public.businesses enable row level security;
alter table public.profiles enable row level security;
alter table public.subscriptions enable row level security;
alter table public.categories enable row level security;
alter table public.products enable row level security;
alter table public.orders enable row level security;
alter table public.order_items enable row level security;
alter table public.payments enable row level security;
alter table public.payment_verification_history enable row level security;
alter table public.notifications enable row level security;
alter table public.activity_logs enable row level security;
alter table public.order_rate_limits enable row level security;
alter table public.app_settings enable row level security;

create policy "profiles read own or admin" on public.profiles for select to authenticated
using (id = (select auth.uid()) or public.is_super_admin());
create policy "owner update own display name" on public.profiles for update to authenticated
using (id = (select auth.uid()) and role = 'owner')
with check (id = (select auth.uid()) and role = 'owner');
create policy "business owner read own or admin" on public.businesses for select to authenticated
using (owner_id = (select auth.uid()) or public.is_super_admin());
create policy "business owner update own" on public.businesses for update to authenticated
using (owner_id = (select auth.uid()) and public.owns_business(id))
with check (owner_id = (select auth.uid()) and public.owns_business(id));
create policy "super admin update businesses" on public.businesses for update to authenticated
using (public.is_super_admin()) with check (public.is_super_admin());
create policy "subscriptions owner read own or admin" on public.subscriptions for select to authenticated
using (public.owns_business(business_id) or public.is_super_admin());
create policy "categories owner read own" on public.categories for select to authenticated
using (public.owns_business(business_id));
create policy "categories owner insert own" on public.categories for insert to authenticated
with check (public.owns_business(business_id) and public.business_has_access(business_id));
create policy "categories owner update own" on public.categories for update to authenticated
using (public.owns_business(business_id) and public.business_has_access(business_id))
with check (public.owns_business(business_id) and public.business_has_access(business_id));
create policy "categories owner delete own" on public.categories for delete to authenticated
using (public.owns_business(business_id) and public.business_has_access(business_id));
create policy "products owner read own" on public.products for select to authenticated
using (public.owns_business(business_id));
create policy "products owner insert own" on public.products for insert to authenticated
with check (public.owns_business(business_id) and public.business_has_access(business_id));
create policy "products owner update own" on public.products for update to authenticated
using (public.owns_business(business_id) and public.business_has_access(business_id))
with check (public.owns_business(business_id) and public.business_has_access(business_id));
create policy "products owner delete own" on public.products for delete to authenticated
using (public.owns_business(business_id) and public.business_has_access(business_id));
create policy "orders owner read own or admin" on public.orders for select to authenticated
using (public.owns_business(business_id) or public.is_super_admin());
create policy "orders owner update status own" on public.orders for update to authenticated
using (public.owns_business(business_id) and public.business_has_access(business_id))
with check (public.owns_business(business_id) and public.business_has_access(business_id));
create policy "order items owner read own or admin" on public.order_items for select to authenticated
using (public.owns_business(business_id) or public.is_super_admin());
create policy "payments owner read own or admin" on public.payments for select to authenticated
using (public.owns_business(business_id) or public.is_super_admin());
create policy "verification history admin read" on public.payment_verification_history for select to authenticated
using (public.is_super_admin());
create policy "notifications owner read own or admin" on public.notifications for select to authenticated
using (public.owns_business(business_id) or public.is_super_admin());
create policy "notifications owner mark read" on public.notifications for update to authenticated
using (public.owns_business(business_id))
with check (public.owns_business(business_id));
create policy "activity logs admin or own read" on public.activity_logs for select to authenticated
using (public.is_super_admin() or (business_id is not null and public.owns_business(business_id)));
create policy "settings admin read" on public.app_settings for select to authenticated
using (public.is_super_admin());
create policy "settings admin update" on public.app_settings for all to authenticated
using (public.is_super_admin()) with check (public.is_super_admin());

revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (display_name) on public.profiles to authenticated;
revoke insert, update, delete on public.businesses from anon, authenticated;
grant select on public.businesses to authenticated;
grant update (name, owner_name, owner_email, slug, whatsapp, address, logo_url, operating_hours, state)
  on public.businesses to authenticated;
revoke all on public.categories, public.products from anon, authenticated;
grant select, insert, update, delete on public.categories, public.products to authenticated;
revoke all on public.orders from anon, authenticated;
grant select, update (status) on public.orders to authenticated;
revoke all on public.order_items from anon, authenticated;
grant select on public.order_items to authenticated;
revoke all on public.payments from anon, authenticated;
grant select on public.payments to authenticated;
revoke all on public.payment_verification_history from anon, authenticated;
grant select on public.payment_verification_history to authenticated;
revoke all on public.notifications from anon, authenticated;
grant select, update (read_at) on public.notifications to authenticated;
revoke all on public.activity_logs from anon, authenticated;
grant select on public.activity_logs to authenticated;
revoke all on public.order_rate_limits from anon, authenticated;
revoke all on public.app_settings from anon, authenticated;
grant select, update on public.app_settings to authenticated;
revoke all on public.payment_verification_history from anon, authenticated;
revoke execute on function public.create_public_order(uuid,text,text,public.order_kind,text,jsonb,text) from public, anon, authenticated;
revoke execute on function public.get_public_menu(text) from public;
revoke execute on function public.get_payment_instructions() from public, anon;
revoke execute on function public.verify_payment(uuid,uuid,public.payment_state,text) from public, anon, authenticated;
revoke execute on function public.record_manual_payment(uuid,uuid,text,uuid) from public, anon, authenticated;
revoke execute on function public.start_owner_trial(uuid,uuid) from public, anon;
revoke execute on function public.process_subscription_events() from public, anon, authenticated;
revoke execute on function public.get_admin_dashboard_metrics() from public, anon;
revoke execute on function public.get_owner_dashboard_metrics() from public, anon;
revoke execute on function public.is_super_admin() from public, anon;
revoke execute on function public.owns_business(uuid) from public, anon;
revoke execute on function public.business_has_access(uuid) from public, anon;
revoke execute on function public.lookup_auth_user_id_by_email(text) from public, anon, authenticated;
revoke execute on function public.admin_create_business(uuid,uuid,text,text,text,text,text) from public, anon, authenticated;
grant execute on function public.is_super_admin() to authenticated;
grant execute on function public.owns_business(uuid) to authenticated;
grant execute on function public.business_has_access(uuid) to authenticated, service_role;
grant execute on function public.lookup_auth_user_id_by_email(text) to service_role;
grant execute on function public.admin_create_business(uuid,uuid,text,text,text,text,text) to service_role;
grant execute on function public.get_admin_dashboard_metrics() to authenticated;
grant execute on function public.get_owner_dashboard_metrics() to authenticated;
grant execute on function public.get_public_menu(text) to anon, authenticated;
grant execute on function public.get_payment_instructions() to authenticated;
grant execute on function public.create_public_order(uuid,text,text,public.order_kind,text,jsonb,text) to service_role;
grant execute on function public.verify_payment(uuid,uuid,public.payment_state,text) to service_role;
grant execute on function public.record_manual_payment(uuid,uuid,text,uuid) to service_role;
grant execute on function public.start_owner_trial(uuid,uuid) to authenticated;

insert into public.app_settings (id) values (1) on conflict (id) do nothing;

create extension if not exists pg_cron;
select cron.schedule('bantu-usaha-subscription-events', '*/15 * * * *',
  'select public.process_subscription_events()')
where not exists (
  select 1 from cron.job where jobname = 'bantu-usaha-subscription-events'
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('product-images', 'product-images', true, 5242880, array['image/jpeg','image/png','image/webp']),
  ('payment-proofs', 'payment-proofs', false, 5242880, array['image/jpeg','image/png','image/webp','application/pdf'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

create policy "product images public read" on storage.objects for select to anon, authenticated
using (bucket_id = 'product-images');
create policy "owner upload product images" on storage.objects for insert to authenticated
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and public.owns_business(((storage.foldername(name))[1])::uuid)
  and public.business_has_access(((storage.foldername(name))[1])::uuid)
);
create policy "owner update product images" on storage.objects for update to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and public.owns_business(((storage.foldername(name))[1])::uuid)
  and public.business_has_access(((storage.foldername(name))[1])::uuid)
)
with check (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and public.owns_business(((storage.foldername(name))[1])::uuid)
  and public.business_has_access(((storage.foldername(name))[1])::uuid)
);
create policy "owner delete product images" on storage.objects for delete to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and public.owns_business(((storage.foldername(name))[1])::uuid)
);
create policy "owner and admin read payment proofs" on storage.objects for select to authenticated
using (
  bucket_id = 'payment-proofs'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and (
    public.owns_business(((storage.foldername(name))[1])::uuid)
    or public.is_super_admin()
  )
);
