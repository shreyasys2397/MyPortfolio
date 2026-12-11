-- Run ONCE in Supabase > SQL Editor if saving a certificate shows
-- "row-level security" or "permission" errors. RLS stays ON.
-- Admin UID: 2aa0b552-0b15-4d5d-bf1d-d6b2106c0b7d

alter table public.certificates enable row level security;

drop policy if exists "visitors read published" on public.certificates;
drop policy if exists "admin manages certificates" on public.certificates;

create policy "visitors read published" on public.certificates
  for select to anon, authenticated using (is_published = true);

create policy "admin manages certificates" on public.certificates
  for all to authenticated
  using (auth.uid() = '2aa0b552-0b15-4d5d-bf1d-d6b2106c0b7d'::uuid)
  with check (auth.uid() = '2aa0b552-0b15-4d5d-bf1d-d6b2106c0b7d'::uuid);

-- Private storage bucket
insert into storage.buckets (id, name, public)
values ('certificates', 'certificates', false)
on conflict (id) do update set public = false;

drop policy if exists "admin manages certificate files" on storage.objects;
drop policy if exists "visitors view published files" on storage.objects;

create policy "admin manages certificate files" on storage.objects
  for all to authenticated
  using (bucket_id = 'certificates' and auth.uid() = '2aa0b552-0b15-4d5d-bf1d-d6b2106c0b7d'::uuid)
  with check (bucket_id = 'certificates' and auth.uid() = '2aa0b552-0b15-4d5d-bf1d-d6b2106c0b7d'::uuid);

create policy "visitors view published files" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'certificates' and exists (
    select 1 from public.certificates c
    where c.file_path = storage.objects.name and c.is_published = true));
