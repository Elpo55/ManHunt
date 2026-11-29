/**
 * Design system mobile. Règles : cibles tactiles >= 44 pt, contrastes élevés,
 * une seule couleur d'accent, couleurs d'équipe réservées à l'information.
 */
import { Feather } from "@expo/vector-icons";
import { parseAvatar } from "@traque/shared";
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ComponentRef, type ComponentProps, type ReactNode } from "react";
import {
  AccessibilityInfo,
  ActivityIndicator,
  Animated,
  BackHandler,
  Easing,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  useWindowDimensions,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  type StyleProp,
  type TextInputProps,
  type TextStyle,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { KeyboardScrollContext, useKeyboardHeight, useKeyboardScroll } from "../lib/keyboard";
import { colors, fonts, radius, space, teamColor } from "../theme";

export type IconName = ComponentProps<typeof Feather>["name"];

// ---------------------------------------------------------------------------
// Texte
// ---------------------------------------------------------------------------
type TVariant = "title" | "heading" | "body" | "small" | "caption" | "label" | "num" | "numLarge";
const T_STYLES: Record<TVariant, TextStyle> = {
  title: { fontFamily: fonts.display, fontSize: 32, lineHeight: 34, color: colors.ivory, letterSpacing: 1, textTransform: "uppercase" },
  heading: { fontFamily: fonts.display, fontSize: 20, lineHeight: 24, color: colors.ivory, letterSpacing: 0.6, textTransform: "uppercase" },
  body: { fontFamily: fonts.regular, fontSize: 16, lineHeight: 23, color: colors.ivory },
  small: { fontFamily: fonts.regular, fontSize: 14, lineHeight: 20, color: colors.fog },
  caption: { fontFamily: fonts.medium, fontSize: 12, lineHeight: 16, color: colors.fog },
  /** étiquette technique (sections, statuts) */
  label: { fontFamily: fonts.mono, fontSize: 11, lineHeight: 15, color: colors.fog, letterSpacing: 2, textTransform: "uppercase" },
  num: { fontFamily: fonts.instrument, fontSize: 20, color: colors.ivory, fontVariant: ["tabular-nums"] },
  numLarge: { fontFamily: fonts.instrument, fontSize: 34, color: colors.ivory, fontVariant: ["tabular-nums"], letterSpacing: 1 },
};

export function T({
  v = "body",
  style,
  children,
  numberOfLines,
  color,
}: {
  v?: TVariant;
  style?: StyleProp<TextStyle>;
  children: ReactNode;
  numberOfLines?: number;
  color?: string;
}) {
  return (
    <Text style={[T_STYLES[v], color ? { color } : null, style]} numberOfLines={numberOfLines} maxFontSizeMultiplier={1.4}>
      {children}
    </Text>
  );
}

// ---------------------------------------------------------------------------
// Écran
// ---------------------------------------------------------------------------
export function Screen({ children, scroll = true, padded = true }: { children: ReactNode; scroll?: boolean; padded?: boolean }) {
  const content = <View style={[padded && { padding: space.lg, gap: space.lg }, !scroll && { flex: 1 }]}>{children}</View>;
  const kb = useKeyboardHeight();
  const { height: winH } = useWindowDimensions();
  const ref = useRef<ComponentRef<typeof ScrollView>>(null);
  const offset = useRef(0);
  const kbRef = useRef(0);
  // Fait défiler la page pour que le champ actif reste au-dessus du clavier.
  const ensureVisible = useCallback(() => {
    setTimeout(() => {
      const input = TextInput.State.currentlyFocusedInput();
      if (!input || !kbRef.current) return;
      input.measureInWindow((_x, y, _w, h) => {
        const limit = winH - kbRef.current - space.xl;
        if (y + h > limit) ref.current?.scrollTo({ y: offset.current + (y + h - limit), animated: true });
      });
    }, 80);
  }, [winH]);
  useEffect(() => {
    kbRef.current = kb;
    if (kb) ensureVisible();
  }, [kb, ensureVisible]);
  const ctx = useMemo(() => ({ ensureVisible }), [ensureVisible]);
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.abyss }} edges={["bottom", "left", "right"]}>
      {scroll ? (
        <KeyboardScrollContext.Provider value={ctx}>
          <ScrollView
            ref={ref}
            contentContainerStyle={{ paddingBottom: space.xxl + kb }}
            keyboardShouldPersistTaps="handled"
            scrollEventThrottle={64}
            onScroll={(e: NativeSyntheticEvent<NativeScrollEvent>) => {
              offset.current = e.nativeEvent.contentOffset.y;
            }}
          >
            {content}
          </ScrollView>
        </KeyboardScrollContext.Provider>
      ) : (
        <View style={{ flex: 1, paddingBottom: kb }}>{content}</View>
      )}
    </SafeAreaView>
  );
}

