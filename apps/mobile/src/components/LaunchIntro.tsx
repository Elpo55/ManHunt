/**
 * Animation de lancement (≈ 3 s, une fois par démarrage) : l'emblème se construit,
 * l'aiguille du radar balaie deux tours puis se verrouille sur le chasseur (point
 * rouge), et le nom s'affiche. Référence : assets/brand/launch-animation.svg.
 *
 * L'emblème reprend à l'identique la géométrie de scripts/generate-icons.mjs
 * (unités de 64, tuile de 74,42 unités) : chaque pièce est animée JUSQU'À sa
 * position d'origine, l'image finale est l'icône exacte.
 *
 * Une seule horloge `t` (0 → 3000 ms) pilotée nativement ; les courbes sont
 * échantillonnées en interpolations linéaires (le pilote natif n'exécute pas
 * de fonctions d'accélération). Seul le tracé des anneaux passe par JS.
 * Toucher l'écran passe l'animation ; « Réduire les animations » l'abrège.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import { AccessibilityInfo, Animated, Easing, Pressable, StyleSheet, useWindowDimensions, View } from "react-native";
import Svg, { Circle, Defs, G, Line, Path, Pattern, RadialGradient, Rect, Stop } from "react-native-svg";
import { APP_NAME } from "../lib/env";
import { colors, fonts } from "../theme";

const AnimatedCircle = Animated.createAnimatedComponent(Circle);

const DIM = "#1E6E42";
const TILE = 74.419; // côté de la tuile en unités (64 / 0.86)
const VIEWBOX = `${-TILE / 2} ${-TILE / 2} ${TILE} ${TILE}`;
const DOT = { x: 12.5, y: -12.5 };
const DURATION = 3000;
const TAGLINE = "TRAQUE GRANDEUR NATURE";

// Traînée du balayage : secteurs décroissants derrière l'aiguille (calculés pour r = 22,6).
const TRAIL: [string, number][] = [
  ["M0 0L15.98 -15.98A22.6 22.6 0 0 0 13.91 -17.81Z", 0.38],
  ["M0 0L13.91 -17.81A22.6 22.6 0 0 0 11.64 -19.37Z", 0.28],
  ["M0 0L11.64 -19.37A22.6 22.6 0 0 0 9.19 -20.65Z", 0.2],
  ["M0 0L9.19 -20.65A22.6 22.6 0 0 0 6.61 -21.61Z", 0.14],
  ["M0 0L6.61 -21.61A22.6 22.6 0 0 0 3.92 -22.26Z", 0.1],
  ["M0 0L3.92 -22.26A22.6 22.6 0 0 0 1.18 -22.57Z", 0.07],
  ["M0 0L1.18 -22.57A22.6 22.6 0 0 0 -1.58 -22.54Z", 0.032],
  ["M0 0L-1.58 -22.54A22.6 22.6 0 0 0 -4.31 -22.18Z", 0.018],
  ["M0 0L-4.31 -22.18A22.6 22.6 0 0 0 -6.98 -21.49Z", 0.008],
];

type Seg = { i: number[]; o: number[] };
/** Segment de courbe échantillonné : de `a` à `b` entre t0 et t0 + dur (ms). */
function seg(t0: number, dur: number, a: number, b: number, ease: (x: number) => number = Easing.linear, n = 12): Seg {
  const i: number[] = [];
  const o: number[] = [];
  for (let k = 0; k <= n; k++) {
    i.push(t0 + (dur * k) / n);
    o.push(a + (b - a) * ease(k / n));
  }
  return { i, o };
}
/** Valeur constante jusqu'à `t` (palier). */
const hold = (t: number, v: number): Seg => ({ i: [t], o: [v] });
/** Révélation par paliers (effet machine à écrire). */
function steps(t0: number, dur: number, a: number, b: number, n: number): Seg {
  const i: number[] = [];
  const o: number[] = [];
  for (let k = 0; k <= n; k++) {
    const at = t0 + (dur * k) / n;
    const v = a + ((b - a) * k) / n;
    if (k > 0) { i.push(at); o.push(a + ((b - a) * (k - 1)) / n); }
    i.push(at);
    o.push(v);
  }
  return { i, o };
}

