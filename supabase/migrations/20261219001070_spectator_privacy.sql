create or replace function private.my_team(p_game uuid)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select ps.team
    from public.player_states ps
    join public.games g on g.id = ps.game_id
   where ps.game_id = p_game and ps.user_id = auth.uid()
     and (ps.status = 'active' or g.phase = 'finished')
$$;

create or replace function public.get_game_view(p_game uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_view jsonb := private.game_view_base(p_game);
  v_me jsonb := v_view -> 'me';
  v_ext jsonb := private.game_extras(p_game);
  v_spectator boolean := coalesce(v_me ->> 'status', 'active') <> 'active'
                         and coalesce(v_view -> 'game' ->> 'phase', '') <> 'finished';
begin
  if v_spectator then
    v_ext := jsonb_set(v_ext, '{misterx,last}', 'null'::jsonb, false);
    v_view := jsonb_set(v_view, '{game,radar_state}', '{}'::jsonb, false) || jsonb_build_object(
      'allies', '[]'::jsonb,
      'enemies', '[]'::jsonb,
      'reveals', '[]'::jsonb,
      'radar', null,
      'events', coalesce((
        select jsonb_agg(x.e order by x.ord)
          from jsonb_array_elements(v_view -> 'events') with ordinality as x(e, ord)
         where x.e ->> 's' = 'all' or x.e ->> 's' = 'p:' || (v_me ->> 'u')), '[]'::jsonb));
  end if;
  return v_view || jsonb_build_object(
    'team_topic', case when v_spectator then null else private.team_topic(p_game, v_me ->> 'team') end,
    'ext', v_ext);
end;
$$;

revoke execute on function public.get_game_view(uuid) from public, anon;
grant execute on function public.get_game_view(uuid) to authenticated;
