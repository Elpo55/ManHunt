/** v1.0.0 (migration 1050) : XP, niveaux, insignes à paliers, règles de sécurité. */
import { describe, expect, it } from "vitest";
import { gameXp, levelFor, type XpInput } from "@shared/progression";
import { SAFETY_RULES_VERSION } from "@shared/guide";
import { place, setupGame, skipPreparation } from "./fixtures";
import { TestDb, expectRpcError } from "./harness";

type Json = Record<string, any>;

describe("parité SQL ↔ TypeScript", () => {
  it("barème d'XP identique (private.game_xp ↔ gameXp)", async () => {
    const db = await TestDb.create();
    let seed = 7;
    const rnd = (n: number) => {
      seed = (seed * 1103515245 + 12345) % 2147483648;
      return seed % n;
    };
    const cases: XpInput[] = [
      { counted: false, final_status: "active", initial_team: "hunter", outcome: "win", captures: 3, objectives: 0, extracted: false, survival_seconds: 0 },
      { counted: true, final_status: "abandoned", initial_team: "fugitive", outcome: "loss", captures: 0, objectives: 4, extracted: true, survival_seconds: 900 },
      { counted: true, final_status: "active", initial_team: "fugitive", outcome: "win", captures: 40, objectives: 40, extracted: true, survival_seconds: 99999 },
    ];
    for (let i = 0; i < 60; i++) {
      cases.push({
        counted: rnd(5) > 0,
        final_status: ["active", "captured", "abandoned"][rnd(3)],
        initial_team: ["hunter", "fugitive"][rnd(2)],
        outcome: ["win", "loss", "draw"][rnd(3)],
        captures: rnd(14),
        objectives: rnd(14),
        extracted: rnd(2) === 1,
        survival_seconds: rnd(4000),
      });
    }
    for (const c of cases) {
      const [r] = await db.sql<{ xp: number }>(`select private.game_xp($1, $2, $3, $4, $5, $6, $7, $8) as xp`, [
        c.counted, c.final_status, c.initial_team, c.outcome, c.captures, c.objectives, c.extracted, c.survival_seconds,
      ]);
      expect(r.xp, JSON.stringify(c)).toBe(gameXp(c));
    }
  });

  it("niveaux identiques (private.level_for ↔ levelFor) et version des règles", async () => {
    const db = await TestDb.create();
    for (const xp of [0, 1, 99, 100, 101, 299, 300, 599, 600, 4499, 4500, 123456, 485100, 9_999_999]) {
      const [r] = await db.sql<{ l: number }>(`select private.level_for($1) as l`, [xp]);
      expect(r.l, String(xp)).toBe(levelFor(xp));
    }
    const [v] = await db.sql<{ v: number }>(`select private.safety_rules_version() as v`);
    expect(v.v).toBe(SAFETY_RULES_VERSION);
  });
});