export function Panel({ children, style }: { children: ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.panel, style]}>{children}</View>;
}

export function SectionTitle({ children, right }: { children: ReactNode; right?: ReactNode }) {
  return (
    <View style={s.rowBetween}>
      <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm, flex: 1 }}>
        <T v="label">{children}</T>
        <View style={{ flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />
      </View>
      {right}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Boutons
// ---------------------------------------------------------------------------
type BVariant = "primary" | "secondary" | "ghost" | "danger" | "hunter";
export function Button({
  label,
  onPress,
  variant = "primary",
  icon,
  disabled,
  loading,
  small,
  style,
  accessibilityHint,
}: {
  label: string;
  onPress: () => void;
  variant?: BVariant;
  icon?: IconName;
  disabled?: boolean;
  loading?: boolean;
  small?: boolean;
  style?: StyleProp<ViewStyle>;
  accessibilityHint?: string;
}) {
  const bg = { primary: colors.volt, secondary: colors.slate, ghost: "transparent", danger: "rgba(255,77,77,0.12)", hunter: colors.hunter }[variant];
  const fg = { primary: colors.onAccent, secondary: colors.ivory, ghost: colors.fog, danger: colors.danger, hunter: "#ffffff" }[variant];
  const border = { primary: "transparent", secondary: colors.line, ghost: "transparent", danger: "rgba(255,77,77,0.5)", hunter: "transparent" }[variant];
  const off = disabled || loading;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint={accessibilityHint}
      accessibilityState={{ disabled: !!off, busy: !!loading }}
      onPress={onPress}
      disabled={off}
      style={({ pressed }) => [
        s.button,
        small && { minHeight: 40, paddingHorizontal: space.md },
        { backgroundColor: bg, borderColor: border, opacity: off ? 0.45 : pressed ? 0.85 : 1, transform: [{ scale: pressed && !off ? 0.98 : 1 }] },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={fg} /> : icon ? <Feather name={icon} size={small ? 16 : 18} color={fg} /> : null}
      <Text style={[s.buttonText, { color: fg }, small && { fontSize: 14 }]} maxFontSizeMultiplier={1.3}>
        {label}
      </Text>
    </Pressable>
  );
}

export function IconButton({ icon, label, onPress, tint = colors.fog }: { icon: IconName; label: string; onPress: () => void; tint?: string }) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      onPress={onPress}
      hitSlop={8}
      style={({ pressed }) => [s.iconButton, pressed && { backgroundColor: colors.slate2 }]}
    >
      <Feather name={icon} size={20} color={tint} />
    </Pressable>
  );
}

// ---------------------------------------------------------------------------
// Champs
// ---------------------------------------------------------------------------
export function Field({ label, hint, error, children }: { label: string; hint?: string; error?: string | null; children: ReactNode }) {
  return (
    <View style={{ gap: space.sm }}>
      <T v="caption" color={colors.ivory}>
        {label}
      </T>
      {children}
      {error ? <T v="small" color={colors.danger}>{error}</T> : hint ? <T v="small">{hint}</T> : null}
    </View>
  );
}

