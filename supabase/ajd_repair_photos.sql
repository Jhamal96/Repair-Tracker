-- Photos of a customer's device on a repair ticket. Private: only signed-in administrators can open them.
alter table public.repairs add column if not exists photos text[] not null default '{}';

do $$
begin
 if not exists(select 1 from pg_constraint where conrelid='public.repairs'::regclass and conname='ajd_repair_photo_count') then
  alter table public.repairs add constraint ajd_repair_photo_count check(cardinality(photos)<=10 and array_position(photos,null) is null);
 end if;
end;
$$;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
 values('repair-photos','repair-photos',false,5242880,'{image/jpeg}') on conflict(id) do nothing;

do $$
begin
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='ajd_repair_photos_admin_read') then
  create policy ajd_repair_photos_admin_read on storage.objects for select to authenticated
   using(bucket_id='repair-photos' and (select public.ajd_is_admin()));
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='ajd_repair_photos_admin_add') then
  create policy ajd_repair_photos_admin_add on storage.objects for insert to authenticated
   with check(bucket_id='repair-photos' and (select public.ajd_is_admin()));
 end if;
 if not exists(select 1 from pg_policies where schemaname='storage' and tablename='objects' and policyname='ajd_repair_photos_admin_delete') then
  create policy ajd_repair_photos_admin_delete on storage.objects for delete to authenticated
   using(bucket_id='repair-photos' and (select public.ajd_is_admin()));
 end if;
end;
$$;
