-- =============================================================================
-- 1050 — v1.0.0 : progression (XP, niveaux, insignes à paliers) et acceptation
-- des règles de sécurité. Migration additive : aucune table supprimée, aucune
-- donnée de position touchée.
--
-- Parité : private.game_xp / private.level_for ↔ packages/shared/src/progression.ts,
--          private.safety_rules_version ↔ packages/shared/src/guide.ts
--          (vérifiées par tests/db/progression.test.ts).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Colonnes
-- -----------------------------------------------------------------------------
alter table public.profiles
  add column if not exists xp bigint not null default 0,
  add column if not exists safety_version integer not null default 0,
  add column if not exists safety_accepted_at timestamptz;

alter table public.game_statistics
  add column if not exists xp integer not null default 0;

-- -----------------------------------------------------------------------------
-- Barème et niveaux (fonctions pures)
-- -----------------------------------------------------------------------------
create or replace function private.safety_rules_version()
returns integer language sql immutable set search_path = '' as $$ select 1 $$;

create or replace function private.game_xp(
  p_counted boolean, p_final_status text, p_initial_team text, p_outcome text,
  p_captures integer, p_objectives integer, p_extracted boolean, p_survival integer)
returns integer language sql immutable set search_path = '' as $$
  select case
    when not coalesce(p_counted, false) or p_final_status = 'abandoned' then 0
    else least(600,
        50
      + case p_outcome when 'win' then 100 when 'draw' then 30 else 0 end
      + least(greatest(coalesce(p_captures, 0), 0), 10) * 25
      + least(greatest(coalesce(p_objectives, 0), 0), 10) * 15
      + case when coalesce(p_extracted, false) then 40 else 0 end
      + case when p_initial_team = 'fugitive'
             then least(floor(greatest(coalesce(p_survival, 0), 0) / 30.0)::integer, 60) else 0 end)
  end
$$;

-- Plus grand niveau l (1..99) tel que 50·l·(l−1) ≤ xp.
create or replace function private.level_for(p_xp bigint)
returns integer language sql immutable set search_path = '' as $$
  select coalesce(max(l), 1)
    from generate_series(1, 99) as l
   where 50::bigint * l * (l - 1) <= greatest(coalesce(p_xp, 0), 0)
$$;

-- -----------------------------------------------------------------------------
-- Attribution de l'XP à la fin de partie (à l'insertion des statistiques figées
-- par private.finish_game, sans modifier cette fonction).
-- -----------------------------------------------------------------------------
create or replace function private.game_statistics_set_xp()
returns trigger language plpgsql security definer set search_path = '' as $$
begin
  new.xp := private.game_xp(new.counted, new.final_status, new.initial_team, new.outcome,
                            new.captures, new.objectives, new.extracted, new.survival_seconds);
  return new;
end;
$$;

create or replace function private.game_statistics_award_xp()
returns trigger language plpgsql security definer set search_path = '' as $$
declare
  v_gain integer := new.xp;
  v_before bigint;
  v_after bigint;
begin
  if v_gain <= 0 then return null; end if;
  update public.profiles p set xp = p.xp + v_gain where p.id = new.user_id
  returning p.xp - v_gain, p.xp into v_before, v_after;
  if found and private.level_for(v_after) > private.level_for(v_before) then
    perform private.emit(new.game_id, 'p:' || new.user_id::text, 'level_up',
      jsonb_build_object('level', private.level_for(v_after), 'xp', v_after));
  end if;
  return null;
end;
$$;

drop trigger if exists game_statistics_set_xp on public.game_statistics;
create trigger game_statistics_set_xp before insert on public.game_statistics
  for each row execute function private.game_statistics_set_xp();
drop trigger if exists game_statistics_award_xp on public.game_statistics;
create trigger game_statistics_award_xp after insert on public.game_statistics
  for each row execute function private.game_statistics_award_xp();

-- Rattrapage : XP des parties déjà jouées.
update public.game_statistics st
   set xp = private.game_xp(st.counted, st.final_status, st.initial_team, st.outcome,
                            st.captures, st.objectives, st.extracted, st.survival_seconds)
 where st.xp = 0;
update public.profiles p
   set xp = t.total
  from (select user_id, sum(xp)::bigint as total from public.game_statistics group by user_id) t
 where t.user_id = p.id and p.xp = 0;