export function Input(props: TextInputProps) {
  const [focused, setFocused] = useState(false);
  const kb = useKeyboardScroll();
  return (
    <TextInput
      placeholderTextColor={colors.fog2}
      selectionColor={colors.volt}
      {...props}
      onFocus={(e) => {
        setFocused(true);
        kb?.ensureVisible();
        props.onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        props.onBlur?.(e);
      }}
      style={[s.input, focused && { borderColor: colors.volt }, props.style]}
    />
  );
}

export function Toggle({ label, description, value, onChange, disabled }: { label: string; description?: string; value: boolean; onChange: (v: boolean) => void; disabled?: boolean }) {
  return (
    <View style={[s.rowBetween, { minHeight: 48, opacity: disabled ? 0.5 : 1 }]}>
      <View style={{ flex: 1, paddingRight: space.md }}>
        <T>{label}</T>
        {description ? <T v="small">{description}</T> : null}
      </View>
      <Switch
        accessibilityLabel={label}
        value={value}
        onValueChange={onChange}
        disabled={disabled}
        trackColor={{ true: colors.volt, false: colors.slate2 }}
        thumbColor={colors.ivory}
      />
    </View>
  );
}

export function Segmented<V extends string>({ value, options, onChange, disabled }: { value: V; options: { value: V; label: string }[]; onChange: (v: V) => void; disabled?: boolean }) {
  return (
    <View style={s.segmented} accessibilityRole="radiogroup">
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable
            key={o.value}
            accessibilityRole="radio"
            accessibilityState={{ checked: on, disabled }}
            disabled={disabled}
            onPress={() => onChange(o.value)}
            style={[s.segment, on && { backgroundColor: colors.voltSoft, borderColor: colors.volt }]}
          >
            <T v="small" color={on ? colors.volt : colors.fog} numberOfLines={1} style={{ fontFamily: fonts.semibold }}>
              {o.label}
            </T>
          </Pressable>
        );
      })}
    </View>
  );
}

/** Réglage numérique tactile (− valeur +), plus fiable qu'un curseur au doigt. */
export function Stepper({
  label,
  value,
  min,
  max,
  step = 1,
  format,
  onChange,
  disabled,
  hint,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
  disabled?: boolean;
  hint?: string;
}) {
  const set = (v: number) => onChange(Math.min(max, Math.max(min, Math.round(v / step) * step)));
  return (
    <View style={{ gap: 4 }}>
      <View style={[s.rowBetween, { minHeight: 48 }]}>
        <T style={{ flex: 1 }}>{label}</T>
        <View style={s.row}>
          <IconButton icon="minus" label={`Diminuer ${label}`} onPress={() => !disabled && set(value - step)} />
          <T v="num" style={{ minWidth: 78, textAlign: "center", fontSize: 16 }}>
            {format ? format(value) : String(value)}
          </T>
          <IconButton icon="plus" label={`Augmenter ${label}`} onPress={() => !disabled && set(value + step)} />
        </View>
      </View>
      {hint ? <T v="small">{hint}</T> : null}
    </View>
  );
}

// ---------------------------------------------------------------------------
// Petits éléments
// ---------------------------------------------------------------------------
export function TeamTag({ team }: { team: "hunter" | "fugitive" | null }) {
  const c = teamColor(team);
  return (
    <View style={[s.tag, { borderColor: team ? c : colors.line }]}>
      <T v="label" color={team ? c : colors.fog} style={{ letterSpacing: 1 }}>
        {team === "hunter" ? "Chasseur" : team === "fugitive" ? "Fugitif" : "Indécis"}
      </T>
    </View>
  );
}

