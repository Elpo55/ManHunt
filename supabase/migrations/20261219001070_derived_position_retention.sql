-- =============================================================================
-- 1070 — Rétention des données de position dérivées
--
-- Problème : la purge à 24 h effaçait les positions brutes et les événements
-- porteurs de position, mais pas leurs copies conservées dans
-- player_states.enemy_view, radar_pulses.payload et ability_usage.result.
-- Ces tables restent lisibles après la partie (RLS) : les positions
-- approximatives des adversaires survivaient donc indéfiniment à la promesse
-- « positions effacées 24 h après la partie ».
--
-- Après cette migration, ces copies sont effacées en même temps que les
-- positions dont elles dérivent.
-- =============================================================================

create or replace function private.cleanup()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_events integer; v_pos_events integer; v_rooms integer; v_games integer; v_positions integer; v_misc integer := 0; v_n integer;
begin
  with stale as (
    select id from public.games where phase <> 'finished' and updated_at < private.now_() - interval '6 hours'
  )
  update public.games g set phase = 'finished', winner = 'draw', end_reason = 'aborted', ended_at = private.now_()
    from stale where g.id = stale.id;
  get diagnostics v_games = row_count;

  delete from private.position_history h using public.games g
   where h.game_id = g.id and g.phase = 'finished' and g.ended_at < private.now_() - interval '24 hours';
  get diagnostics v_positions = row_count;
  delete from private.player_positions p using public.games g
   where p.game_id = g.id and g.phase = 'finished' and g.ended_at < private.now_() - interval '24 hours';

  -- Copies dérivées des positions, lisibles après la partie : même rétention.
  update public.player_states ps set enemy_view = null
    from public.games g
   where ps.game_id = g.id and ps.enemy_view is not null
     and g.phase = 'finished' and g.ended_at < private.now_() - interval '24 hours';
  get diagnostics v_n = row_count; v_misc := v_misc + v_n;
  delete from public.radar_pulses r using public.games g
   where r.game_id = g.id and g.phase = 'finished' and g.ended_at < private.now_() - interval '24 hours';
  get diagnostics v_n = row_count; v_misc := v_misc + v_n;
  delete from public.ability_usage a using public.games g
   where a.game_id = g.id and g.phase = 'finished' and g.ended_at < private.now_() - interval '24 hours';
  get diagnostics v_n = row_count; v_misc := v_misc + v_n;

  delete from public.game_events e using public.games g
   where e.game_id = g.id and g.phase = 'finished' and g.ended_at < private.now_() - interval '24 hours'
     and private.is_positional_event(e.type);
  get diagnostics v_pos_events = row_count;

  delete from public.team_markers m using public.games g
   where m.game_id = g.id and g.phase = 'finished' and g.ended_at < private.now_() - interval '24 hours';
  get diagnostics v_n = row_count; v_misc := v_misc + v_n;
  update public.games set misterx_last = null
   where phase = 'finished' and misterx_last is not null and ended_at < private.now_() - interval '24 hours';
  delete from private.capture_tokens where expires_at < private.now_() - interval '1 hour';
  get diagnostics v_n = row_count; v_misc := v_misc + v_n;
  delete from private.client_errors where created_at < private.now_() - interval '14 days';

  delete from public.game_events e using public.games g
   where e.game_id = g.id and g.phase = 'finished' and g.ended_at < private.now_() - interval '30 days';
  get diagnostics v_events = row_count;

  update public.rooms set status = 'closed'
   where status <> 'closed' and last_activity_at < private.now_() - interval '7 days';
  get diagnostics v_rooms = row_count;
  delete from private.rate_limits where window_start < private.now_() - interval '1 day';
  return jsonb_build_object('games_closed', v_games, 'positions_deleted', v_positions,
                            'events_deleted', v_events + v_pos_events, 'position_events_deleted', v_pos_events,
                            'other_deleted', v_misc, 'rooms_closed', v_rooms);
end;
$$;
