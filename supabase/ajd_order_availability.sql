-- Lets the shop mark each requested product available or sold out while deciding a store order.
-- Additive: null means nobody has checked the item, and dashboards that are still open keep working.
alter table public.store_purchase_request_items add column if not exists available boolean;
alter table public.store_purchase_requests add column if not exists item_available boolean;

-- p_sold_out: products in this order marked sold out. Null keeps the saved answers.
-- p_in_stock: products the shop confirmed are here although the listing says otherwise.
create or replace function public.ajd_decide_store_request(
 p_request_id uuid, p_status text, p_note text default '',
 p_sold_out uuid[] default null, p_in_stock uuid[] default '{}')
 returns void language plpgsql security definer set search_path = '' as $$
declare
 r public.store_purchase_requests%rowtype;
 stock public.store_items%rowtype;
 line record;
 v_cart boolean;
 v_ok boolean;
 v_confirmed boolean;
 v_held integer;
 v_hold integer;
 v_needed integer;
 v_any boolean := false;
begin
 if not public.ajd_is_admin() then raise exception 'Admin authorization required'; end if;
 if p_status is null or p_status not in ('approved','declined','awaiting_restock') then
  raise exception 'Invalid request status';
 end if;
 select * into r from public.store_purchase_requests where id=p_request_id for update;
 if not found then raise exception 'Purchase request not found'; end if;
 v_cart := exists(select 1 from public.store_purchase_request_items where request_id=r.id);

 -- One stable product order, so two decisions can never wait on each other.
 for line in
  select li.id as line_id, li.item_id, li.item_title, li.quantity, li.available
    from public.store_purchase_request_items li where li.request_id=r.id
  union all
  select null, r.item_id, r.item_title, r.quantity, r.item_available where not v_cart
  order by 2 nulls last
 loop
  if line.item_id is not null then
   select * into stock from public.store_items where id=line.item_id for update;
  end if;
  if line.item_id is null or stock.id is null then
   if p_status='approved' and p_sold_out is null then
    raise exception 'Product % was deleted',line.item_title;
   end if;
   v_ok := false;
  else
   v_ok := case when p_sold_out is null then coalesce(line.available,true)
                else not (line.item_id=any(p_sold_out)) end;
   v_confirmed := v_ok and line.item_id=any(coalesce(p_in_stock,'{}'));
   v_held := case when r.status='approved' and coalesce(line.available,true) then line.quantity else 0 end;
   v_hold := case when p_status='approved' and v_ok then line.quantity else 0 end;

   -- Let go of what this order holds first, then check what is really free.
   if v_held>0 then
    update public.store_items set reserved_quantity=greatest(0,reserved_quantity-v_held)
     where id=line.item_id returning * into stock;
   end if;
   v_needed := stock.reserved_quantity+greatest(v_hold,1);
   if v_confirmed and p_status='approved' and stock.stock_quantity<v_needed then
    -- The count was out of date. Correct it at its source so inventory and store agree.
    perform set_config('ajd.inventory_reason','Confirmed in stock while approving an order',true);
    update public.ajd_parts_inventory set quantity=greatest(quantity,v_needed) where store_item_id=line.item_id;
    update public.store_items set stock_quantity=v_needed,updated_at=now()
     where id=line.item_id and stock_quantity<v_needed;
   end if;
   if v_confirmed then
    update public.store_items set status='available',updated_at=now()
     where id=line.item_id and status='out_of_stock' and stock_quantity>reserved_quantity;
   elsif not v_ok and p_sold_out is not null and line.available is distinct from false
      and stock.stock_quantity-stock.reserved_quantity>=line.quantity then
    -- Newly marked while the listing claims enough: stop selling it. A listing that is merely short
    -- for this order stays up. The count is left alone so a mistake is easy to undo.
    update public.store_items set status='out_of_stock',updated_at=now()
     where id=line.item_id and status='available';
   end if;

   if v_hold>0 then
    select * into stock from public.store_items where id=line.item_id;
    if stock.stock_quantity-stock.reserved_quantity<v_hold
       or (stock.status<>'available' and v_held=0 and not v_confirmed) then
     raise exception 'Not enough available stock for %',line.item_title;
    end if;
    update public.store_items set reserved_quantity=reserved_quantity+v_hold where id=line.item_id;
   end if;
  end if;
  v_any := v_any or v_ok;
  if p_sold_out is not null then
   if v_cart then
    update public.store_purchase_request_items set available=v_ok where id=line.line_id;
   else
    update public.store_purchase_requests set item_available=v_ok where id=r.id;
   end if;
  end if;
 end loop;

 if p_status='approved' and not v_any then
  raise exception 'Every item is marked sold out. Choose Await Restock or Decline.';
 end if;
 update public.store_purchase_requests
  set status=p_status,shop_note=left(coalesce(p_note,''),2000) where id=r.id;
end;
$$;
revoke all on function public.ajd_decide_store_request(uuid,text,text,uuid[],uuid[]) from public, anon, authenticated;
grant execute on function public.ajd_decide_store_request(uuid,text,text,uuid[],uuid[]) to authenticated, service_role;

-- Dashboards opened before this change still call the old name. One set of stock rules serves both.
create or replace function public.admin_update_store_request(p_request_id uuid, p_status text, p_note text default '')
 returns void language sql security definer set search_path = '' as $$
 select public.ajd_decide_store_request(p_request_id,p_status,p_note);
$$;
