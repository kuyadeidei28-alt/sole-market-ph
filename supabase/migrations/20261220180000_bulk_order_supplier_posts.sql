create table if not exists public.bulk_order_posts (
  id uuid primary key default gen_random_uuid(),
  supplier_id uuid not null references auth.users(id) on delete cascade,
  supplier_name text not null,
  supplier_avatar_url text,
  caption text not null check (char_length(btrim(caption)) between 5 and 3000),
  product_title text not null check (char_length(btrim(product_title)) between 2 and 160),
  brand text,
  price_from numeric(12,2) check (price_from is null or price_from > 0),
  minimum_order_qty integer not null default 1 check (minimum_order_qty between 1 and 100000),
  fulfillment_type text not null default 'on_hand' check (fulfillment_type in ('on_hand','pre_order')),
  image_urls text[] not null default '{}',
  status text not null default 'published' check (status in ('published','hidden')),
  created_at timestamptz not null default now()
);
create index if not exists bulk_order_posts_feed_idx on public.bulk_order_posts(status, created_at desc);
create index if not exists bulk_order_posts_supplier_idx on public.bulk_order_posts(supplier_id, created_at desc);
create table if not exists public.bulk_order_comments (
  id uuid primary key default gen_random_uuid(),
  post_id uuid not null references public.bulk_order_posts(id) on delete cascade,
  author_id uuid not null references auth.users(id) on delete cascade,
  author_name text not null,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  created_at timestamptz not null default now()
);
create index if not exists bulk_order_comments_post_idx on public.bulk_order_comments(post_id, created_at asc);
alter table public.bulk_order_posts enable row level security;
alter table public.bulk_order_comments enable row level security;
drop policy if exists "Public can view published bulk order posts" on public.bulk_order_posts;
create policy "Public can view published bulk order posts" on public.bulk_order_posts for select to anon, authenticated using (status = 'published' or supplier_id = auth.uid());
drop policy if exists "Approved suppliers can create bulk order posts" on public.bulk_order_posts;
create policy "Approved suppliers can create bulk order posts" on public.bulk_order_posts for insert to authenticated with check (supplier_id = auth.uid() and exists (select 1 from public.bulk_supplier_applications a where a.applicant_id = auth.uid() and a.status = 'approved'));
drop policy if exists "Suppliers can update own bulk order posts" on public.bulk_order_posts;
create policy "Suppliers can update own bulk order posts" on public.bulk_order_posts for update to authenticated using (supplier_id = auth.uid()) with check (supplier_id = auth.uid());
drop policy if exists "Suppliers can delete own bulk order posts" on public.bulk_order_posts;
create policy "Suppliers can delete own bulk order posts" on public.bulk_order_posts for delete to authenticated using (supplier_id = auth.uid());
drop policy if exists "Public can read bulk order comments" on public.bulk_order_comments;
create policy "Public can read bulk order comments" on public.bulk_order_comments for select to anon, authenticated using (exists (select 1 from public.bulk_order_posts p where p.id = post_id and p.status = 'published'));
drop policy if exists "Signed-in users can comment on published bulk orders" on public.bulk_order_comments;
create policy "Signed-in users can comment on published bulk orders" on public.bulk_order_comments for insert to authenticated with check (author_id = auth.uid() and exists (select 1 from public.bulk_order_posts p where p.id = post_id and p.status = 'published'));
drop policy if exists "Authors can delete own bulk order comments" on public.bulk_order_comments;
create policy "Authors can delete own bulk order comments" on public.bulk_order_comments for delete to authenticated using (author_id = auth.uid());
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('bulk-order-images','bulk-order-images',true,10485760,array['image/jpeg','image/png','image/webp']) on conflict (id) do update set public=true,file_size_limit=10485760,allowed_mime_types=array['image/jpeg','image/png','image/webp'];
drop policy if exists "Public can view bulk order images" on storage.objects;
create policy "Public can view bulk order images" on storage.objects for select to anon, authenticated using (bucket_id='bulk-order-images');
drop policy if exists "Approved suppliers can upload bulk order images" on storage.objects;
create policy "Approved suppliers can upload bulk order images" on storage.objects for insert to authenticated with check (bucket_id='bulk-order-images' and (storage.foldername(name))[1]=(select auth.uid())::text and exists (select 1 from public.bulk_supplier_applications a where a.applicant_id=auth.uid() and a.status='approved'));
drop policy if exists "Suppliers can delete own bulk order images" on storage.objects;
create policy "Suppliers can delete own bulk order images" on storage.objects for delete to authenticated using (bucket_id='bulk-order-images' and (storage.foldername(name))[1]=(select auth.uid())::text);
\nalter table public.bulk_order_posts add column if not exists supplier_contact_url text;\n