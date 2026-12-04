-- =====================================================================
-- EduOS AI — Migration 0019: Storage Bucket Configuration
-- =====================================================================

-- 1. Create the bucket
insert into storage.buckets (id, name, public)
values ('eduos_documents', 'eduos_documents', true)
on conflict (id) do nothing;

-- 2. Storage Policies
-- We allow authenticated users to read everything in the public bucket
create policy "Public access for authenticated users" 
on storage.objects for select 
to authenticated 
using (bucket_id = 'eduos_documents');

-- We allow authenticated users to upload files
create policy "Authenticated users can upload" 
on storage.objects for insert 
to authenticated 
with check (bucket_id = 'eduos_documents');

-- We allow users to update/delete their own uploads (if needed)
create policy "Users can update their uploads"
on storage.objects for update
to authenticated
using (bucket_id = 'eduos_documents' and auth.uid() = owner);

create policy "Users can delete their uploads"
on storage.objects for delete
to authenticated
using (bucket_id = 'eduos_documents' and auth.uid() = owner);