-- -----------------------------------------------------------------------------
-- Insignes à paliers (statistiques cumulées existantes) ; noms propres à ManHunt.
-- -----------------------------------------------------------------------------
insert into public.achievements (key, name, description, metric, threshold, sort_order) values
  ('games_50',     'Pilier',           'Terminer 50 parties.',             'games_played',     50,  12),
  ('games_100',    'Centurion',        'Terminer 100 parties.',            'games_played',     100, 13),
  ('wins_25',      'Conquérant',       'Gagner 25 parties.',               'wins',             25,  23),
  ('wins_50',      'Stratège',         'Gagner 50 parties.',               'wins',             50,  24),
  ('streak_5',     'Implacable',       'Gagner 5 parties d''affilée.',     'best_streak',      5,   25),
  ('captures_10',  'Rabatteur',        'Capturer 10 Fugitifs.',            'captures',         10,  32),
  ('captures_100', 'Prédateur',        'Capturer 100 Fugitifs.',           'captures',         100, 33),
  ('first_beacon', 'Premier relevé',   'Atteindre une première balise.',   'objectives_total', 1,   40),
  ('beacons_50',   'Géomètre',         'Atteindre 50 balises.',            'objectives_total', 50,  42)
on conflict (key) do update set name = excluded.name, description = excluded.description, metric = excluded.metric,
  threshold = excluded.threshold, sort_order = excluded.sort_order;

-- Rattrapage des paliers déjà atteints (sans partie associée).
insert into public.player_achievements (user_id, key, unlocked_at, game_id)
select p.id, a.key, now(), null
  from public.profiles p
  join public.achievements a on a.metric <> 'special'
 where case a.metric when 'games_played' then p.games_played when 'wins' then p.wins when 'best_streak' then p.best_streak
                     when 'captures' then p.captures when 'objectives_total' then p.objectives_total else 0 end >= a.threshold
on conflict do nothing;

-- Les insignes exposent leur statistique (regroupement par paliers côté application).
create or replace function public.get_my_achievements()
returns jsonb language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object(
           'key', a.key, 'name', a.name, 'description', a.description, 'threshold', a.threshold, 'metric', a.metric,
           'progress', case a.metric when 'games_played' then p.games_played when 'wins' then p.wins
                         when 'best_streak' then p.best_streak when 'captures' then p.captures
                         when 'objectives_total' then p.objectives_total
                         else case when pa.user_id is not null then 1 else 0 end end,
           'unlocked_at', private.ms(pa.unlocked_at)) order by a.sort_order), '[]'::jsonb)
    from public.achievements a
    join public.profiles p on p.id = auth.uid()
    left join public.player_achievements pa on pa.user_id = p.id and pa.key = a.key;
$$;

-- Bilan personnel d'une partie terminée : XP gagnée, niveau, insignes débloqués.
create or replace function public.get_my_game_result(p_game uuid)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
  v_st public.game_statistics%rowtype;
  v_xp bigint;
begin
  if v_uid is null then perform private.fail('E_NOT_AUTHENTICATED'); end if;
  select * into v_st from public.game_statistics where game_id = p_game and user_id = v_uid;
  if not found then
    if not exists (select 1 from public.games where id = p_game and phase = 'finished') then
      perform private.fail('E_GAME_NOT_FINISHED');
    end if;
    return null;
  end if;
  select xp into v_xp from public.profiles where id = v_uid;
  -- Niveau avant : XP actuelle moins l'XP des parties terminées depuis (celle-ci incluse).
  return jsonb_build_object(
    'xp', v_st.xp,
    'counted', v_st.counted,
    'total_xp', v_xp,
    'xp_before', greatest(0, v_xp - coalesce((select sum(xp) from public.game_statistics
                                               where user_id = v_uid and created_at >= v_st.created_at), 0)),
    'stats', jsonb_build_object('captures', v_st.captures, 'objectives', v_st.objectives, 'extracted', v_st.extracted,
                                'survival_seconds', v_st.survival_seconds, 'distance', v_st.distance,
                                'abilities_used', v_st.abilities_used, 'score', v_st.score, 'outcome', v_st.outcome,
                                'initial_team', v_st.initial_team, 'final_status', v_st.final_status),
    'achievements', coalesce((select jsonb_agg(jsonb_build_object('key', a.key, 'name', a.name, 'description', a.description)
                                               order by a.sort_order)
                                from public.player_achievements pa join public.achievements a on a.key = pa.key
                               where pa.user_id = v_uid and pa.game_id = p_game), '[]'::jsonb));