describe("XP de fin de partie", () => {
  it("attribuée par le serveur, cumulée sur le profil, niveau franchi annoncé, bilan personnel", async () => {
    const f = await setupGame({ hunters: 1, fugitives: 1, config: { capture_radius_m: 15 } });
    await skipPreparation(f);
    const [h] = f.hunters;
    const [fu] = f.fugitives;
    await place(f.db, f.gameId, h, 0, 0, 6);
    await place(f.db, f.gameId, fu, 5, 5);
    await f.db.as(h).rpc("attempt_capture", { p_game: f.gameId });

    const rows = await f.db.sql<Json>(`select * from public.game_statistics where game_id = $1 order by user_id`, [f.gameId]);
    expect(rows).toHaveLength(2);
    for (const st of rows) {
      expect(st.xp).toBe(gameXp(st as unknown as XpInput));
      const [p] = await f.db.sql<Json>(`select xp from public.profiles where id = $1`, [st.user_id]);
      expect(Number(p.xp)).toBe(st.xp);
    }
    const hunterXp = rows.find((r) => r.user_id === h.id)!.xp;
    expect(hunterXp).toBe(50 + 100 + 25);

    // Niveau 2 franchi (100 XP) : événement personnel.
    const ev = await f.db.sql<Json>(`select payload from public.game_events where game_id = $1 and type = 'level_up' and stream = $2`, [f.gameId, `p:${h.id}`]);
    expect(ev[0].payload).toMatchObject({ level: 2, xp: hunterXp });

    const res = await f.db.as(h).rpc<Json>("get_my_game_result", { p_game: f.gameId });
    expect(res).toMatchObject({ xp: hunterXp, total_xp: hunterXp, xp_before: 0, counted: true });
    expect(res.achievements.map((a: Json) => a.key)).toEqual(expect.arrayContaining(["first_game", "first_win", "first_capture"]));
  });

  it("partie interrompue : aucune XP", async () => {
    const f = await setupGame();
    await f.db.as(f.host).rpc("abort_game", { p_game: f.gameId });
    const rows = await f.db.sql<Json>(`select xp from public.game_statistics where game_id = $1`, [f.gameId]);
    expect(rows.every((r) => r.xp === 0)).toBe(true);
    const [p] = await f.db.sql<Json>(`select xp from public.profiles where id = $1`, [f.host.id]);
    expect(Number(p.xp)).toBe(0);
  });

  it("l'XP n'est pas modifiable par le client ; seul le propriétaire la corrige, avec motif journalisé", async () => {
    const db = await TestDb.create();
    const owner = await db.createUser("Owner");
    const p = await db.createUser("Joueur");
    await db.sql(`update public.profiles set role = 'owner' where id = $1`, [owner.id]);
    await expect(db.as(p).query(`update public.profiles set xp = 999999 where id = $1`, [p.id])).rejects.toThrow();
    await expect(db.as(p).query(`update public.game_statistics set xp = 999 where user_id = $1`, [p.id])).rejects.toThrow();
    const r = await db.as(owner).rpc<Json>("admin_correct_stats", { p_user: p.id, p_changes: { xp: 450 }, p_reason: "Partie perdue par le serveur" });
    expect(r).toMatchObject({ before: { xp: 0 }, after: { xp: 450 }, forced: false });
    await expectRpcError(db.as(owner).rpc("admin_correct_stats", { p_user: p.id, p_changes: { xp: -5 }, p_reason: "Négatif" }), "E_INVALID_STATS");
  });

  it("insignes : statistique exposée pour le regroupement par paliers", async () => {
    const db = await TestDb.create();
    const p = await db.createUser("Joueur");
    const list = await db.as(p).rpc<Json[]>("get_my_achievements");
    const games = list.filter((a) => a.metric === "games_played").map((a) => a.threshold);
    expect(games).toEqual([1, 10, 50, 100]);
    expect(list.find((a) => a.key === "extracted")?.metric).toBe("special");
  });
});

describe("règles de sécurité", () => {
  it("acceptation exigée avant de partager sa position ; mauvaise version refusée", async () => {
    const db = await TestDb.create();
    const host = await db.createUser("Hote");
    const newbie = await db.createUser("Nouveau", { acceptSafety: false });
    const { room_id, code } = await db.as(host).rpc<{ room_id: string; code: string }>("create_room", { p_name: "Salon", p_config: {} });
    await db.as(newbie).rpc("join_room", { p_code: code });
    await expectRpcError(db.as(newbie).rpc("set_location_consent", { p_room: room_id, p_consent: true }), "E_SAFETY_RULES");
    // Retirer son consentement reste toujours possible.
    await db.as(newbie).rpc("set_location_consent", { p_room: room_id, p_consent: false });
    await expectRpcError(db.as(newbie).rpc("accept_safety_rules", { p_version: SAFETY_RULES_VERSION + 1 }), "E_SAFETY_RULES");
    const ok = await db.as(newbie).rpc<Json>("accept_safety_rules", { p_version: SAFETY_RULES_VERSION });
    expect(ok.version).toBe(SAFETY_RULES_VERSION);
    const [prof] = await db.sql<Json>(`select safety_version, safety_accepted_at from public.profiles where id = $1`, [newbie.id]);
    expect(prof.safety_version).toBe(SAFETY_RULES_VERSION);
    expect(prof.safety_accepted_at).not.toBeNull();
    await db.as(newbie).rpc("set_location_consent", { p_room: room_id, p_consent: true });
  });
});

