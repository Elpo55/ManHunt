-- =============================================================================
-- 1070 — Spectateurs : un joueur capturé ou parti ne reçoit plus les données
--        de son équipe en direct.
--
-- Un joueur capturé (ou ayant quitté la partie) est traité comme spectateur :
-- le topic Realtime de son équipe est renouvelé, team_message refuse ses
-- envois, et l'écran de jeu n'affiche que la vue différée (get_spectator_view,
-- « aucune information exploitable en direct »).
--
-- Deux accès restaient ouverts pendant la partie :
--   * get_game_view (security definer) renvoyait les positions des coéquipiers,
--     celles des adversaires déjà révélées, les résultats radar et les
--     événements du flux d'équipe ;
--   * la politique de lecture de game_events (et des autres tables d'équipe)
--     s'appuyait sur private.my_team(), qui ignore le statut du joueur.
--
-- Cette migration ferme les deux. Après la fin de partie, rien ne change : les
-- politiques existantes ouvrent déjà les données de la partie terminée.
-- =============================================================================

-- L'équipe n'est visible que tant que le joueur est actif (ou une fois la
-- partie terminée). Un spectateur garde l'accès à sa propre personne.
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

-- Vue de partie : un spectateur ne reçoit que les événements publics et ceux
-- de son flux personnel. Les positions différées passent par
-- get_spectator_view, jamais par cette RPC.
create or replace function public.get_game_view(p_game uuid)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_view jsonb := private.game_view_base(p_game);
  v_me jsonb := v_view -> 'me';
  v_spectator boolean := coalesce(v_me ->> 'status', 'active') <> 'active'
                         and coalesce(v_view -> 'game' ->> 'phase', '') <> 'finished';
begin
  if v_spectator then
    v_view := v_view || jsonb_build_object(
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
    'ext', private.game_extras(p_game));
end;
$$;

revoke execute on function public.get_game_view(uuid) from public, anon;
grant execute on function public.get_game_view(uuid) to authenticated;
