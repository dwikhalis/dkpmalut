begin;

create or replace function public.enforce_dataset_dashboard_completion()
returns trigger
language plpgsql
set search_path = public
as $$
declare
  v_meta jsonb;
  v_tab text;
  v_stage text;
  v_visual jsonb;
  v_decision_complete boolean;
begin
  if new.kind <> 'dashboard' then
    return new;
  end if;

  v_meta := coalesce(new.column_config, '{}'::jsonb)->'dashboardWorkflow';
  v_visual := coalesce(new.chart_config, '{}'::jsonb);
  v_stage := coalesce(v_meta->>'currentStage', 'selection');

  if v_stage in ('visualization', 'publication') then
    for v_tab in
      select jsonb_array_elements_text(coalesce(v_meta->'selectedTabs', '[]'::jsonb))
    loop
      if coalesce(v_meta->'uploadStatus'->>v_tab, 'pending') <> 'saved' then
        raise exception 'dashboard_upload_incomplete:%', v_tab using errcode = '23514';
      end if;
    end loop;
  end if;

  if v_stage = 'publication' or new.published is not null then
    for v_tab in
      select jsonb_array_elements_text(coalesce(v_meta->'selectedTabs', '[]'::jsonb))
    loop
      if coalesce(v_meta->'visualizationStatus'->>v_tab, 'pending') <> 'saved'
        or coalesce(v_visual->v_tab->>'status', 'pending') <> 'saved' then
        raise exception 'dashboard_visualization_incomplete:%', v_tab using errcode = '23514';
      end if;
    end loop;
  end if;

  if old.published is distinct from new.published
    and new.published is distinct from 'requested' then
    if new.published not in ('approved', 'rejected') then
      raise exception 'dashboard_publication_status_forbidden' using errcode = '42501';
    end if;

    select count(*) = 3 and bool_and(status = new.published)
    into v_decision_complete
    from public.publication_approvals
    where resource_kind = 'dataset'
      and resource_id = new.id;

    if not coalesce(v_decision_complete, false) then
      raise exception 'dashboard_publication_status_forbidden' using errcode = '42501';
    end if;
  end if;

  return new;
end;
$$;

drop trigger if exists enforce_dataset_dashboard_completion on public.datasets;
create trigger enforce_dataset_dashboard_completion
before update on public.datasets
for each row execute function public.enforce_dataset_dashboard_completion();

commit;

notify pgrst, 'reload schema';
