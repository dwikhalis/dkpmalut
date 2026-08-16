begin;

create or replace function public.get_fisheries_length_frequency_chart(
  p_user_id uuid,
  p_filters jsonb default '{}'::jsonb,
  p_bin_width numeric default 1,
  p_measurement text default 'TL'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
set statement_timeout = '5min'
as $$
declare
  v_options jsonb;
  v_series jsonb;
  v_bin_width numeric := greatest(coalesce(p_bin_width, 1), 0.1);
begin
  if not (
    p_user_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1
      from public.datasets
      where kind = 'dashboard'
        and user_id = p_user_id
        and published = 'approved'
    )
  ) then
    raise exception 'dashboard_chart_forbidden' using errcode = '42501';
  end if;

  -- Build every selector in one table pass. The previous implementation ran a
  -- separate distinct scan for each selector before calculating the chart.
  select jsonb_build_object(
    'location', to_jsonb(coalesce(
      array_agg(distinct fishing_ground::text order by fishing_ground::text)
        filter (where nullif(trim(fishing_ground::text), '') is not null
          and (coalesce(p_filters->>'year', '') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
          and (coalesce(p_filters->>'gear', '') = '' or alat_tangkap::text = p_filters->>'gear')
          and (coalesce(p_filters->>'area', '') = '' or fishing_ground::text = p_filters->>'area')
          and (coalesce(p_filters->>'family', '') = '' or family::text = p_filters->>'family')
          and (coalesce(p_filters->>'species', '') = '' or spesies::text = p_filters->>'species')),
      array[]::text[]
    )),
    'year', to_jsonb(coalesce(
      array_agg(distinct extract(year from tanggal::date)::int order by extract(year from tanggal::date)::int)
        filter (where tanggal is not null
          and (coalesce(p_filters->>'location', '') = '' or fishing_ground::text = p_filters->>'location')
          and (coalesce(p_filters->>'gear', '') = '' or alat_tangkap::text = p_filters->>'gear')
          and (coalesce(p_filters->>'area', '') = '' or fishing_ground::text = p_filters->>'area')
          and (coalesce(p_filters->>'family', '') = '' or family::text = p_filters->>'family')
          and (coalesce(p_filters->>'species', '') = '' or spesies::text = p_filters->>'species')),
      array[]::int[]
    )),
    'month', to_jsonb(coalesce(
      array_agg(distinct to_char(tanggal::date, 'MM') order by to_char(tanggal::date, 'MM'))
        filter (where tanggal is not null),
      array[]::text[]
    )),
    'gear', to_jsonb(coalesce(
      array_agg(distinct alat_tangkap::text order by alat_tangkap::text)
        filter (where nullif(trim(alat_tangkap::text), '') is not null
          and (coalesce(p_filters->>'location', '') = '' or fishing_ground::text = p_filters->>'location')
          and (coalesce(p_filters->>'year', '') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
          and (coalesce(p_filters->>'area', '') = '' or fishing_ground::text = p_filters->>'area')
          and (coalesce(p_filters->>'family', '') = '' or family::text = p_filters->>'family')
          and (coalesce(p_filters->>'species', '') = '' or spesies::text = p_filters->>'species')),
      array[]::text[]
    )),
    'area', to_jsonb(coalesce(
      array_agg(distinct fishing_ground::text order by fishing_ground::text)
        filter (where nullif(trim(fishing_ground::text), '') is not null
          and (coalesce(p_filters->>'location', '') = '' or fishing_ground::text = p_filters->>'location')
          and (coalesce(p_filters->>'year', '') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
          and (coalesce(p_filters->>'gear', '') = '' or alat_tangkap::text = p_filters->>'gear')
          and (coalesce(p_filters->>'family', '') = '' or family::text = p_filters->>'family')
          and (coalesce(p_filters->>'species', '') = '' or spesies::text = p_filters->>'species')),
      array[]::text[]
    )),
    'family', to_jsonb(coalesce(
      array_agg(distinct family::text order by family::text)
        filter (where nullif(trim(family::text), '') is not null
          and (coalesce(p_filters->>'location', '') = '' or fishing_ground::text = p_filters->>'location')
          and (coalesce(p_filters->>'year', '') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
          and (coalesce(p_filters->>'gear', '') = '' or alat_tangkap::text = p_filters->>'gear')
          and (coalesce(p_filters->>'area', '') = '' or fishing_ground::text = p_filters->>'area')
          and (coalesce(p_filters->>'species', '') = '' or spesies::text = p_filters->>'species')),
      array[]::text[]
    )),
    'species', to_jsonb(coalesce(
      array_agg(distinct spesies::text order by spesies::text)
        filter (where nullif(trim(spesies::text), '') is not null
          and (coalesce(p_filters->>'location', '') = '' or fishing_ground::text = p_filters->>'location')
          and (coalesce(p_filters->>'year', '') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
          and (coalesce(p_filters->>'gear', '') = '' or alat_tangkap::text = p_filters->>'gear')
          and (coalesce(p_filters->>'area', '') = '' or fishing_ground::text = p_filters->>'area')
          and (coalesce(p_filters->>'family', '') = '' or family::text = p_filters->>'family')),
      array[]::text[]
    ))
  )
  into v_options
  from public.dataset_fish_length
  where user_id = p_user_id
    and nullif(trim(tanggal::text), '') is not null
    and panjang is not null
    and panjang > 0;

  -- Do not aggregate the large measurement table until the user has narrowed
  -- the query with every required filter.
  if coalesce(p_filters->>'_options_only', '') = 'true'
    or coalesce(p_filters->>'location', '') = ''
    or coalesce(p_filters->>'gear', '') = ''
    or coalesce(p_filters->>'family', '') = '' then
    return jsonb_build_object('options', coalesce(v_options, '{}'::jsonb), 'series', '[]'::jsonb);
  end if;

  with filtered as (
    select
      to_char(tanggal::date, 'YYYY-MM') as month_key,
      panjang::numeric as value
    from public.dataset_fish_length
    where user_id = p_user_id
      and tanggal is not null
      and panjang is not null
      and panjang > 0
      and (coalesce(p_filters->>'location', '') = '' or fishing_ground::text = p_filters->>'location')
      and (coalesce(p_filters->>'year', '') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
      and (coalesce(p_filters->>'month', '') = '' or to_char(tanggal::date, 'MM') = p_filters->>'month')
      and (coalesce(p_filters->>'gear', '') = '' or alat_tangkap::text = p_filters->>'gear')
      and (coalesce(p_filters->>'area', '') = '' or fishing_ground::text = p_filters->>'area')
      and (coalesce(p_filters->>'family', '') = '' or family::text = p_filters->>'family')
      and (coalesce(p_filters->>'species', '') = '' or spesies::text = p_filters->>'species')
  ), binned as (
    select
      month_key,
      floor(value / v_bin_width) * v_bin_width as bin_lower,
      count(*) as frequency
    from filtered
    group by month_key, bin_lower
  )
  select coalesce(
    jsonb_agg(
      jsonb_build_object(
        'month', month_key,
        'lower', bin_lower,
        'upper', bin_lower + v_bin_width,
        'frequency', frequency
      ) order by month_key, bin_lower
    ),
    '[]'::jsonb
  )
  into v_series
  from binned;

  return jsonb_build_object(
    'options', coalesce(v_options, '{}'::jsonb),
    'series', v_series
  );
end;
$$;

grant execute on function public.get_fisheries_length_frequency_chart(uuid,jsonb,numeric,text)
  to anon, authenticated;

create or replace function public.get_fisheries_trip_dashboard_chart(
  p_user_id uuid,
  p_tab text,
  p_filters jsonb default '{}'::jsonb,
  p_bin_width numeric default 1,
  p_measurement text default 'TL'
)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
set statement_timeout = '5min'
as $$
declare
  v_options jsonb;
  v_series jsonb;
begin
  if p_tab not in ('cpue', 'totallanding', 'composition') then
    raise exception 'Unsupported trip dashboard tab: %', p_tab;
  end if;
  if not (
    p_user_id = auth.uid()
    or public.is_admin()
    or exists (
      select 1 from public.datasets
      where kind = 'dashboard' and user_id = p_user_id and published = 'approved'
    )
  ) then
    raise exception 'dashboard_chart_forbidden' using errcode = '42501';
  end if;

  select jsonb_build_object(
    'location', to_jsonb(coalesce(array_agg(distinct kode_lokasi::text order by kode_lokasi::text) filter (where nullif(trim(kode_lokasi::text), '') is not null and (coalesce(p_filters->>'year','') = '' or extract(year from tanggal::date)::text = p_filters->>'year') and (coalesce(p_filters->>'gear','') = '' or alat_utama::text = p_filters->>'gear') and (coalesce(p_filters->>'area','') = '' or zonasi::text = p_filters->>'area') and (coalesce(p_filters->>'family','') = '' or family::text = p_filters->>'family') and (coalesce(p_filters->>'species','') = '' or nama_spesies::text = p_filters->>'species')), array[]::text[])),
    'year', to_jsonb(coalesce(array_agg(distinct extract(year from tanggal::date)::int order by extract(year from tanggal::date)::int) filter (where tanggal is not null and (coalesce(p_filters->>'location','') = '' or kode_lokasi::text = p_filters->>'location') and (coalesce(p_filters->>'gear','') = '' or alat_utama::text = p_filters->>'gear') and (coalesce(p_filters->>'area','') = '' or zonasi::text = p_filters->>'area') and (coalesce(p_filters->>'family','') = '' or family::text = p_filters->>'family') and (coalesce(p_filters->>'species','') = '' or nama_spesies::text = p_filters->>'species')), array[]::int[])),
    'month', to_jsonb(coalesce(array_agg(distinct to_char(tanggal::date, 'MM') order by to_char(tanggal::date, 'MM')) filter (where tanggal is not null), array[]::text[])),
    'gear', to_jsonb(coalesce(array_agg(distinct alat_utama::text order by alat_utama::text) filter (where nullif(trim(alat_utama::text), '') is not null and (coalesce(p_filters->>'location','') = '' or kode_lokasi::text = p_filters->>'location') and (coalesce(p_filters->>'year','') = '' or extract(year from tanggal::date)::text = p_filters->>'year') and (coalesce(p_filters->>'area','') = '' or zonasi::text = p_filters->>'area') and (coalesce(p_filters->>'family','') = '' or family::text = p_filters->>'family') and (coalesce(p_filters->>'species','') = '' or nama_spesies::text = p_filters->>'species')), array[]::text[])),
    'area', to_jsonb(coalesce(array_agg(distinct zonasi::text order by zonasi::text) filter (where nullif(trim(zonasi::text), '') is not null and (coalesce(p_filters->>'location','') = '' or kode_lokasi::text = p_filters->>'location') and (coalesce(p_filters->>'year','') = '' or extract(year from tanggal::date)::text = p_filters->>'year') and (coalesce(p_filters->>'gear','') = '' or alat_utama::text = p_filters->>'gear') and (coalesce(p_filters->>'family','') = '' or family::text = p_filters->>'family') and (coalesce(p_filters->>'species','') = '' or nama_spesies::text = p_filters->>'species')), array[]::text[])),
    'family', to_jsonb(coalesce(array_agg(distinct family::text order by family::text) filter (where nullif(trim(family::text), '') is not null and (coalesce(p_filters->>'location','') = '' or kode_lokasi::text = p_filters->>'location') and (coalesce(p_filters->>'year','') = '' or extract(year from tanggal::date)::text = p_filters->>'year') and (coalesce(p_filters->>'gear','') = '' or alat_utama::text = p_filters->>'gear') and (coalesce(p_filters->>'area','') = '' or zonasi::text = p_filters->>'area') and (coalesce(p_filters->>'species','') = '' or nama_spesies::text = p_filters->>'species')), array[]::text[])),
    'species', to_jsonb(coalesce(array_agg(distinct nama_spesies::text order by nama_spesies::text) filter (where nullif(trim(nama_spesies::text), '') is not null and (coalesce(p_filters->>'location','') = '' or kode_lokasi::text = p_filters->>'location') and (coalesce(p_filters->>'gear','') = '' or alat_utama::text = p_filters->>'gear') and (coalesce(p_filters->>'family','') = '' or family::text = p_filters->>'family') and (coalesce(p_filters->>'year','') = '' or extract(year from tanggal::date)::text = p_filters->>'year') and (coalesce(p_filters->>'area','') = '' or zonasi::text = p_filters->>'area')), array[]::text[]))
  ) into v_options
  from public.dataset_fish_trip
  where user_id = p_user_id;

  if coalesce(p_filters->>'_options_only', '') = 'true'
    or coalesce(p_filters->>'location', '') = ''
    or coalesce(p_filters->>'gear', '') = ''
    or coalesce(p_filters->>'family', '') = '' then
    return jsonb_build_object('options', coalesce(v_options, '{}'::jsonb), 'series', '[]'::jsonb);
  end if;

  if p_tab = 'cpue' then
    with filtered as (
      select to_char(tanggal::date, 'YYYY-MM') month_key, trip_id::text trip_key,
        coalesce(nullif(total_tangkapan::text, '')::numeric, 0) catch_kg
      from public.dataset_fish_trip
      where user_id = p_user_id and tanggal is not null
        and kode_lokasi::text = p_filters->>'location'
        and alat_utama::text = p_filters->>'gear'
        and family::text = p_filters->>'family'
        and (coalesce(p_filters->>'year','') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
        and (coalesce(p_filters->>'area','') = '' or zonasi::text = p_filters->>'area')
        and (coalesce(p_filters->>'species','') = '' or nama_spesies::text = p_filters->>'species')
    ), trips as (
      select month_key, trip_key, sum(catch_kg) catch_kg from filtered group by month_key, trip_key
    ), monthly as (
      select month_key, count(*) trip_count, sum(catch_kg) catch_kg,
        sum(catch_kg) / nullif(count(*), 0) cpue from trips group by month_key
    )
    select coalesce(jsonb_agg(jsonb_build_object('month',month_key,'tripCount',trip_count,'catchKg',catch_kg,'cpue',cpue) order by month_key), '[]'::jsonb)
    into v_series from monthly;
  elsif p_tab = 'totallanding' then
    with filtered as (
      select to_char(tanggal::date, 'YYYY-MM') month_key,
        coalesce(nullif(total_tangkapan::text, '')::numeric, 0) catch_kg
      from public.dataset_fish_trip
      where user_id = p_user_id and tanggal is not null
        and kode_lokasi::text = p_filters->>'location'
        and alat_utama::text = p_filters->>'gear'
        and family::text = p_filters->>'family'
        and (coalesce(p_filters->>'year','') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
        and (coalesce(p_filters->>'area','') = '' or zonasi::text = p_filters->>'area')
        and (coalesce(p_filters->>'species','') = '' or nama_spesies::text = p_filters->>'species')
    ), monthly as (
      select month_key, sum(catch_kg) total_kg from filtered group by month_key
    )
    select coalesce(jsonb_agg(jsonb_build_object('month',month_key,'totalKg',total_kg) order by month_key), '[]'::jsonb)
    into v_series from monthly;
  else
    with filtered as (
      select to_char(tanggal::date, 'YYYY-MM') month_key,
        coalesce(nullif(nama_spesies::text, ''), 'Tidak diketahui') species,
        coalesce(nullif(total_tangkapan::text, '')::numeric, 0) catch_kg
      from public.dataset_fish_trip
      where user_id = p_user_id and tanggal is not null
        and kode_lokasi::text = p_filters->>'location'
        and alat_utama::text = p_filters->>'gear'
        and family::text = p_filters->>'family'
        and (coalesce(p_filters->>'year','') = '' or extract(year from tanggal::date)::text = p_filters->>'year')
        and (coalesce(p_filters->>'area','') = '' or zonasi::text = p_filters->>'area')
        and (coalesce(p_filters->>'species','') = '' or nama_spesies::text = p_filters->>'species')
    ), monthly as (
      select month_key, species, sum(catch_kg) total_kg from filtered group by month_key, species
    )
    select coalesce(jsonb_agg(jsonb_build_object('month',month_key,'species',species,'totalKg',total_kg) order by month_key,species), '[]'::jsonb)
    into v_series from monthly;
  end if;

  return jsonb_build_object('options', coalesce(v_options, '{}'::jsonb), 'series', v_series);
end;
$$;

grant execute on function public.get_fisheries_trip_dashboard_chart(uuid,text,jsonb,numeric,text)
  to anon, authenticated;

commit;

notify pgrst, 'reload schema';