export function Avatar({ avatar, name, size = 36 }: { avatar?: string | null; name?: string | null; size?: number }) {
  const { color } = parseAvatar(avatar);
  const initials = (name ?? "?").replace(/[^A-Za-zÀ-ÿ0-9]/g, "").slice(0, 2).toUpperCase() || "?";
  return (
    <View style={{ width: size, height: size, borderRadius: radius.control, borderWidth: 1, borderColor: color, backgroundColor: `${color}14`, alignItems: "center", justifyContent: "center" }}>
      <Text style={{ color, fontFamily: fonts.display, fontSize: size * 0.42, letterSpacing: 0.5 }}>{initials}</Text>
    </View>
  );
}

export function Notice({ tone = "info", children, icon }: { tone?: "info" | "warn" | "error"; children: ReactNode; icon?: IconName }) {
  const c = { info: colors.volt, warn: colors.warn, error: colors.danger }[tone];
  return (
    <View style={[s.notice, { borderColor: `${c}66`, backgroundColor: `${c}12` }]} accessibilityRole={tone === "error" ? "alert" : undefined}>
      {icon ? <Feather name={icon} size={18} color={c} style={{ marginTop: 1 }} /> : null}
      <View style={{ flex: 1 }}>{typeof children === "string" ? <T v="small" color={colors.ivory}>{children}</T> : children}</View>
    </View>
  );
}

export function Stat({ label, value, sub }: { label: string; value: ReactNode; sub?: string }) {
  return (
    <View style={{ minWidth: "42%", flex: 1 }}>
      <T v="num">{value}</T>
      <T v="small">{label}</T>
      {sub ? <T v="caption" color={colors.fog2}>{sub}</T> : null}
    </View>
  );
}

/**
 * Chargement : squelette animé (« shimmer ») à la forme du contenu attendu.
 * Respecte le réglage « Réduire les animations » du téléphone.
 */
export function Loading({ label = "Chargement", lines = 3 }: { label?: string; lines?: number }) {
  return (
    <View style={{ padding: space.lg, gap: space.md }} accessibilityRole="progressbar" accessibilityLabel={label}>
      {Array.from({ length: lines }, (_, i) => (
        <Skeleton key={i} height={i === 0 ? 64 : 48} width={i === lines - 1 ? "70%" : "100%"} />
      ))}
      <T v="label">{label}</T>
    </View>
  );
}

let shimmerValue: Animated.Value | null = null;
let shimmerUsers = 0;
let shimmerLoop: Animated.CompositeAnimation | null = null;
/** Une seule animation partagée par tous les squelettes visibles (économie de batterie). */
function useShimmer(): Animated.Value {
  const [v] = useState(() => (shimmerValue ??= new Animated.Value(0)));
  useEffect(() => {
    let cancelled = false;
    shimmerUsers++;
    void AccessibilityInfo.isReduceMotionEnabled().then((reduce) => {
      if (cancelled || reduce || shimmerLoop) return;
      shimmerLoop = Animated.loop(Animated.timing(v, { toValue: 1, duration: 1300, easing: Easing.inOut(Easing.quad), useNativeDriver: true }));
      shimmerLoop.start();
    });
    return () => {
      cancelled = true;
      if (--shimmerUsers === 0 && shimmerLoop) {
        shimmerLoop.stop();
        shimmerLoop = null;
        v.setValue(0);
      }
    };
  }, [v]);
  return v;
}

export function Skeleton({ height = 16, width = "100%", style }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  const v = useShimmer();
  const [w, setW] = useState(0);
  const translateX = v.interpolate({ inputRange: [0, 1], outputRange: [-w * 0.6, w * 1.2] });
  return (
    <View
      onLayout={(e) => setW(e.nativeEvent.layout.width)}
      style={[{ height, width, borderRadius: radius.control, backgroundColor: colors.graphite, borderWidth: 1, borderColor: colors.line, overflow: "hidden" }, style]}
      accessible={false}
    >
      <Animated.View style={{ position: "absolute", top: 0, bottom: 0, width: "45%", backgroundColor: "rgba(61,255,143,0.06)", transform: [{ translateX }, { skewX: "-20deg" }] }} />
    </View>
  );
}

