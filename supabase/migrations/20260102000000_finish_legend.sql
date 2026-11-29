-- Serialize concurrent end-of-run submissions and preserve the first accepted legend.
create function public.finish_run_legend(owned_run uuid, owner_id uuid, story text, properties jsonb, monument text)
returns uuid language plpgsql security invoker set search_path = public as $$
declare legend_id uuid;
begin
  perform 1 from public.runs where id = owned_run and player_id = owner_id and status in ('active', 'ended') for update;
  if not found then return null; end if;
  select id into legend_id from public.ghost_legends where run_id = owned_run order by created_at limit 1;
  if legend_id is not null then return legend_id; end if;
  update public.runs set status = 'ended', ended_at = coalesce(ended_at,now()), ending_family = properties ->> 'endingFamily' where id = owned_run;
  insert into public.ghost_legends(run_id,legend_text,tags,monument_type) values (owned_run,story,properties,monument) returning id into legend_id;
  return legend_id;
end;
$$;
revoke all on function public.finish_run_legend(uuid, uuid, text, jsonb, text) from public, anon, authenticated;
grant execute on function public.finish_run_legend(uuid, uuid, text, jsonb, text) to service_role;
