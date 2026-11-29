/**
 * Style cartographique sombre « Nocturne » (schéma OpenMapTiles).
 * Fond très sombre, routes discrètes mais lisibles, bâtiments légèrement
 * contrastés, étiquettes rares. Les couleurs vives sont réservées au jeu.
 */
// Types minimaux : le style est un objet JSON standard MapLibre.
export type StyleSpecification = Record<string, unknown> & { version: 8; layers: Record<string, unknown>[] };
type ExpressionSpecification = unknown[];
import type { MapProvider } from "./provider";

export const BASEMAP_COLORS = {
  // Topographique tactique (v0.6.0) : fond neutre très sombre, parcs et eau
  // nettement distincts, routes lisibles, bâtiments discrets.
  background: "#0a0d0c",
  landuse: "#0c100e",
  park: "#0f1a13",
  water: "#0a1519",
  waterLine: "#12242a",
  building: "#141a17",
  buildingEdge: "#1b2420",
  roadMinor: "#1e2622",
  roadMajor: "#2a3530",
  roadMotorway: "#36443d",
  path: "#18201c",
  rail: "#1c2420",
  label: "#7f8f87",
  labelMinor: "#55625b",
  halo: "#0a0d0c",
} as const;

const FONT = ["Noto Sans Regular"];
const NAME: ExpressionSpecification = ["coalesce", ["get", "name:fr"], ["get", "name:latin"], ["get", "name"]];

function lineWidth(base: number, max: number): ExpressionSpecification {
  return ["interpolate", ["exponential", 1.5], ["zoom"], 12, base, 18, max];
}

export function buildDarkStyle(provider: MapProvider): StyleSpecification {
  return {
    version: 8,
    name: "Nocturne",
    glyphs: provider.glyphsUrl,
    sources: {
      openmaptiles: { type: "vector", url: provider.tilesUrl, attribution: provider.attribution },
    },
    layers: [
      { id: "background", type: "background", paint: { "background-color": BASEMAP_COLORS.background } },
      {
        id: "landuse",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landuse",
        filter: ["in", ["get", "class"], ["literal", ["residential", "commercial", "industrial", "retail"]]],
        paint: { "fill-color": BASEMAP_COLORS.landuse },
      },
      {
        id: "landcover-green",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "landcover",
        filter: ["in", ["get", "class"], ["literal", ["grass", "wood", "farmland"]]],
        paint: { "fill-color": BASEMAP_COLORS.park, "fill-opacity": 0.9 },
      },
      {
        id: "park",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "park",
        paint: { "fill-color": BASEMAP_COLORS.park },
      },
      { id: "water", type: "fill", source: "openmaptiles", "source-layer": "water", paint: { "fill-color": BASEMAP_COLORS.water } },
      {
        id: "waterway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "waterway",
        paint: { "line-color": BASEMAP_COLORS.waterLine, "line-width": lineWidth(0.5, 4) },
      },
      {
        id: "building",
        type: "fill",
        source: "openmaptiles",
        "source-layer": "building",
        minzoom: 13,
        paint: {
          "fill-color": BASEMAP_COLORS.building,
          "fill-outline-color": BASEMAP_COLORS.buildingEdge,
          "fill-opacity": ["interpolate", ["linear"], ["zoom"], 13, 0, 14.5, 1],
        },
      },
      {
        id: "road-path",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        minzoom: 14,
        filter: ["in", ["get", "class"], ["literal", ["path", "track"]]],
        paint: { "line-color": BASEMAP_COLORS.path, "line-width": lineWidth(0.4, 1.6), "line-dasharray": [2, 2] },
      },
      {
        id: "rail",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["rail", "transit"]]],
        paint: { "line-color": BASEMAP_COLORS.rail, "line-width": lineWidth(0.5, 2), "line-dasharray": [3, 3] },
      },
      {
        id: "road-minor",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["minor", "service", "tertiary"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": BASEMAP_COLORS.roadMinor, "line-width": lineWidth(0.5, 9) },
      },
      {
        id: "road-major",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["in", ["get", "class"], ["literal", ["primary", "secondary", "trunk"]]],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": BASEMAP_COLORS.roadMajor, "line-width": lineWidth(0.8, 14) },
      },
      {
        id: "road-motorway",
        type: "line",
        source: "openmaptiles",
        "source-layer": "transportation",
        filter: ["==", ["get", "class"], "motorway"],
        layout: { "line-cap": "round", "line-join": "round" },
        paint: { "line-color": BASEMAP_COLORS.roadMotorway, "line-width": lineWidth(1, 16) },
      },
      {
        id: "road-label",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "transportation_name",
        minzoom: 15,
        layout: {
          "symbol-placement": "line",
          "text-field": NAME,
          "text-font": FONT,
          "text-size": ["interpolate", ["linear"], ["zoom"], 15, 10, 18, 13],
        },
        paint: { "text-color": BASEMAP_COLORS.labelMinor, "text-halo-color": BASEMAP_COLORS.halo, "text-halo-width": 1.2 },
      },
      {
        id: "place-label",
        type: "symbol",
        source: "openmaptiles",
        "source-layer": "place",
        filter: ["in", ["get", "class"], ["literal", ["city", "town", "village", "suburb", "neighbourhood", "quarter"]]],
        layout: {
          "text-field": NAME,
          "text-font": FONT,
          "text-size": ["match", ["get", "class"], ["city", "town"], 14, 11],
          "text-max-width": 8,
        },
        paint: { "text-color": BASEMAP_COLORS.label, "text-halo-color": BASEMAP_COLORS.halo, "text-halo-width": 1.4 },
      },
    ],
  };
}

/** Style effectif : style externe imposé, sinon style sombre intégré. */
export function resolveStyle(provider: MapProvider): string | StyleSpecification {
  return provider.styleUrl ?? buildDarkStyle(provider);
}