export function Divider() {
  return <View style={{ height: StyleSheet.hairlineWidth, backgroundColor: colors.line }} />;
}

// ---------------------------------------------------------------------------
// Notifications (bannières) — annoncées aux lecteurs d'écran
// ---------------------------------------------------------------------------
type Tone = "info" | "success" | "error" | "hunter" | "fugitive";
const ToastCtx = createContext<{ push: (m: string, t?: Tone) => void } | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<{ id: number; m: string; t: Tone }[]>([]);
  const seq = useRef(0);
  const insets = useSafeAreaInsets();
  const push = useCallback((m: string, t: Tone = "info") => {
    const id = ++seq.current;
    setItems((cur) => [...cur.slice(-2), { id, m, t }]);
    setTimeout(() => setItems((cur) => cur.filter((x) => x.id !== id)), t === "error" ? 5000 : 3200);
  }, []);
  const value = useMemo(() => ({ push }), [push]);
  return (
    <ToastCtx.Provider value={value}>
      {children}
      <View pointerEvents="none" style={[s.toastWrap, { top: insets.top + 8 }]}>
        {items.map((x) => (
          <View
            key={x.id}
            accessibilityLiveRegion="polite"
            style={[s.toast, x.t === "hunter" && { borderLeftColor: colors.hunter }, x.t === "fugitive" && { borderLeftColor: colors.fugitive }, x.t === "error" && { borderLeftColor: colors.danger }, x.t === "success" && { borderLeftColor: colors.fugitive }]}
          >
            <T v="small" color={colors.ivory}>
              {x.m}
            </T>
          </View>
        ))}
      </View>
    </ToastCtx.Provider>
  );
}

export function useToast() {
  const c = useContext(ToastCtx);
  if (!c) throw new Error("useToast hors ToastProvider");
  return c;
}

// ---------------------------------------------------------------------------
// Feuille d'actions (menu modal)
// Remplace Alert.alert pour les menus : sur Android, Alert n'affiche que
// 3 boutons et ignore silencieusement les suivants.
// ---------------------------------------------------------------------------
export interface SheetAction {
  label: string;
  onPress: () => void;
  icon?: IconName;
  tone?: "default" | "destructive";
}
interface SheetRequest {
  title: string;
  message?: string;
  actions: SheetAction[];
  cancelLabel?: string;
}
const ActionSheetCtx = createContext<{ show: (r: SheetRequest) => void } | null>(null);

export function ActionSheetProvider({ children }: { children: ReactNode }) {
  const [req, setReq] = useState<SheetRequest | null>(null);
  const insets = useSafeAreaInsets();
  const show = useCallback((r: SheetRequest) => setReq(r), []);
  const close = useCallback(() => setReq(null), []);
  const value = useMemo(() => ({ show }), [show]);
  return (
    <ActionSheetCtx.Provider value={value}>
      {children}
      <Modal visible={!!req} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
        <Pressable style={s.sheetBackdrop} onPress={close} accessibilityRole="button" accessibilityLabel="Fermer le menu">
          <Pressable style={[s.sheetBox, { paddingBottom: Math.max(insets.bottom, space.md) + space.sm }]} onPress={() => undefined} accessible={false}>
            {req ? (
              <>
                <View style={{ gap: 2, paddingHorizontal: space.sm, paddingBottom: space.sm }}>
                  <T v="heading" numberOfLines={2}>{req.title}</T>
                  {req.message ? <T v="small">{req.message}</T> : null}
                </View>
                {req.actions.map((a) => (
                  <Pressable
                    key={a.label}
                    accessibilityRole="button"
                    accessibilityLabel={a.label}
                    onPress={() => {
                      setReq(null);
                      // Laisse la fermeture se terminer avant une éventuelle nouvelle feuille/alerte.
                      setTimeout(a.onPress, 50);
                    }}
                    style={({ pressed }) => [s.sheetItem, pressed && { backgroundColor: colors.slate2 }]}
                  >
                    {a.icon ? <Feather name={a.icon} size={18} color={a.tone === "destructive" ? colors.danger : colors.fog} /> : null}
                    <T color={a.tone === "destructive" ? colors.danger : colors.ivory} style={{ flex: 1 }}>{a.label}</T>
                  </Pressable>
                ))}
                <Pressable accessibilityRole="button" onPress={close} style={({ pressed }) => [s.sheetItem, { justifyContent: "center", marginTop: space.xs }, pressed && { backgroundColor: colors.slate2 }]}>
                  <T color={colors.fog}>{req.cancelLabel ?? "Fermer"}</T>
                </Pressable>
              </>
            ) : null}
          </Pressable>
        </Pressable>
      </Modal>
    </ActionSheetCtx.Provider>
  );
}