describe("contrôle complet des statistiques (propriétaire)", () => {
  async function setup() {
    const db = await TestDb.create();
    const owner = await db.createUser("Owner");
    const admin = await db.createUser("Admin");
    const p = await db.createUser("Joueur");
    await db.sql(`update public.profiles set role = 'owner' where id = $1`, [owner.id]);
    await db.sql(`update public.profiles set role = 'admin' where id = $1`, [admin.id]);
    return { db, owner, admin, p };
  }

  it("fiche joueur : XP et niveau visibles", async () => {
    const { db, owner, p } = await setup();
    await db.as(owner).rpc("admin_correct_stats", { p_user: p.id, p_changes: { xp: 1000 }, p_reason: "Niveau 5 offert" });
    const d = await db.as(owner).rpc<Json>("admin_player_detail", { p_user: p.id });
    expect(d.profile).toMatchObject({ xp: 1000, level: 5 });
  });

  it("valeurs incohérentes : refusées sauf si « forcer », et signalées dans le journal", async () => {
    const { db, owner, admin, p } = await setup();
    await expectRpcError(
      db.as(owner).rpc("admin_correct_stats", { p_user: p.id, p_changes: { wins: 9 }, p_reason: "Incohérent" }),
      "E_INVALID_STATS",
    );
    await expectRpcError(
      db.as(admin).rpc("admin_correct_stats", { p_user: p.id, p_changes: { wins: 9 }, p_reason: "Admin", p_force: true }),
      "E_FORBIDDEN",
    );
    const r = await db.as(owner).rpc<Json>("admin_correct_stats", { p_user: p.id, p_changes: { wins: 9, best_streak: 9 }, p_reason: "Forçage voulu", p_force: true });
    expect(r).toMatchObject({ after: { wins: 9, best_streak: 9 }, forced: true });
    const audit = await db.as(owner).rpc<Json[]>("admin_audit_log", { p_limit: 5 });
    expect(audit[0]).toMatchObject({ action: "correct_stats", reason: "Forçage voulu" });
    expect(audit[0].result.forced).toBe(true);
    // Valeurs négatives ou décimales : toujours refusées, même en forçant.
    await expectRpcError(
      db.as(owner).rpc("admin_correct_stats", { p_user: p.id, p_changes: { xp: -1 }, p_reason: "Négatif", p_force: true }),
      "E_INVALID_STATS",
    );
  });

  it("recalcul depuis l'historique : statistiques, XP et séries", async () => {
    const f = await setupGame({ hunters: 1, fugitives: 1, config: { capture_radius_m: 15 } });
    await skipPreparation(f);
    const [h] = f.hunters;
    const [fu] = f.fugitives;
    await place(f.db, f.gameId, h, 0, 0, 6);
    await place(f.db, f.gameId, fu, 5, 5);
    await f.db.as(h).rpc("attempt_capture", { p_game: f.gameId });
    const owner = await f.db.createUser("Owner");
    await f.db.sql(`update public.profiles set role = 'owner' where id = $1`, [owner.id]);
    const [truth] = await f.db.sql<Json>(`select games_played, wins, captures, xp, win_streak, best_streak from public.profiles where id = $1`, [h.id]);
    await f.db.as(owner).rpc("admin_correct_stats", {
      p_user: h.id, p_changes: { games_played: 40, wins: 40, captures: 99, xp: 99999, win_streak: 40, best_streak: 40 }, p_reason: "Valeurs fausses", p_force: true,
    });
    await expectRpcError(f.db.as(h).rpc("admin_recompute_stats", { p_user: h.id, p_reason: "Pas propriétaire" }), "E_FORBIDDEN");
    const r = await f.db.as(owner).rpc<Json>("admin_recompute_stats", { p_user: h.id, p_reason: "Retour aux vraies valeurs" });
    expect(r.after).toMatchObject({ games_played: 1, wins: 1, captures: 1 });
    const [after] = await f.db.sql<Json>(`select games_played, wins, captures, xp, win_streak, best_streak from public.profiles where id = $1`, [h.id]);
    expect(after).toEqual(truth);
    const audit = await f.db.as(owner).rpc<Json[]>("admin_audit_log", { p_limit: 5 });
    expect(audit[0]).toMatchObject({ action: "recompute_stats", target_id: h.id });
  });
});
