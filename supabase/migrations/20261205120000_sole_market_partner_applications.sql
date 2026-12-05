create table if not exists public.sole_market_partner_applications (
  id uuid primary key default gen_random_uuid(),
  organization_name text not null check (char_length(btrim(organization_name)) between 2 and 120),
  partner_type text not null check (partner_type in ('business','brand','community','sponsor')),
  package_name text not null check (package_name in ('Community Partner','Featured Partner','Premium Partner','Official Sponsor')),
  description text not null check (char_length(btrim(description)) between 20 and 1500),
  website_url text,
  facebook_url text,
  instagram_url text,
  contact_person text not null check (char_length(btrim(contact_person)) between 2 and 100),
  email text not null check (char_length(btrim(email)) between 5 and 254),
  contact_number text,
  location text not null check (char_length(btrim(location)) between 2 and 120),
  status text not null default 'pending' check (status in ('pending','approved','rejected','withdrawn')),
  admin_notes text,
  reviewed_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

alter table public.sole_market_partner_applications enable row level security;

drop policy if exists "Public can submit partner applications" on public.sole_market_partner_applications;
create policy "Public can submit partner applications"
on public.sole_market_partner_applications
for insert
to anon, authenticated
with check (status = 'pending' and reviewed_at is null and reviewed_by is null and admin_notes is null);

revoke all on public.sole_market_partner_applications from anon, authenticated;
grant insert (organization_name, partner_type, package_name, description, website_url, facebook_url, instagram_url, contact_person, email, contact_number, location, status)
on public.sole_market_partner_applications to anon, authenticated;