end;
$$;

-- -----------------------------------------------------------------------------
-- Règles de sécurité : acceptation tracée, exigée avant le partage de position
-- -----------------------------------------------------------------------------
create or replace function public.accept_safety_rules(p_version integer)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then perform private.fail('E_NOT_AUTHENTICATED'); end if;
  perform private.rate_limit('safety', 20, 60000);
  if p_version is distinct from private.safety_rules_version() then perform private.fail('E_SAFETY_RULES'); end if;
  update public.profiles set safety_version = p_version, safety_accepted_at = private.now_() where id = v_uid;
  if not found then perform private.fail('E_USER_NOT_FOUND'); end if;
  return jsonb_build_object('version', p_version, 'accepted_at', private.ms(private.now_()));
end;
$$;

create or replace function public.set_location_consent(p_room uuid, p_consent boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform private.rate_limit('consent', 20, 60000);
  if p_consent and coalesce((select safety_version from public.profiles where id = auth.uid()), 0)
                   < private.safety_rules_version() then
    perform private.fail('E_SAFETY_RULES');
  end if;
  update public.room_members
     set location_consent_at = case when p_consent then private.now_() else null end,
         is_ready = case when p_consent then is_ready else false end
   where room_id = p_room and user_id = auth.uid();
  if not found then perform private.fail('E_NOT_MEMBER'); end if;
  perform private.room_emit(p_room, 'consent_changed');
end;
$$;

-- -----------------------------------------------------------------------------
-- Correction des statistiques (propriétaire) : l'XP devient corrigeable.
-- -----------------------------------------------------------------------------
create or replace function public.admin_correct_stats(p_user uuid, p_changes jsonb, p_reason text)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_reason text := private.clean_reason(p_reason);
  v_old public.profiles%rowtype;
  v_new public.profiles%rowtype;
  k text;
  v_before jsonb := '{}'::jsonb;
  v_after jsonb := '{}'::jsonb;
  v_max numeric;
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

  if v_new.wins + v_new.losses + v_new.draws > v_new.games_played then perform private.fail('E_INVALID_STATS', 'wins+losses+draws>games_played'); end if;
  if v_new.win_streak > v_new.best_streak or v_new.best_streak > v_new.wins then perform private.fail('E_INVALID_STATS', 'streak'); end if;

  foreach k in array v_allowed loop
    if (to_jsonb(v_old) -> k) is distinct from (to_jsonb(v_new) -> k) then
      v_before := v_before || jsonb_build_object(k, to_jsonb(v_old) -> k);
      v_after := v_after || jsonb_build_object(k, to_jsonb(v_new) -> k);
    end if;
  end loop;
  if v_after = '{}'::jsonb then perform private.fail('E_INVALID_STATS', 'no_change'); end if;

  perform private.audit('correct_stats', 'user', p_user::text, v_reason, jsonb_build_object('before', v_before, 'after', v_after));
  insert into public.account_notices (user_id, kind, message, created_at)
  values (p_user, 'correction', 'Vos statistiques ont été corrigées par l''administration : ' || v_reason, private.now_());
  return jsonb_build_object('before', v_before, 'after', v_after);
end;
$$;

-- -----------------------------------------------------------------------------
-- Privilèges
-- -----------------------------------------------------------------------------
revoke execute on function private.safety_rules_version(), private.level_for(bigint),
  private.game_xp(boolean, text, text, text, integer, integer, boolean, integer),
  private.game_statistics_set_xp(), private.game_statistics_award_xp()
  from public, anon, authenticated;

revoke execute on function public.accept_safety_rules(integer), public.get_my_game_result(uuid),
  public.get_my_achievements(), public.set_location_consent(uuid, boolean), public.admin_correct_stats(uuid, jsonb, text)
  from public, anon;
grant execute on function public.accept_safety_rules(integer), public.get_my_game_result(uuid),
  public.get_my_achievements(), public.set_location_consent(uuid, boolean), public.admin_correct_stats(uuid, jsonb, text)
  to authenticated;
