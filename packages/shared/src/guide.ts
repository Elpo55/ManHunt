/**
 * Règles du jeu et règles de sécurité affichées dans l'application (contenu propre à ManHunt).
 * SAFETY_RULES_VERSION doit être identique à private.safety_rules_version() (migration 1050) :
 * l'augmenter oblige chaque joueur à relire et accepter les règles avant sa prochaine partie.
 */
import { ABILITIES, MODES } from "./rules";

export const SAFETY_RULES_VERSION = 1;

export interface SafetyRule {
  icon: string;
  title: string;
  text: string;
}

export const SAFETY_RULES: SafetyRule[] = [
  { icon: "eye", title: "Regardez autour de vous", text: "La carte peut attendre : relevez la tête avant de traverser ou de courir." },
  { icon: "user-check", title: "À pied uniquement", text: "Pas de vélo, de trottinette ni de voiture pendant une partie." },
  { icon: "home", title: "Restez dans l'espace public", text: "Jamais de jardin, de cour, de chantier ni de bâtiment privé, même pour vous cacher." },
  { icon: "alert-triangle", title: "Ni voies ferrées ni routes sans trottoir", text: "Traversez aux passages piétons et évitez les zones dangereuses, même si elles sont dans la zone de jeu." },
  { icon: "users", title: "Respectez les passants", text: "Pas de bousculade ni de cachette dans les commerces. Les autres personnes ne jouent pas." },
  { icon: "slash", title: "Aucun contact physique", text: "La capture se fait par proximité, code ou QR. On ne retient jamais quelqu'un." },
  { icon: "moon", title: "Le soir, soyez visible", text: "Vêtements clairs ou lampe, et choisissez une zone éclairée." },
  { icon: "map", title: "Restez dans la zone de jeu", text: "Elle est affichée sur la carte ; votre position n'est partagée que pendant la partie, avec ses seuls participants." },
  { icon: "alert-octagon", title: "Vous pouvez arrêter à tout moment", text: "Le bouton SOS met la partie en pause pour tous ; « Arrêt » vous fait quitter la partie. En cas de danger réel, appelez le 112 : ManHunt n'est pas un service d'urgence." },
];

export interface RuleSection {
  id: string;
  icon: string;
  title: string;
  /** Paragraphes ou puces courtes. */
  lines: string[];
}

export const RULE_SECTIONS: RuleSection[] = [
  {
    id: "principle",
    icon: "crosshair",
    title: "Le principe",
    lines: [
      "Deux camps s'affrontent dans une zone réelle : les Chasseurs doivent capturer les Fugitifs avant la fin du chrono.",
      "Les Fugitifs gagnent s'il reste au moins l'un d'eux en liberté à la fin.",
      "Chaque joueur ne voit les adversaires que de façon approximative, selon les réglages du salon.",
    ],
  },
  {
    id: "phases",
    icon: "clock",
    title: "Déroulement",
    lines: [
      "Salon : l'hôte choisit la zone, le mode et les règles ; chacun accepte le partage de position et se déclare prêt.",
      "Préparation : les Fugitifs se dispersent, les Chasseurs attendent le signal.",
      "Traque : la partie commence, le chronomètre tourne.",
      "Fin : résultats, XP gagnée et débrief pour tous les joueurs.",
    ],
  },
  {
    id: "capture",
    icon: "target",
    title: "Capture",
    lines: [
      "Selon le salon, un Chasseur capture par proximité (bouton « Capturer »), en scannant le QR du Fugitif, ou les deux.",
      "Un Fugitif capturé ne partage plus sa position ; en mode Infection, il rejoint les Chasseurs.",
      "Aucun contact physique : la capture se fait toujours par l'application.",
    ],
  },
  {
    id: "zone",
    icon: "circle",
    title: "Zone de jeu",
    lines: [
      "Restez dans le cercle : hors de la zone, un compte à rebours démarre avant l'élimination.",
      "Les zones interdites dessinées par l'hôte comptent comme « hors zone ».",
      "En mode Royale, la zone se réduit par étapes : un avertissement précède chaque réduction.",
    ],
  },
  {
    id: "objectives",
    icon: "flag",
    title: "Balises et extraction",
    lines: [
      "Si l'hôte en a placé, les balises rapportent des points aux Fugitifs qui les atteignent.",
      "Le point d'extraction s'ouvre en cours de partie : un Fugitif qui l'atteint est à l'abri jusqu'à la fin.",
    ],
  },
  {
    id: "radar",
    icon: "radio",
    title: "Radar et visibilité",
    lines: [
      "Les positions adverses sont floues et peuvent devenir obsolètes : leur âge est toujours indiqué.",
      "Le radar donne périodiquement (ou à la demande, selon le salon) une indication sur les adversaires.",
      "Votre propre position n'est jamais montrée telle quelle à l'autre camp.",
    ],
  },
  {
    id: "team",
    icon: "message-square",
    title: "Équipe",
    lines: [
      "Messages rapides et repères sur la carte (appui long) : visibles uniquement par votre équipe.",
      "Les repères disparaissent seuls après quelques minutes.",
    ],
  },
  {
    id: "safety",
    icon: "shield",
    title: "Sécurité",
    lines: [
      "SOS : met la partie en pause pour tous et alerte tous les joueurs ; elle ne reprend que sur décision explicite.",
      "Arrêt : vous quittez la partie et votre partage de position s'arrête immédiatement.",
      "Vos positions restent privées, sont arrondies avant diffusion et sont effacées 24 h après la partie.",
    ],
  },
];

/** Modes de jeu disponibles, pour l'écran des règles. */
export const RULE_MODES = MODES.filter((m) => m.available).map((m) => ({ id: m.id, title: m.label, text: m.summary }));

/** Capacités par camp, pour l'écran des règles. */
export const RULE_ABILITIES = (["hunter", "fugitive"] as const).map((team) => ({
  team,
  items: Object.values(ABILITIES)
    .filter((a) => a.team === team)
    .map((a) => ({ key: a.key, name: a.name, text: a.short })),
}));
