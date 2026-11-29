/**
 * Identité visuelle « tactique » (v0.6.0) : fonds presque noirs, lignes fines,
 * angles serrés, un seul accent d'interface (vert néon). Le rouge (Chasseurs)
 * et le cyan (Fugitifs) sont réservés aux équipes ; l'ambre aux alertes.
 * Les noms historiques (abyss, graphite, volt…) sont conservés pour limiter
 * les changements : `volt` est désormais le vert néon.
 */
export const colors = {
  abyss: "#07090A",
  graphite: "#0E1311",
  slate: "#151C19",
  slate2: "#1C2521",
  line: "#22302A",
  ivory: "#E6EEE8",
  fog: "#8A9A92",
  fog2: "#5B6A63",
  volt: "#3DFF8F",
  voltSoft: "rgba(61,255,143,0.12)",
  /** texte posé sur l'accent vert (contraste élevé) */
  onAccent: "#04140A",
  ally: "#7CFFB4",
  hunter: "#FF4D4D",
  fugitive: "#2FD6FF",
  warn: "#FFB547",
  danger: "#FF4D4D",
  /** grille de fond très discrète */
  grid: "rgba(61,255,143,0.04)",
} as const;

export const fonts = {
  regular: "Barlow_400Regular",
  medium: "Barlow_500Medium",
  semibold: "Barlow_600SemiBold",
  /** titres : condensée, majuscules */
  display: "BarlowCondensed_700Bold",
  displayMedium: "BarlowCondensed_600SemiBold",
  /** chiffres, codes, étiquettes techniques */
  instrument: "JetBrainsMono_700Bold",
  mono: "JetBrainsMono_500Medium",
} as const;

export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const;
export const radius = { control: 4, panel: 6, pill: 4 } as const;

export const teamColor = (team: "hunter" | "fugitive" | null | undefined) =>
  team === "hunter" ? colors.hunter : team === "fugitive" ? colors.fugitive : colors.fog;
