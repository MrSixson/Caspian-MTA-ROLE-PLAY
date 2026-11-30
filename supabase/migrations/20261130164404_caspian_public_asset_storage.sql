-- Storage buckets and policies for the Caspian public brand assets and staff avatars.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values
  ('brand-assets', 'brand-assets', true, 5242880, array['image/png','image/jpeg','image/webp']),
  ('staff-avatars', 'staff-avatars', true, 5242880, array['image/png','image/jpeg','image/webp','image/avif'])
on conflict (id) do update
set public = excluded.public,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Caspian public read brand assets" on storage.objects for select to anon, authenticated using (bucket_id = 'brand-assets');
create policy "Caspian public read staff avatars" on storage.objects for select to anon, authenticated using (bucket_id = 'staff-avatars');

create policy "Caspian admins upload brand assets" on storage.objects for insert to authenticated
with check (bucket_id = 'brand-assets' and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('owner','founder','supervisor','admin')));
create policy "Caspian admins update brand assets" on storage.objects for update to authenticated
using (bucket_id = 'brand-assets' and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('owner','founder','supervisor','admin')))
with check (bucket_id = 'brand-assets' and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('owner','founder','supervisor','admin')));
create policy "Caspian admins delete brand assets" on storage.objects for delete to authenticated
using (bucket_id = 'brand-assets' and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('owner','founder','supervisor','admin')));

create policy "Caspian admins upload staff avatars" on storage.objects for insert to authenticated
with check (bucket_id = 'staff-avatars' and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('owner','founder','supervisor','admin')));
create policy "Caspian admins update staff avatars" on storage.objects for update to authenticated
using (bucket_id = 'staff-avatars' and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('owner','founder','supervisor','admin')))
with check (bucket_id = 'staff-avatars' and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('owner','founder','supervisor','admin')));
create policy "Caspian admins delete staff avatars" on storage.objects for delete to authenticated
using (bucket_id = 'staff-avatars' and exists (select 1 from public.user_roles r where r.user_id = (select auth.uid()) and r.role in ('owner','founder','supervisor','admin')));
