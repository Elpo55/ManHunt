-- =============================================================================
-- 1060 — v1.1.0 : contrôle complet des statistiques par le propriétaire.
--  - fiche joueur : XP et niveau visibles (et XP par partie) ;
--  - correction : XP/niveau inclus, option « forcer » (valeurs incohérentes
--    acceptées, signalées dans le journal) ;
--  - recalcul complet depuis l'historique des parties.
-- Toujours : propriétaire uniquement, motif obligatoire, journal avant/après,
-- joueur informé. Aucune position, capture ni résultat de partie modifié.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Fiche joueur : XP et niveau
-- -----------------------------------------------------------------------------
create or replace function public.admin_player_detail(p_user uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_p public.profiles%rowtype;
  v_email text;
  v_email_confirmed boolean;
begin
  perform private.require_role('moderator');
  select * into v_p from public.profiles where id = p_user;
  if not found then perform private.fail('E_USER_NOT_FOUND'); end if;
  select u.email, u.email_confirmed_at is not null into v_email, v_email_confirmed from auth.users u where u.id = p_user;
  return jsonb_build_object(
    'profile', jsonb_build_object('id', v_p.id, 'username', v_p.username, 'avatar', v_p.avatar, 'role', v_p.role,
                 'is_guest', v_p.is_guest, 'created_at', private.ms(v_p.created_at),
                 'email_masked', private.mask_email(v_email), 'email_confirmed', coalesce(v_email_confirmed, false),
                 'last_seen_at', private.ms((select max(last_seen_at) from public.room_members where user_id = p_user)),
                 'games_played', v_p.games_played, 'wins', v_p.wins, 'losses', v_p.losses, 'draws', v_p.draws,
                 'captures', v_p.captures, 'times_captured', v_p.times_captured, 'survival_seconds', v_p.survival_seconds,
                 'total_score', v_p.total_score, 'objectives_total', v_p.objectives_total,
                 'win_streak', v_p.win_streak, 'best_streak', v_p.best_streak,
                 'xp', v_p.xp, 'level', private.level_for(v_p.xp),
                 'safety_version', v_p.safety_version, 'safety_accepted_at', private.ms(v_p.safety_accepted_at)),
    'achievements', (select coalesce(jsonb_agg(jsonb_build_object('key', a.key, 'name', a.name, 'description', a.description,
                       'metric', a.metric, 'threshold', a.threshold,
                       'unlocked_at', private.ms(pa.unlocked_at)) order by a.sort_order), '[]'::jsonb)
                       from public.achievements a
                       left join public.player_achievements pa on pa.user_id = p_user and pa.key = a.key),
    'games', (select coalesce(jsonb_agg(jsonb_build_object('game_id', st.game_id, 'mode', g.mode, 'team', st.initial_team,
                       'outcome', st.outcome, 'score', st.score, 'captures', st.captures, 'counted', st.counted, 'xp', st.xp,
                       'at', private.ms(st.created_at)) order by st.created_at desc), '[]'::jsonb)
                from (select * from public.game_statistics where user_id = p_user order by created_at desc limit 30) st
                join public.games g on g.id = st.game_id),
    'sanctions', (select coalesce(jsonb_agg(jsonb_build_object('id', s.id, 'kind', s.kind, 'reason', s.reason,
                       'starts_at', private.ms(s.starts_at), 'ends_at', private.ms(s.ends_at),
                       'by', (select username from public.profiles where id = s.created_by),
                       'revoked_at', private.ms(s.revoked_at), 'revoke_reason', s.revoke_reason) order by s.created_at desc), '[]'::jsonb)
                    from public.sanctions s where s.user_id = p_user),
    'corrections', (select coalesce(jsonb_agg(jsonb_build_object('at', private.ms(a.created_at), 'reason', a.reason,
                       'action', a.action, 'result', a.result, 'by', (select username from public.profiles where id = a.actor_id))
                       order by a.id desc), '[]'::jsonb)
                      from public.admin_audit a
                     where a.target_type = 'user' and a.target_id = p_user::text
                       and a.action in ('correct_stats', 'set_achievement', 'recompute_stats')),
    'reports_against', (select count(*) from public.reports where target_user_id = p_user),
    'reports_open', (select count(*) from public.reports where target_user_id = p_user and status <> 'closed')
  );
end;
$$;

-- -----------------------------------------------------------------------------
-- Correction : option « forcer » (la signature change : l'ancienne est retirée)
-- -----------------------------------------------------------------------------
drop function if exists public.admin_correct_stats(uuid, jsonb, text);

create or replace function public.admin_correct_stats(p_user uuid, p_changes jsonb, p_reason text, p_force boolean default false)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := private.clean_reason(p_reason);
  v_force boolean := coalesce(p_force, false);
  v_old public.profiles%rowtype;
  v_new public.profiles%rowtype;
  k text;
  v_before jsonb := '{}'::jsonb;
  v_after jsonb := '{}'::jsonb;
  v_max numeric;
  v_incoherent boolean;
  v_allowed constant text[] := array['games_played', 'wins', 'losses', 'draws', 'captures', 'times_captured',
                                     'survival_seconds', 'total_score', 'objectives_total', 'win_streak', 'best_streak', 'xp'];
begin
  perform private.require_role('owner');
  perform private.rate_limit('admin_action', 30, 60000);
  if p_changes is null or jsonb_typeof(p_changes) <> 'object' or p_changes = '{}'::jsonb then perform private.fail('E_INVALID_STATS'); end if;
  for k in select jsonb_object_keys(p_changes) loop
    if not (k = any (v_allowed)) then perform private.fail('E_INVALID_STATS', k); end if;
    v_max := case when k in ('survival_seconds', 'total_score', 'xp') then 1e9 else 1e6 end;
    if not private.is_num(p_changes -> k) or (p_changes ->> k)::numeric <> trunc((p_changes ->> k)::numeric)
       or (p_changes ->> k)::numeric < 0 or (p_changes ->> k)::numeric > v_max then
      perform private.fail('E_INVALID_STATS', k);
    end if;
  end loop;

  select * into v_old from public.profiles where id = p_user for update;
  if not found then perform private.fail('E_USER_NOT_FOUND'); end if;
  update public.profiles p set
    games_played     = coalesce((p_changes ->> 'games_played')::integer, p.games_played),
    wins             = coalesce((p_changes ->> 'wins')::integer, p.wins),
    losses           = coalesce((p_changes ->> 'losses')::integer, p.losses),
    draws            = coalesce((p_changes ->> 'draws')::integer, p.draws),
    captures         = coalesce((p_changes ->> 'captures')::integer, p.captures),
    times_captured   = coalesce((p_changes ->> 'times_captured')::integer, p.times_captured),
    survival_seconds = coalesce((p_changes ->> 'survival_seconds')::bigint, p.survival_seconds),
    total_score      = coalesce((p_changes ->> 'total_score')::bigint, p.total_score),
    objectives_total = coalesce((p_changes ->> 'objectives_total')::integer, p.objectives_total),
    win_streak       = coalesce((p_changes ->> 'win_streak')::integer, p.win_streak),
    best_streak      = coalesce((p_changes ->> 'best_streak')::integer, p.best_streak),
    xp               = coalesce((p_changes ->> 'xp')::bigint, p.xp)
   where p.id = p_user
   returning * into v_new;

  -- Cohérence : victoires + défaites + nuls ≤ parties ; série en cours ≤ meilleure série ≤ victoires.
  v_incoherent := v_new.wins + v_new.losses + v_new.draws > v_new.games_played
                  or v_new.win_streak > v_new.best_streak or v_new.best_streak > v_new.wins;
  if v_incoherent and not v_force then perform private.fail('E_INVALID_STATS', 'incoherent'); end if;

  foreach k in array v_allowed loop
    if (to_jsonb(v_old) -> k) is distinct from (to_jsonb(v_new) -> k) then
      v_before := v_before || jsonb_build_object(k, to_jsonb(v_old) -> k);
      v_after := v_after || jsonb_build_object(k, to_jsonb(v_new) -> k);
    end if;
  end loop;
  if v_after = '{}'::jsonb then perform private.fail('E_INVALID_STATS', 'no_change'); end if;

  perform private.audit('correct_stats', 'user', p_user::text, v_reason,
    jsonb_build_object('before', v_before, 'after', v_after, 'forced', v_force and v_incoherent));
  insert into public.account_notices (user_id, kind, message, created_at)
  values (p_user, 'correction', 'Vos statistiques ont été corrigées par l''administration : ' || v_reason, private.now_());
  return jsonb_build_object('before', v_before, 'after', v_after, 'forced', v_force and v_incoherent);
end;
$$;

-- -----------------------------------------------------------------------------
-- Recalcul complet depuis l'historique des parties terminées et comptées
-- -----------------------------------------------------------------------------
create or replace function public.admin_recompute_stats(p_user uuid, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := private.clean_reason(p_reason);
  v_old public.profiles%rowtype;
  v_new public.profiles%rowtype;
  v_cur integer := 0;
  v_best integer := 0;
  r record;
  k text;
  v_before jsonb := '{}'::jsonb;
  v_after jsonb := '{}'::jsonb;
  v_keys constant text[] := array['games_played', 'wins', 'losses', 'draws', 'captures', 'times_captured',
                                  'survival_seconds', 'total_score', 'objectives_total', 'win_streak', 'best_streak', 'xp'];
begin
  perform private.require_role('owner');
  perform private.rate_limit('admin_action', 30, 60000);
  select * into v_old from public.profiles where id = p_user for update;
  if not found then perform private.fail('E_USER_NOT_FOUND'); end if;

  -- Séries : même règle que la fin de partie (victoire +1, égalité inchangée, défaite 0).
  for r in select outcome from public.game_statistics where user_id = p_user and counted order by created_at loop
    v_cur := case when r.outcome = 'win' then v_cur + 1 when r.outcome = 'draw' then v_cur else 0 end;
    v_best := greatest(v_best, v_cur);
  end loop;

  update public.profiles p set
    games_played     = t.games,
    wins             = t.wins,
    losses           = t.losses,
    draws            = t.draws,
    captures         = t.captures,
    times_captured   = t.captured,
    survival_seconds = t.survival,
    total_score      = t.score,
    objectives_total = t.objectives,
    xp               = t.xp,
    win_streak       = v_cur,
    best_streak      = v_best
  from (
    select count(*)::integer as games,
           count(*) filter (where outcome = 'win')::integer as wins,
           count(*) filter (where outcome = 'loss')::integer as losses,
           count(*) filter (where outcome = 'draw')::integer as draws,
           coalesce(sum(captures), 0)::integer as captures,
           count(*) filter (where final_status = 'captured' or (initial_team = 'fugitive' and team = 'hunter'))::integer as captured,
           coalesce(sum(survival_seconds), 0)::bigint as survival,
           coalesce(sum(score), 0)::bigint as score,
           coalesce(sum(objectives), 0)::integer as objectives,
           coalesce(sum(xp), 0)::bigint as xp
      from public.game_statistics
     where user_id = p_user and counted
  ) t
  where p.id = p_user
  returning p.* into v_new;

  foreach k in array v_keys loop
    if (to_jsonb(v_old) -> k) is distinct from (to_jsonb(v_new) -> k) then
      v_before := v_before || jsonb_build_object(k, to_jsonb(v_old) -> k);
      v_after := v_after || jsonb_build_object(k, to_jsonb(v_new) -> k);
    end if;
  end loop;

  perform private.audit('recompute_stats', 'user', p_user::text, v_reason, jsonb_build_object('before', v_before, 'after', v_after));
  if v_after <> '{}'::jsonb then
    insert into public.account_notices (user_id, kind, message, created_at)
    values (p_user, 'correction', 'Vos statistiques ont été recalculées par l''administration : ' || v_reason, private.now_());
  end if;
  return jsonb_build_object('before', v_before, 'after', v_after);
end;
$$;

revoke execute on function public.admin_player_detail(uuid), public.admin_correct_stats(uuid, jsonb, text, boolean),
  public.admin_recompute_stats(uuid, text)
  from public, anon;
grant execute on function public.admin_player_detail(uuid), public.admin_correct_stats(uuid, jsonb, text, boolean),
  public.admin_recompute_stats(uuid, text)
  to authenticated;
