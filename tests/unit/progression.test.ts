import { describe, expect, it } from "vitest";
import { ABILITIES, MODES } from "@shared/rules";
import { RULE_ABILITIES, RULE_MODES, RULE_SECTIONS, SAFETY_RULES } from "@shared/guide";
import { MAX_LEVEL, XP_RULES, gameXp, gameXpParts, groupBadges, levelFor, levelProgress, levelThreshold, rankTitle } from "@shared/progression";

const base = { counted: true, final_status: "active", initial_team: "hunter", outcome: "loss", captures: 0, objectives: 0, extracted: false, survival_seconds: 0 };

describe("barème d'XP", () => {
  it("participation, issue, captures et balises plafonnées", () => {
    expect(gameXp(base)).toBe(50);
    expect(gameXp({ ...base, outcome: "win", captures: 2 })).toBe(50 + 100 + 50);
    expect(gameXp({ ...base, outcome: "draw" })).toBe(80);
    expect(gameXp({ ...base, captures: 99 })).toBe(50 + 10 * XP_RULES.perCapture);
    expect(gameXp({ ...base, objectives: 99 })).toBe(50 + 10 * XP_RULES.perObjective);
  });
  it("survie comptée pour les Fugitifs uniquement, plafonnée", () => {
    expect(gameXp({ ...base, initial_team: "fugitive", survival_seconds: 600 })).toBe(50 + 20);
    expect(gameXp({ ...base, initial_team: "hunter", survival_seconds: 600 })).toBe(50);
    expect(gameXp({ ...base, initial_team: "fugitive", survival_seconds: 1e6 })).toBe(50 + XP_RULES.maxSurvivalXp);
  });
  it("rien pour une partie non comptée ou abandonnée ; total plafonné", () => {
    expect(gameXp({ ...base, counted: false, outcome: "win" })).toBe(0);
    expect(gameXp({ ...base, final_status: "abandoned", outcome: "win" })).toBe(0);
    expect(gameXpParts({ ...base, counted: false })).toEqual([]);
    expect(gameXp({ ...base, initial_team: "fugitive", outcome: "win", captures: 99, objectives: 99, extracted: true, survival_seconds: 1e6 })).toBeLessThanOrEqual(XP_RULES.maxPerGame);
  });
  it("le détail additionne exactement le total (hors plafond)", () => {
    const i = { ...base, initial_team: "fugitive", outcome: "win", objectives: 3, extracted: true, survival_seconds: 900 };
    expect(gameXpParts(i).reduce((n, p) => n + p.xp, 0)).toBe(gameXp(i));
  });
});

describe("niveaux", () => {
  it("seuils 50·l·(l−1), cohérents avec levelFor", () => {
    expect([1, 2, 3, 4, 5].map(levelThreshold)).toEqual([0, 100, 300, 600, 1000]);
    for (let l = 1; l <= MAX_LEVEL; l++) {
      expect(levelFor(levelThreshold(l))).toBe(l);
      if (l > 1) expect(levelFor(levelThreshold(l) - 1)).toBe(l - 1);
    }
    expect(levelFor(-50)).toBe(1);
    expect(levelFor(1e12)).toBe(MAX_LEVEL);
  });
  it("progression dans le niveau", () => {
    expect(levelProgress(150)).toMatchObject({ level: 2, into: 50, span: 200, max: false });
    expect(levelProgress(150).ratio).toBeCloseTo(0.25);
    expect(levelProgress(1e12)).toMatchObject({ level: MAX_LEVEL, span: 0, ratio: 1, max: true });
  });
  it("titres de rang", () => {
    expect(rankTitle(1)).toBe("Recrue");
    expect(rankTitle(3)).toBe("Agent");
    expect(rankTitle(60)).toBe("Légende");
  });
});

describe("insignes à paliers", () => {
  it("regroupe par statistique, trie les paliers, isole les exploits", () => {
    const a = (key: string, metric: string, threshold: number, unlocked: boolean, progress = 0) => ({
      key, name: key, description: "", metric, threshold, progress, unlocked_at: unlocked ? 1 : null,
    });
    const { tracks, feats } = groupBadges([
      a("g10", "games_played", 10, false, 4), a("g1", "games_played", 1, true, 4), a("w1", "wins", 1, false), a("x", "special", 1, true),
    ]);
    expect(tracks.map((t) => t.metric)).toEqual(["games_played", "wins"]);
    expect(tracks[0].tiers.map((t) => t.key)).toEqual(["g1", "g10"]);
    expect(tracks[0]).toMatchObject({ reached: 1, progress: 4 });
    expect(tracks[0].next?.key).toBe("g10");
    expect(feats.map((f) => f.key)).toEqual(["x"]);
  });
});

describe("contenu des règles", () => {
  it("chaque mode disponible et chaque capacité ont une règle rédigée", () => {
    expect(RULE_MODES.map((m) => m.id).sort()).toEqual(MODES.filter((m) => m.available).map((m) => m.id).sort());
    const keys = RULE_ABILITIES.flatMap((t) => t.items.map((i) => i.key)).sort();
    expect(keys).toEqual(Object.keys(ABILITIES).sort());
    for (const s of RULE_SECTIONS) expect(s.lines.length).toBeGreaterThan(0);
    expect(new Set(RULE_SECTIONS.map((s) => s.id)).size).toBe(RULE_SECTIONS.length);
    expect(SAFETY_RULES.length).toBeGreaterThanOrEqual(6);
    expect(SAFETY_RULES.some((r) => r.text.includes("112"))).toBe(true);
  });
});
