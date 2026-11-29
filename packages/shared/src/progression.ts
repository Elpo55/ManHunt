/**
 * Progression : XP par partie, niveaux, insignes à paliers.
 * Le serveur fait autorité (private.game_xp, migration 1050) ; ce module sert à
 * l'affichage et sa parité avec le SQL est vérifiée par tests/db/progression.test.ts.
 */
import type { Team } from "./types";

/** Barème d'XP d'une partie (identique à private.game_xp). */
export const XP_RULES = {
  participation: 50,
  win: 100,
  draw: 30,
  perCapture: 25,
  maxCaptures: 10,
  perObjective: 15,
  maxObjectives: 10,
  extracted: 40,
  /** Fugitif : 1 XP par tranche de 30 s de survie… */
  survivalStepS: 30,
  /** … dans la limite de 60 XP. */
  maxSurvivalXp: 60,
  maxPerGame: 600,
} as const;

export const MAX_LEVEL = 99;

export interface XpInput {
  counted: boolean;
  final_status: string;
  initial_team: Team | string;
  outcome: "win" | "loss" | "draw" | string;
  captures: number;
  objectives: number;
  extracted: boolean;
  survival_seconds: number;
}

export interface XpPart {
  key: "participation" | "outcome" | "captures" | "objectives" | "extracted" | "survival";
  label: string;
  xp: number;
}

/** Détail de l'XP gagnée pendant une partie (vide si la partie ne compte pas ou si le joueur a abandonné). */
export function gameXpParts(i: XpInput): XpPart[] {
  if (!i.counted || i.final_status === "abandoned") return [];
  const R = XP_RULES;
  const parts: XpPart[] = [{ key: "participation", label: "Partie jouée", xp: R.participation }];
  if (i.outcome === "win") parts.push({ key: "outcome", label: "Victoire", xp: R.win });
  else if (i.outcome === "draw") parts.push({ key: "outcome", label: "Égalité", xp: R.draw });
  const caps = Math.min(Math.max(0, i.captures), R.maxCaptures);
  if (caps) parts.push({ key: "captures", label: `Captures (${caps})`, xp: caps * R.perCapture });
  const obj = Math.min(Math.max(0, i.objectives), R.maxObjectives);
  if (obj) parts.push({ key: "objectives", label: `Balises (${obj})`, xp: obj * R.perObjective });
  if (i.extracted) parts.push({ key: "extracted", label: "Extraction réussie", xp: R.extracted });
  if (i.initial_team === "fugitive") {
    const surv = Math.min(Math.floor(Math.max(0, i.survival_seconds) / R.survivalStepS), R.maxSurvivalXp);
    if (surv) parts.push({ key: "survival", label: "Survie", xp: surv });
  }
  return parts;
}

/** XP totale d'une partie, plafonnée. */
export function gameXp(i: XpInput): number {
  return Math.min(
    gameXpParts(i).reduce((n, p) => n + p.xp, 0),
    XP_RULES.maxPerGame,
  );
}

/** XP cumulée nécessaire pour atteindre un niveau (niveau 1 = 0 XP). */
export function levelThreshold(level: number): number {
  const l = Math.min(Math.max(1, Math.floor(level)), MAX_LEVEL);
  return 50 * l * (l - 1);
}

/** Niveau correspondant à une XP cumulée (identique à private.level_for). */
export function levelFor(xp: number): number {
  const x = Math.max(0, Math.floor(xp));
  // Plus grand l tel que 50·l·(l−1) ≤ x.
  const l = Math.floor((1 + Math.sqrt(1 + (4 * x) / 50)) / 2);
  let level = Math.min(Math.max(1, l), MAX_LEVEL);
  while (level < MAX_LEVEL && levelThreshold(level + 1) <= x) level++;
  while (level > 1 && levelThreshold(level) > x) level--;
  return level;
}

export interface LevelProgress {
  level: number;
  xp: number;
  /** XP depuis le début du niveau courant. */
  into: number;
  /** XP nécessaire pour passer au niveau suivant (0 au niveau maximal). */
  span: number;
  /** Avancement dans le niveau, de 0 à 1. */
  ratio: number;
  max: boolean;
}

export function levelProgress(xp: number): LevelProgress {
  const x = Math.max(0, Math.floor(xp));
  const level = levelFor(x);
  const max = level >= MAX_LEVEL;
  const start = levelThreshold(level);
  const span = max ? 0 : levelThreshold(level + 1) - start;
  const into = x - start;
  return { level, xp: x, into, span, ratio: max ? 1 : span ? into / span : 0, max };
}

/** Rang affiché selon le niveau (titres propres à ManHunt). */
export function rankTitle(level: number): string {
  if (level >= 40) return "Légende";
  if (level >= 25) return "Commandant";
  if (level >= 15) return "Aguerri";
  if (level >= 8) return "Opérateur";
  if (level >= 3) return "Agent";
  return "Recrue";
}

// ---------------------------------------------------------------------------
// Insignes à paliers : regroupement des succès d'une même statistique.
// ---------------------------------------------------------------------------
export interface AchievementLike {
  key: string;
  name: string;
  description: string;
  threshold: number;
  progress: number;
  unlocked_at: number | null;
  metric?: string;
}

export interface BadgeTrack {
  metric: string;
  label: string;
  /** Paliers par seuil croissant. */
  tiers: AchievementLike[];
  /** Nombre de paliers atteints. */
  reached: number;
  /** Palier suivant (null si tous atteints). */
  next: AchievementLike | null;
  progress: number;
}

export const BADGE_LABEL: Record<string, string> = {
  games_played: "Parties",
  wins: "Victoires",
  best_streak: "Séries",
  captures: "Captures",
  objectives_total: "Balises",
};

export const TIER_NAME = ["Bronze", "Argent", "Or", "Platine", "Diamant"] as const;

/** Sépare les insignes à paliers (statistiques cumulées) des exploits uniques. */
export function groupBadges(list: AchievementLike[]): { tracks: BadgeTrack[]; feats: AchievementLike[] } {
  const byMetric = new Map<string, AchievementLike[]>();
  const feats: AchievementLike[] = [];
  for (const a of list) {
    if (!a.metric || a.metric === "special") feats.push(a);
    else byMetric.set(a.metric, [...(byMetric.get(a.metric) ?? []), a]);
  }
  const tracks: BadgeTrack[] = [];
  for (const [metric, items] of byMetric) {
    const tiers = [...items].sort((a, b) => a.threshold - b.threshold);
    const reached = tiers.filter((t) => t.unlocked_at).length;
    tracks.push({
      metric,
      label: BADGE_LABEL[metric] ?? metric,
      tiers,
      reached,
      next: tiers.find((t) => !t.unlocked_at) ?? null,
      progress: Math.max(0, ...tiers.map((t) => t.progress)),
    });
  }
  const order = Object.keys(BADGE_LABEL);
  tracks.sort((a, b) => order.indexOf(a.metric) - order.indexOf(b.metric));
  return { tracks, feats };
}
