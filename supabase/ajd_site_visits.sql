-- Anonymous page opens on the public customer pages, for the Visitors section of the admin dashboard.
-- Stores a random per-browser id only: no names, IP addresses or full referrer links.
create table public.ajd_site_visits (
 id bigint generated always as identity primary key,
 visited_at timestamptz not null default now(),
 visitor_id uuid not null,
 page text not null check (page in ('store','shop','request','track')),
 source text not null check (source ~ '^[a-z0-9.-]{1,80}$'),
 device text not null check (device in ('phone','tablet','computer'))
);
create index ajd_site_visits_visited_at_idx on public.ajd_site_visits (visited_at);
create index ajd_site_visits_visitor_idx on public.ajd_site_visits (visitor_id, visited_at);
alter table public.ajd_site_visits enable row level security;
revoke all on public.ajd_site_visits from public, anon, authenticated;
grant select on public.ajd_site_visits to authenticated;
create policy "AJD administrators read site visits" on public.ajd_site_visits
 for select to authenticated using ((select public.ajd_is_admin()));

-- The only way in for visitors. Bad input is dropped quietly so it can never disturb a customer page.
create function public.ajd_record_visit(p_visitor uuid, p_page text, p_source text, p_device text)
 returns void language plpgsql security definer set search_path = '' as $$
begin
 if p_visitor is null
  or p_page is null or p_page not in ('store','shop','request','track')
  or p_device is null or p_device not in ('phone','tablet','computer')
  or p_source is null or p_source !~ '^[a-z0-9.-]{1,80}$' then return; end if;
 -- A quick reload of the same page is one open.
 if exists (select 1 from public.ajd_site_visits v where v.visitor_id = p_visitor
   and v.page = p_page and v.visited_at > now() - interval '30 seconds') then return; end if;
 -- Ceiling that keeps a flood of fake opens from filling the database.
 if (select count(*) from public.ajd_site_visits v where v.visited_at > now() - interval '1 hour') >= 3000 then return; end if;
 insert into public.ajd_site_visits (visitor_id, page, source, device)
 values (p_visitor, p_page, p_source, p_device);
end;
$$;
revoke all on function public.ajd_record_visit(uuid,text,text,text) from public, anon, authenticated;
grant execute on function public.ajd_record_visit(uuid,text,text,text) to anon, authenticated;

-- Everything the dashboard shows, in shop time. p_days: 1 (today, by hour), 7, 30 or 90 (by day).
create function public.ajd_visit_stats(p_days integer default 7)
 returns jsonb language plpgsql stable security invoker set search_path = '' as $$
declare
 tz constant text := 'America/New_York';
 today date := (now() at time zone tz)::date;
 first_day date;
 range_start timestamptz;
 prev_start timestamptz;
 prev_end timestamptz;
 result jsonb;
begin
 if (select public.ajd_is_admin()) is not true then
  raise exception 'Administrator access required' using errcode = '42501';
 end if;
 if p_days is null or p_days not in (1,7,30,90) then
  raise exception 'Unsupported range' using errcode = '22023';
 end if;
 first_day := today - (p_days - 1);
 range_start := first_day::timestamp at time zone tz;
 -- Compare with the same stretch of time just before, up to the same time of day.
 prev_start := (first_day - p_days)::timestamp at time zone tz;
 prev_end := ((now() at time zone tz) - make_interval(days => p_days)) at time zone tz;

 with r as materialized (
  select v.visitor_id, v.page, v.source, v.device, v.visited_at at time zone tz as local_at
  from public.ajd_site_visits v where v.visited_at >= range_start
 ), buckets as (
  select g as bucket from generate_series(
   first_day::timestamp,
   case when p_days = 1 then today::timestamp + interval '23 hours' else today::timestamp end,
   case when p_days = 1 then interval '1 hour' else interval '1 day' end) g
 ), series as (
  select b.bucket, count(r.visitor_id) as opens, count(distinct r.visitor_id) as visitors
  from buckets b left join r
   on date_trunc(case when p_days = 1 then 'hour' else 'day' end, r.local_at) = b.bucket
  group by b.bucket
 )
 select jsonb_build_object(
  'days', p_days,
  'opens', (select count(*) from r),
  'visitors', (select count(distinct visitor_id) from r),
  'new_visitors', (select count(*) from (select distinct visitor_id from r) d
    where not exists (select 1 from public.ajd_site_visits o where o.visitor_id = d.visitor_id and o.visited_at < range_start)),
  'previous_opens', (select count(*) from public.ajd_site_visits v where v.visited_at >= prev_start and v.visited_at < prev_end),
  'previous_visitors', (select count(distinct v.visitor_id) from public.ajd_site_visits v where v.visited_at >= prev_start and v.visited_at < prev_end),
  'active_now', (select count(distinct v.visitor_id) from public.ajd_site_visits v where v.visited_at > now() - interval '5 minutes'),
  'first_visit_at', (select min(v.visited_at) from public.ajd_site_visits v),
  'comparable', coalesce((select min(v.visited_at) from public.ajd_site_visits v) <= prev_start, false),
  'series', (select jsonb_agg(jsonb_build_object('at', to_char(bucket,'YYYY-MM-DD"T"HH24:MI'), 'opens', opens, 'visitors', visitors) order by bucket) from series),
  'pages', coalesce((select jsonb_agg(jsonb_build_object('name', page, 'opens', n, 'visitors', u) order by u desc, n desc, page)
    from (select page, count(*) n, count(distinct visitor_id) u from r group by page) p), '[]'::jsonb),
  'sources', coalesce((select jsonb_agg(jsonb_build_object('name', source, 'opens', n, 'visitors', u) order by u desc, n desc, source)
    from (select source, count(*) n, count(distinct visitor_id) u from r where source <> 'internal' group by source order by 3 desc, 2 desc, 1 limit 8) s), '[]'::jsonb),
  'devices', coalesce((select jsonb_agg(jsonb_build_object('name', device, 'opens', n, 'visitors', u) order by u desc, n desc, device)
    from (select device, count(*) n, count(distinct visitor_id) u from r group by device) d), '[]'::jsonb)
 ) into result;
 return result;
end;
$$;
revoke all on function public.ajd_visit_stats(integer) from public, anon, authenticated;
grant execute on function public.ajd_visit_stats(integer) to authenticated;
