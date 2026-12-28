-- Reopening a repair or a declined store order brings it back exactly as it was.
-- Additive: dashboards that are still open keep working.

-- The step a repair was on when it was picked up or declined.
alter table public.repairs add column if not exists reopen_status text;

create or replace function public.ajd_remember_repair_step()
 returns trigger language plpgsql set search_path = '' as $$
begin
 if new.status in ('picked_up','declined') and old.status in ('pending','in-progress','completed') then
  new.reopen_status := old.status;
 end if;
 return new;
end;
$$;
revoke all on function public.ajd_remember_repair_step() from public, anon, authenticated;

drop trigger if exists ajd_remember_repair_step on public.repairs;
create trigger ajd_remember_repair_step before update of status on public.repairs
 for each row execute function public.ajd_remember_repair_step();

-- A declined order holds no stock, so going back to pending moves none.
-- Its items, answers about availability, notes and saved invoice stay as they are.
create or replace function public.ajd_reopen_store_request(p_request_id uuid)
 returns void language plpgsql security definer set search_path = '' as $$
begin
 if not public.ajd_is_admin() then raise exception 'Admin authorization required'; end if;
 update public.store_purchase_requests set status='pending' where id=p_request_id and status='declined';
 if not found then raise exception 'This request is no longer declined. Refresh and try again.'; end if;
end;
$$;
revoke all on function public.ajd_reopen_store_request(uuid) from public, anon, authenticated;
grant execute on function public.ajd_reopen_store_request(uuid) to authenticated, service_role;
