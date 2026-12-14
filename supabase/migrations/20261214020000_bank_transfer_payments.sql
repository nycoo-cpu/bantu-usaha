alter table public.app_settings
  alter column support_whatsapp set default '',
  add column payment_bank_name text not null default ''
    check (char_length(payment_bank_name) <= 80),
  add column payment_account_name text not null default ''
    check (char_length(payment_account_name) <= 120),
  add column payment_account_number text not null default ''
    check (payment_account_number = '' or payment_account_number ~ '^[0-9]{6,30}$');

alter table public.app_settings
  drop constraint if exists app_settings_support_whatsapp_check;
update public.app_settings
set support_whatsapp = ''
where support_whatsapp = '6288985482591';
alter table public.app_settings
  add constraint app_settings_support_whatsapp_format_ck
    check (support_whatsapp = '' or support_whatsapp ~ '^[0-9]{8,15}$');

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
    'subscription_amount', s.subscription_amount,
    'payment_bank_name', s.payment_bank_name,
    'payment_account_name', s.payment_account_name,
    'payment_account_number', s.payment_account_number
  )
  into result
  from public.app_settings s where s.id = 1;
  return result;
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
      where p.business_id = b.id
    ), '[]'::jsonb)
  )
  into result
  from public.businesses b
  where b.slug = p_slug and public.business_has_access(b.id);

  return result;
end;
$$;

create or replace function public.create_payment_request(
  p_owner_id uuid,
  p_business_id uuid,
  p_proof_path text,
  p_request_id uuid
)
returns jsonb language plpgsql security definer
set search_path = ''
as $$
declare
  existing_payment public.payments%rowtype;
  new_payment_id uuid;
  target_amount numeric(12,2);
begin
  if p_owner_id is null or p_business_id is null or p_request_id is null or p_proof_path is null
    or p_proof_path !~ (
      '^' || p_business_id::text ||
      '/[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.](jpg|png|webp|pdf)$'
    ) then
    raise exception 'Bukti pembayaran tidak valid' using errcode = '22023';
  end if;

  if not exists (
    select 1
    from public.profiles p
    join public.businesses b on b.id = p.business_id
    where p.id = p_owner_id and p.role = 'owner'
      and p.business_id = p_business_id and b.owner_id = p_owner_id
      and b.state = 'active'
  ) then
    raise exception 'Akses usaha tidak diizinkan' using errcode = '42501';
  end if;

  perform pg_catalog.pg_advisory_xact_lock(
    pg_catalog.hashtextextended(p_request_id::text, 0)
  );

  select * into existing_payment
  from public.payments p
  where p.idempotency_key = p_request_id;
  if found then
    if existing_payment.business_id is distinct from p_business_id then
      raise exception 'ID permintaan sudah digunakan' using errcode = 'P0001';
    end if;
    return jsonb_build_object(
      'id', existing_payment.id,
      'proof_path', existing_payment.proof_path,
      'payment_status', existing_payment.payment_status
    );
  end if;

  if not exists (
    select 1 from public.app_settings s
    where s.id = 1
      and s.payment_bank_name <> ''
      and s.payment_account_name <> ''
      and s.payment_account_number <> ''
  ) then
    raise exception 'Rekening transfer belum dikonfigurasi Super Admin' using errcode = 'P0001';
  end if;

  select s.subscription_amount into target_amount
  from public.app_settings s where s.id = 1;

  insert into public.payments (
    business_id, idempotency_key, amount, payment_method, proof_path, payment_status
  ) values (
    p_business_id, p_request_id, target_amount, 'bank_transfer', p_proof_path, 'pending'
  )
  returning id into new_payment_id;

  insert into public.activity_logs (
    business_id, actor_id, action, entity_type, entity_id, details
  ) values (
    p_business_id, p_owner_id, 'payment.submitted', 'payment', new_payment_id,
    jsonb_build_object('amount', target_amount)
  );

  return jsonb_build_object(
    'id', new_payment_id,
    'proof_path', p_proof_path,
    'payment_status', 'pending'
  );
end;
$$;

revoke execute on function public.get_payment_instructions() from public, anon;
grant execute on function public.get_payment_instructions() to authenticated;
revoke execute on function public.create_payment_request(uuid,uuid,text,uuid) from public, anon, authenticated;
grant execute on function public.create_payment_request(uuid,uuid,text,uuid) to service_role;

drop policy if exists "owner delete product images" on storage.objects;
create policy "owner delete product images" on storage.objects for delete to authenticated
using (
  bucket_id = 'product-images'
  and (storage.foldername(name))[1] ~ '^[0-9a-fA-F-]{36}$'
  and public.owns_business(((storage.foldername(name))[1])::uuid)
  and public.business_has_access(((storage.foldername(name))[1])::uuid)
);
