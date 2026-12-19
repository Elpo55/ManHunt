/**
 * Non-régression v0.3.0 (migration 0900) : les événements porteurs de
 * position ne fuient pas après la partie et sont effacés comme les positions.
 */
import { describe, expect, it } from "vitest";
import { report, setupGame, skipPreparation } from "./fixtures";

type Row = { stream: string; type: string; payload: Record<string, unknown> };
const POSITIONAL = ["pos", "enemy_pos", "move", "reveal", "radar", "tracker", "sonar", "vis", "map_effect"];

describe("confidentialité des événements de position", () => {
  it("après la partie, un adversaire ne lit pas les positions de l'autre équipe", async () => {
    const f = await setupGame({ hunters: 2, fugitives: 2 });
    await skipPreparation(f);
    const [h1, h2] = f.hunters;
    const [f1] = f.fugitives;
    await report(f.db, f.gameId, h1, 10, 10);
    await report(f.db, f.gameId, h2, 40, 20);
    await report(f.db, f.gameId, f1, 200, 100);
    const all = await f.db.sql<Row>(`select stream, type, payload from public.game_events where game_id = $1`, [f.gameId]);
    expect(all.some((e) => e.stream === "hunter" && e.type === "pos")).toBe(true);

    await f.db.as(f.host).rpc("abort_game", { p_game: f.gameId });

    const seenByFugitive = await f.db.as(f1).query<Row>(`select stream, type, payload from public.game_events where game_id = $1`, [f.gameId]);
    const leaked = seenByFugitive.filter((e) => e.stream === "hunter" && POSITIONAL.includes(e.type));
    expect(leaked).toHaveLength(0);
    // Les événements sans position restent consultables (résultats, chronologie).
    expect(seenByFugitive.some((e) => e.type === "game_finished")).toBe(true);

    // Un coéquipier garde l'accès aux positions de sa propre équipe (jusqu'à l'effacement).
    const seenByAlly = await f.db.as(h2).query<Row>(`select stream, type from public.game_events where game_id = $1 and type = 'pos'`, [f.gameId]);
    expect(seenByAlly.length).toBeGreaterThan(0);
  });

  it("efface les événements de position 24 h après la partie, garde les autres", async () => {
    const f = await setupGame({ hunters: 1, fugitives: 2 });
    await skipPreparation(f);
    await report(f.db, f.gameId, f.hunters[0], 0, 0);
    await report(f.db, f.gameId, f.fugitives[0], 100, 0);
    await f.db.as(f.host).rpc("abort_game", { p_game: f.gameId });
    const count = async () =>
      (await f.db.sql<{ n: number }>(
        `select count(*)::int as n from public.game_events where game_id = $1 and private.is_positional_event(type)`,
        [f.gameId],
      ))[0].n;
    expect(await count()).toBeGreaterThan(0);
    await f.db.advance(23 * 3600_000);
    await f.db.sql(`select private.cleanup()`);
    expect(await count()).toBeGreaterThan(0);
    await f.db.advance(2 * 3600_000);
    const r = await f.db.sql<{ cleanup: Record<string, number> }>(`select private.cleanup()`);
    expect(r[0].cleanup.position_events_deleted).toBeGreaterThan(0);
    expect(await count()).toBe(0);
    const rest = await f.db.sql(`select 1 from public.game_events where game_id = $1 and type = 'game_finished'`, [f.gameId]);
    expect(rest).toHaveLength(1);
  });

  it("efface les copies dérivées des positions 24 h après la partie", async () => {
    const f = await setupGame({ hunters: 1, fugitives: 1 });
    await skipPreparation(f);
    const [h] = f.hunters;
    const [fu] = f.fugitives;
    const pos = { lat: 48.8556, lng: 2.2986 };
    await f.db.sql(
      `insert into public.radar_pulses (game_id, team, pulse_index, kind, precision, payload, expires_at)
       values ($1, 'hunter', 4242, 'manual', 'zone', $2::jsonb, private.now_())`,
      [f.gameId, JSON.stringify({ contacts: [pos] })],
    );
    await f.db.sql(
      `insert into public.ability_usage (game_id, user_id, team, ability_key, result)
       values ($1, $2, 'hunter', 'scan', $3::jsonb)`,
      [f.gameId, h.id, JSON.stringify({ center: pos })],
    );
    await f.db.sql(`update public.player_states set enemy_view = $2::jsonb where game_id = $1 and user_id = $3`, [
      f.gameId,
      JSON.stringify({ u: h.id, ...pos }),
      h.id,
    ]);
    // Pendant la partie, l'adversaire ne lit pas ces données.
    expect((await f.db.as(fu).query(`select 1 from public.player_states where game_id = $1 and user_id = $2`, [f.gameId, h.id]))).toHaveLength(0);

    await f.db.as(f.host).rpc("abort_game", { p_game: f.gameId });

    const derived = async () => ({
      radar: (await f.db.as(fu).query(`select 1 from public.radar_pulses where game_id = $1`, [f.gameId])).length,
      ability: (await f.db.as(fu).query(`select 1 from public.ability_usage where game_id = $1`, [f.gameId])).length,
      enemyView: (
        await f.db.as(fu).query<{ enemy_view: unknown }>(`select enemy_view from public.player_states where game_id = $1 and user_id = $2`, [
          f.gameId,
          h.id,
        ])
      )[0].enemy_view,
    });
    // Après la partie, ces copies restent lisibles...
    const before = await derived();
    expect(before.radar).toBeGreaterThan(0);
    expect(before.ability).toBeGreaterThan(0);
    expect(before.enemyView).not.toBeNull();

    // ...mais pas au-delà de la fenêtre de 24 h.
    await f.db.advance(23 * 3600_000);
    await f.db.sql(`select private.cleanup()`);
    expect((await derived()).radar).toBeGreaterThan(0);
    await f.db.advance(2 * 3600_000);
    await f.db.sql(`select private.cleanup()`);
    expect(await derived()).toEqual({ radar: 0, ability: 0, enemyView: null });
  });

  it("l'arrêt de sécurité efface aussi les événements de position du joueur", async () => {
    const f = await setupGame({ hunters: 2, fugitives: 1 });
    await skipPreparation(f);
    const [h1] = f.hunters;
    await report(f.db, f.gameId, h1, 10, 10);
    const mine = async () =>
      (await f.db.sql(`select 1 from public.game_events where game_id = $1 and type in ('pos','enemy_pos','move') and payload->>'u' = $2`, [f.gameId, h1.id])).length;
    expect(await mine()).toBeGreaterThan(0);
    await f.db.as(h1).rpc("safety_stop", { p_game: f.gameId });
    expect(await mine()).toBe(0);
  });
});