const OUT = Easing.out(Easing.cubic);
const OUT_EXPO = Easing.bezier(0.16, 1, 0.3, 1);
const POP = Easing.bezier(0.34, 1.56, 0.64, 1);

export function LaunchIntro({ onDone }: { onDone: () => void }) {
  const { width, height } = useWindowDimensions();
  const [t] = useState(() => new Animated.Value(0));
  const [draw] = useState(() => new Animated.Value(0));
  const [fade] = useState(() => new Animated.Value(1));
  const finished = useRef(false);
  const [tagW, setTagW] = useState(240);

  const size = Math.min(width * 0.56, 220);
  const u = size / TILE; // pixels par unité
  const cx = width / 2;
  const cy = height * 0.42;

  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    t.stopAnimation();
    Animated.timing(fade, { toValue: 0, duration: 260, easing: Easing.in(Easing.quad), useNativeDriver: true }).start(() => onDone());
  };

  useEffect(() => {
    let alive = true;
    void AccessibilityInfo.isReduceMotionEnabled()
      .catch(() => false)
      .then((reduce) => {
        if (!alive) return;
        if (reduce) {
          t.setValue(DURATION);
          draw.setValue(1);
          setTimeout(() => alive && finish(), 900);
          return;
        }
        Animated.parallel([
          Animated.timing(t, { toValue: DURATION, duration: DURATION, easing: Easing.linear, useNativeDriver: true }),
          Animated.timing(draw, { toValue: 1, duration: 650, delay: 100, easing: Easing.inOut(Easing.cubic), useNativeDriver: false }),
        ]).start(({ finished: ok }) => ok && setTimeout(() => alive && finish(), 250));
      });
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const a = useMemo(() => {
    const at = (...segs: Seg[]) => {
      const inputRange: number[] = [];
      const outputRange: number[] = [];
      for (const s of segs) s.i.forEach((x, k) => {
        if (inputRange.length && x < inputRange[inputRange.length - 1]) return;
        inputRange.push(x);
        outputRange.push(s.o[k]);
      });
      return t.interpolate({ inputRange, outputRange, extrapolate: "clamp" });
    };
    const deg = (...segs: Seg[]) => {
      const v = at(...segs) as unknown as Animated.AnimatedInterpolation<number>;
      return v.interpolate({ inputRange: [-720, 0], outputRange: ["-720deg", "0deg"] });
    };
    const pop = (t0: number, dur: number) => at(hold(t0, 0), seg(t0, dur, 0, 1, POP, 14));
    const pulse = (t0: number, dur: number, s1: number) => ({
      opacity: at(hold(t0, 0), seg(t0, 1, 0, 0.8), seg(t0 + 1, dur, 0.8, 0, OUT), seg(t0 + dur + 1, 1, 0, 0.8), seg(t0 + dur + 2, dur, 0.8, 0, OUT)),
      scale: at(hold(t0, 1), seg(t0, dur, 1, s1, OUT), seg(t0 + dur + 1, 1, s1, 1), seg(t0 + dur + 2, dur, 1, s1, OUT)),
    });
    const ring = (t0: number, dur: number) => ({
      opacity: at(hold(t0, 0), seg(t0, 1, 0, 1), seg(t0 + 1, dur, 1, 0, Easing.bezier(0.1, 0.7, 0.25, 1))),
      scale: at(hold(t0, 1), seg(t0, dur, 1, 2.6, Easing.bezier(0.1, 0.7, 0.25, 1))),
    });
    const tick = (dx: number, dy: number) => ({
      opacity: at(hold(300, 0), seg(300, 200, 0, 1)),
      x: at(hold(300, dx), seg(300, 450, dx, 0, OUT_EXPO)),
      y: at(hold(300, dy), seg(300, 450, dy, 0, OUT_EXPO)),
    });
    const letters = [...APP_NAME.toUpperCase()].map((_, k) => {
      const t0 = 2000 + k * 60;
      return {
        opacity: at(hold(t0, 0), seg(t0, 180, 0, 1, OUT)),
        y: at(hold(t0, 10), seg(t0, 320, 10, 0, OUT_EXPO)),
        green: at(hold(t0 + 150, 1), seg(t0 + 150, 200, 1, 0)),
      };
    });
    return {
      grid: at(seg(0, 600, 0, 1, OUT)),
      brackets: at(hold(450, 0), seg(450, 300, 0, 1, OUT)),
      emblem: at(seg(0, 1100, 0.92, 1, OUT_EXPO, 16)),
      tile: at(seg(0, 250, 0, 1)),
      sweepOpacity: at(hold(300, 0), seg(300, 150, 0, 1)),
      trailOpacity: at(hold(1600, 1), seg(1600, 300, 1, 0)),
      sweep: deg(hold(300, -720), seg(300, 560, -720, -360, Easing.bezier(0.45, 0, 0.85, 0.7), 14), seg(860, 840, -360, 0, Easing.bezier(0.2, 0.6, 0.3, 1), 24)),
      ticks: { n: tick(0, -6 * u), s: tick(0, 6 * u), w: tick(-6 * u, 0), e: tick(6 * u, 0) },
      center: pop(100, 350),
      blip: {
        opacity: at(hold(860, 0), seg(860, 100, 0, 1), seg(960, 400, 1, 0, OUT)),
        scale: at(hold(860, 0.6), seg(860, 500, 0.6, 2, OUT)),
      },
      dot: pop(1700, 400),
      halo: pulse(1750, 650, 3.4),
      core: at(hold(1750, 0), seg(1750, 195, 0, 0.55), seg(1945, 455, 0.55, 0), seg(2400, 195, 0, 0.55), seg(2595, 455, 0.55, 0)),
      rings: [ring(1700, 850), ring(1920, 900)],
      letters,
      rule: at(hold(2350, 0), seg(2350, 450, 0, 1, OUT_EXPO)),
      typed: at(hold(2450, 0), steps(2450, 450, 0, 1, TAGLINE.length)),
    };
  }, [t, u]);

  const outerC = 2 * Math.PI * 24;
  const innerC = 2 * Math.PI * 15;
  const layer = { position: "absolute" as const, left: 0, top: 0, width: size, height: size };
  const disc = (r: number, x: number, y: number) => ({
    position: "absolute" as const,
    left: size / 2 + (x - r) * u,
    top: size / 2 + (y - r) * u,
    width: 2 * r * u,
    height: 2 * r * u,
    borderRadius: r * u,
  });
  const half = size / 2;
  const B = half + 18; // repères d'angle, 18 px autour de la tuile
  const textTop = cy + half + 40;
  const ruleW = Math.min(width - 64, 260);

  return (
    <Animated.View style={[StyleSheet.absoluteFill, { backgroundColor: colors.abyss, opacity: fade, zIndex: 100 }]} accessibilityLabel={`${APP_NAME}, chargement`}>
      <Pressable style={StyleSheet.absoluteFill} onPress={finish} accessibilityRole="button" accessibilityHint="Passer l'animation">
        {/* Grille militaire très discrète + vignettage */}
        <Animated.View style={[StyleSheet.absoluteFill, { opacity: a.grid }]}>
          <Svg width={width} height={height}>
            <Defs>
              <Pattern id="g" width={24} height={24} patternUnits="userSpaceOnUse" x={(cx % 24) - 12} y={(cy % 24) - 12}>
                <Path d="M24 0H0V24" fill="none" stroke={colors.volt} strokeOpacity={0.045} strokeWidth={1} />
              </Pattern>
              <Pattern id="G" width={96} height={96} patternUnits="userSpaceOnUse" x={(cx % 96) - 48} y={(cy % 96) - 48}>
                <Path d="M96 0H0V96" fill="none" stroke={colors.volt} strokeOpacity={0.07} strokeWidth={1} />
              </Pattern>
              <RadialGradient id="v" cx="50%" cy="42%" r="75%">
                <Stop offset="0.5" stopColor={colors.abyss} stopOpacity={0} />
                <Stop offset="1" stopColor={colors.abyss} stopOpacity={0.9} />
              </RadialGradient>
            </Defs>
            <Rect width={width} height={height} fill="url(#g)" />
            <Rect width={width} height={height} fill="url(#G)" />
            <Rect width={width} height={height} fill="url(#v)" />
          </Svg>
        </Animated.View>

        {/* Repères d'angle */}
        <Animated.View style={{ position: "absolute", left: cx - B, top: cy - B, opacity: a.brackets }}>
          <Svg width={2 * B} height={2 * B}>
            <Path
              d={`M1 17V1H17M${2 * B - 1} 17V1H${2 * B - 17}M1 ${2 * B - 17}V${2 * B - 1}H17M${2 * B - 1} ${2 * B - 17}V${2 * B - 1}H${2 * B - 17}`}
              fill="none"
              stroke={colors.volt}
              strokeOpacity={0.35}
              strokeWidth={1.5}
            />
          </Svg>
        </Animated.View>

        {/* Emblème (92 % → 100 %) */}
        <Animated.View style={{ position: "absolute", left: cx - half, top: cy - half, width: size, height: size, transform: [{ scale: a.emblem }] }}>
          <Animated.View style={[layer, { opacity: a.tile }]}>
            <Svg width={size} height={size} viewBox={VIEWBOX}>
              <Rect x={-TILE / 2} y={-TILE / 2} width={TILE} height={TILE} fill={colors.abyss} />
            </Svg>
          </Animated.View>

          <Animated.View style={[layer, { opacity: a.trailOpacity }]}>
            <Animated.View style={[layer, { opacity: a.sweepOpacity, transform: [{ rotate: a.sweep }] }]}>
              <Svg width={size} height={size} viewBox={VIEWBOX}>
                {TRAIL.map(([d, o]) => <Path key={d} d={d} fill={colors.volt} fillOpacity={o} />)}
              </Svg>
            </Animated.View>
          </Animated.View>

          <View style={layer}>
            <Svg width={size} height={size} viewBox={VIEWBOX}>
              <G transform="rotate(-90)">
                <AnimatedCircle
                  r={15}
                  fill="none"
                  stroke={DIM}
                  strokeWidth={1.6}
                  strokeLinecap="round"
                  strokeDasharray={[innerC, innerC]}
                  strokeDashoffset={draw.interpolate({ inputRange: [0, 0.15, 1], outputRange: [innerC, innerC, 0] })}
                  strokeOpacity={draw.interpolate({ inputRange: [0, 0.16, 0.17], outputRange: [0, 0, 1] })}
                />
                <AnimatedCircle
                  r={24}
                  fill="none"
                  stroke={colors.volt}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  strokeDasharray={[outerC, outerC]}
                  strokeDashoffset={draw.interpolate({ inputRange: [0, 1], outputRange: [outerC, 0] })}
                  strokeOpacity={draw.interpolate({ inputRange: [0, 0.01], outputRange: [0, 1], extrapolate: "clamp" })}
                />
              </G>
            </Svg>
          </View>

          <Animated.View style={[layer, { opacity: a.sweepOpacity, transform: [{ rotate: a.sweep }] }]}>
            <Svg width={size} height={size} viewBox={VIEWBOX}>
              <Line x1={0} y1={0} x2={17} y2={-17} stroke={DIM} strokeWidth={1.4} strokeLinecap="round" />
            </Svg>
          </Animated.View>

          {(["n", "s", "w", "e"] as const).map((k) => {
            const tk = a.ticks[k];
            const d = { n: "M0 -31V-19", s: "M0 19V31", w: "M-31 0H-19", e: "M19 0H31" }[k];
            return (
              <Animated.View key={k} style={[layer, { opacity: tk.opacity, transform: [{ translateX: tk.x }, { translateY: tk.y }] }]}>
                <Svg width={size} height={size} viewBox={VIEWBOX}>
                  <Path d={d} stroke={colors.volt} strokeWidth={3} strokeLinecap="round" />
                </Svg>
              </Animated.View>
            );
          })}

          <Animated.View style={[disc(3.2, 0, 0), { backgroundColor: colors.volt, transform: [{ scale: a.center }] }]} />

          {/* Chasseur : écho au premier passage, puis révélation au verrouillage */}
          <Animated.View style={[disc(2.6, DOT.x, DOT.y), { backgroundColor: colors.hunter, opacity: a.blip.opacity, transform: [{ scale: a.blip.scale }] }]} />
          <Animated.View style={[disc(2.6, DOT.x, DOT.y), { borderWidth: 0.8 * u, borderColor: colors.hunter, opacity: a.halo.opacity, transform: [{ scale: a.halo.scale }] }]} />
          <Animated.View style={[disc(5, DOT.x, DOT.y), { backgroundColor: "rgba(255,77,77,0.35)", opacity: a.core }]} />
          <Animated.View style={[disc(2.6, DOT.x, DOT.y), { backgroundColor: colors.hunter, transform: [{ scale: a.dot }] }]} />
        </Animated.View>

        {/* Anneaux radar au verrouillage */}
        {a.rings.map((r, k) => (
          <Animated.View
            key={k}
            pointerEvents="none"
            style={{
              position: "absolute",
              left: cx - 24 * u,
              top: cy - 24 * u,
              width: 48 * u,
              height: 48 * u,
              borderRadius: 24 * u,
              borderWidth: k ? 0.6 : 1.2,
              borderColor: colors.volt,
              opacity: r.opacity,
              transform: [{ scale: r.scale }],
            }}
          />
        ))}

        {/* Nom (titres de l'app : condensée, majuscules) puis étiquette (police technique) */}
        <View style={{ position: "absolute", left: 0, right: 0, top: textTop, alignItems: "center" }}>
          <View style={{ flexDirection: "row", paddingLeft: 6 }}>
            {[...APP_NAME.toUpperCase()].map((c, k) => {
              const l = a.letters[k];
              const style = { fontFamily: fonts.display, fontSize: 46, lineHeight: 50, letterSpacing: 6 };
              return (
                <Animated.View key={k} style={{ opacity: l.opacity, transform: [{ translateY: l.y }] }}>
                  <Animated.Text style={[style, { color: colors.ivory }]}>{c}</Animated.Text>
                  <Animated.Text style={[style, { color: colors.volt, position: "absolute", left: 0, top: 0, opacity: l.green }]}>{c}</Animated.Text>
                </Animated.View>
              );
            })}
          </View>
          <Animated.View style={{ width: ruleW, height: 1, marginTop: 6, backgroundColor: colors.line, transform: [{ scaleX: a.rule }] }}>
            <View style={{ width: 28, height: 1, backgroundColor: colors.volt }} />
          </Animated.View>
          <View style={{ marginTop: 12, overflow: "hidden" }} onLayout={(e) => setTagW(e.nativeEvent.layout.width)}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <View style={{ width: 6, height: 6, backgroundColor: colors.volt }} />
              <Animated.Text style={{ fontFamily: fonts.mono, fontSize: 11, lineHeight: 15, letterSpacing: 2, color: colors.fog }}>{TAGLINE}</Animated.Text>
            </View>
            {/* Cache qui glisse vers la droite : le texte s'écrit lettre par lettre */}
            <Animated.View
              style={{
                position: "absolute", left: 0, top: 0, right: 0, bottom: 0,
                backgroundColor: colors.abyss,
                transform: [{ translateX: a.typed.interpolate({ inputRange: [0, 1], outputRange: [0, tagW] }) }],
              }}
            />
          </View>
        </View>
      </Pressable>
    </Animated.View>
  );
}