export function useActionSheet() {
  const c = useContext(ActionSheetCtx);
  if (!c) throw new Error("useActionSheet hors ActionSheetProvider");
  return c;
}

/** Intercepte le bouton/geste « retour » Android tant que `handler` renvoie true. */
export function useBackHandler(handler: () => boolean) {
  const ref = useRef(handler);
  useEffect(() => {
    ref.current = handler;
  });
  useEffect(() => {
    const sub = BackHandler.addEventListener("hardwareBackPress", () => ref.current());
    return () => sub.remove();
  }, []);
}

export const s = StyleSheet.create({
  panel: { backgroundColor: colors.graphite, borderRadius: radius.panel, padding: space.lg, gap: space.md, borderWidth: 1, borderColor: colors.line },
  row: { flexDirection: "row", alignItems: "center" },
  rowBetween: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: space.sm },
  button: { minHeight: 50, borderRadius: radius.control, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: space.sm, paddingHorizontal: space.lg },
  buttonText: { fontFamily: fonts.display, fontSize: 17, letterSpacing: 1.6, textTransform: "uppercase" },
  iconButton: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  input: { minHeight: 50, borderRadius: radius.control, backgroundColor: colors.slate, borderWidth: 1, borderColor: colors.line, color: colors.ivory, paddingHorizontal: space.lg, fontFamily: fonts.regular, fontSize: 16 },
  segmented: { flexDirection: "row", backgroundColor: colors.slate, borderRadius: radius.control, borderWidth: 1, borderColor: colors.line, padding: 3, gap: 3 },
  segment: { flex: 1, minHeight: 40, borderRadius: 3, borderWidth: 1, borderColor: "transparent", alignItems: "center", justifyContent: "center", paddingHorizontal: 6 },
  tag: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: 3, borderWidth: 1, paddingHorizontal: 8, paddingVertical: 3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  notice: { flexDirection: "row", gap: space.sm, borderRadius: radius.control, padding: space.md, borderWidth: 1 },
  toastWrap: { position: "absolute", left: space.lg, right: space.lg, gap: space.sm, zIndex: 100 },
  sheetBackdrop: { flex: 1, backgroundColor: "rgba(0,0,0,0.55)", justifyContent: "flex-end" },
  sheetBox: { backgroundColor: colors.graphite, borderTopLeftRadius: radius.panel, borderTopRightRadius: radius.panel, borderTopWidth: 1, borderColor: colors.line, padding: space.md, gap: 2 },
  sheetItem: { minHeight: 50, borderRadius: radius.control, flexDirection: "row", alignItems: "center", gap: space.md, paddingHorizontal: space.md },
  toast: { backgroundColor: "rgba(14,19,17,0.97)", borderRadius: radius.control, borderWidth: 1, borderColor: colors.line, paddingHorizontal: space.lg, paddingVertical: space.md, borderLeftWidth: 3, borderLeftColor: colors.volt },
});
