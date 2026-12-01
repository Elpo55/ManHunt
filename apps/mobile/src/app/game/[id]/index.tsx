/**
 * Écran de jeu : carte réelle plein écran + HUD.
 * Toujours visibles : chronomètre (horloge serveur), état du partage GPS,
 * bouton « Arrêt » (sécurité). Le GPS ne tourne que pendant la partie.
 * Cet écran assemble les composants de `components/game/` ; la logique reste
 * dans `useGame` (moteur partagé) et `useGameAlerts` (notifications, vibrations).
 */
import { MARKER_KINDS } from "@traque/shared";
import { useKeepAwake } from "expo-keep-awake";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { AbilityBar } from "../../../components/game/AbilityBar";
import { MyCaptureCode, ScanCapture } from "../../../components/game/CapturePanels";
import { ActiveDock, FinishedDock } from "../../../components/game/GameDock";
import { GameHud } from "../../../components/game/GameHud";
import { GameSheet, type GameSheetTab } from "../../../components/game/GameSheet";
import { SosActive, SosRaise } from "../../../components/game/SosPanels";
import { TeamPanel } from "../../../components/game/TeamPanel";
import { Guard } from "../../../components/Guard";
import { GameMap, type GameMapHandle } from "../../../components/map/GameMap";
import { Button, IconButton, Loading, Notice, useActionSheet, useBackHandler, useToast, type IconName } from "../../../components/ui";
import { ROLE_RANK } from "../../../lib/api";
import { useAuth } from "../../../lib/auth";
import { gpsStatus, infoBanners, phaseBanner, remaining } from "../../../lib/game/hud";
import { useGame } from "../../../lib/game/useGame";
import { useGameAlerts, useGameEventHandlers } from "../../../lib/game/useGameAlerts";
import { useLocationPermissions } from "../../../lib/location/permissions";
import { getSettings, haptic, useSettings } from "../../../lib/settings";
import { colors, radius, space } from "../../../theme";

function KeepAwake() {
  useKeepAwake();
  return null;
}

export default function GameRoute() {
  return <Guard><GameScreen /></Guard>;
}

function GameScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { session, profile } = useAuth();
  const router = useRouter();
  const toast = useToast();
  const sheetMenu = useActionSheet();
  const perms = useLocationPermissions();
  const [settings] = useSettings();
  const mapRef = useRef<GameMapHandle>(null);
  const [sheet, setSheet] = useState(false);
  const [tab, setTab] = useState<GameSheetTab>("players");
  const [qrOpen, setQrOpen] = useState(false);
  const [scanOpen, setScanOpen] = useState(false);
  const [sosOpen, setSosOpen] = useState(false);

  const { onEvent, onError, proximityM } = useGameEventHandlers();
  const g = useGame(id ?? null, session?.user.id ?? null, {
    onEvent, onError,
    locationGranted: perms.state.foreground === "granted" && perms.state.services,
    backgroundGranted: perms.state.background === "granted",
  });
  const s = g.state;
  const c = g.controller;
  const { spectating, spectatorFc, nearestEnemy } = useGameAlerts(s, g.now, proximityM);

  const hostMenu = useCallback(() => {
    if (!s || !c) return;
    const finished = s.game.phase === "finished";
    const active = s.me.status === "active" && !finished;
    const isHost = s.view.room.host_id === session?.user.id;
    sheetMenu.show({
      title: "Partie",
      message: `Salon ${s.view.room.name} · code ${s.view.room.code}`,
      actions: [
        ...(isHost && !finished
          ? [
              s.game.phase === "paused"
                ? { label: "Reprendre", icon: "play" as IconName, onPress: () => void c.resume() }
                : { label: "Mettre en pause", icon: "pause" as IconName, onPress: () => void c.pause() },
              {
                label: "Terminer la partie",
                icon: "square" as IconName,
                tone: "destructive" as const,
                onPress: () =>
                  Alert.alert("Terminer la partie ?", "La partie se termine immédiatement pour tous (égalité, non comptée).", [
                    { text: "Annuler", style: "cancel" },
                    { text: "Terminer", style: "destructive", onPress: () => void c.abort() },
                  ]),
              },
            ]
          : []),
        {
          label: "Signaler un problème ou un joueur",
          icon: "flag" as IconName,
          onPress: () => router.push(`/report?room=${s.view.room.id}&game=${s.game.id}`),
        },
        {
          label: active ? "Retour au salon (partage GPS en pause)" : "Retour au salon",
          icon: "users" as IconName,
          onPress: () => router.replace(`/room/${s.view.room.id}`),
        },
      ],
    });
  }, [s, c, session?.user.id, sheetMenu, router]);

  // Retour Android : jamais de sortie silencieuse de la partie (le partage GPS
  // s'arrêterait sans prévenir). On ferme le panneau, sinon on ouvre le menu.
  useBackHandler(() => {
    if (!s || s.game.phase === "finished") return false;
    if (sheet) setSheet(false);
    else hostMenu();
    return true;
  });

  const onLongPress = useCallback(
    (lat: number, lng: number) => {
      if (!c || !s || s.me.status !== "active" || s.game.phase === "finished") return;
      sheetMenu.show({
        title: "Signaler ce lieu à l'équipe",
        message: "Le repère disparaît après 3 minutes. L'équipe adverse ne le voit pas.",
        actions: MARKER_KINDS.map((k) => ({
          label: k.label,
          icon: "map-pin" as IconName,
          onPress: () =>
            void c.placeMarker(k.kind, lat, lng).then((ok) => {
              if (ok) {
                toast.push("Repère envoyé à votre équipe.", "success");
                haptic("light");
              }
            }),
        })),
      });
    },
    [c, s, sheetMenu, toast],
  );

  if (!id) return null;
  if (g.error && !s) {
    return (
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.abyss, padding: space.lg, gap: space.lg }}>
        <Notice tone="error">{g.error.message}</Notice>
        <Button label="Réessayer" onPress={() => void c?.load()} />
        <Button label="Accueil" variant="secondary" onPress={() => router.replace("/")} />
      </SafeAreaView>
    );
  }
  if (!s || !c) return <Loading label="Synchronisation avec le serveur" />;

  const finished = s.game.phase === "finished";
  const locallyStopped = ["sending", "pending", "confirmed", "storage-error"].includes(g.safety.state);
  const active = s.me.status === "active" && !finished && !locallyStopped;
  const isHost = s.view.room.host_id === session?.user.id;
  const isAdmin = ROLE_RANK[profile?.role ?? "player"] >= ROLE_RANK.admin;
  const ext = s.ext;
  const canResolveSos = !!ext.sos && (ext.sos.u === session?.user.id || isHost || isAdmin);

  const safetyStop = () =>
    Alert.alert(
      "Arrêter le partage de position ?",
      "Ce téléphone arrête immédiatement le partage. Le serveur doit confirmer la sortie et l’effacement des positions. Cette action est définitive pour cette partie.",
      [
        { text: "Continuer à jouer", style: "cancel" },
        {
          text: "Arrêter maintenant",
          style: "destructive",
          onPress: () => void g.safety.request(),
        },
      ],
    );

  const capture = async () => {
    const r = await c.capture();
    if (r && r.length === 0) {
      toast.push("Aucun Fugitif assez proche.");
      haptic("light");
    } else if (r && r.length) haptic("success");
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.abyss }}>
      {active && (settings.keepAwake || getSettings().keepAwake) ? <KeepAwake /> : null}
      <GameMap ref={mapRef} state={s} now={Math.floor(g.now / 1000) * 1000} spectators={spectating ? spectatorFc : undefined} onLongPress={onLongPress} />

      <GameHud
        s={s}
        ms={remaining(s, g.now)}
        connection={g.connection}
        gps={gpsStatus(s, g, active, perms.state, c.clock.offset)}
        banner={phaseBanner(s, g.now)}
        infos={infoBanners(s, g.now, { spectating, active, clockOffset: c.clock.offset })}
        active={active}
        backgroundMissing={active && !!g.tracking?.foreground && !g.tracking.background}
        safetyState={g.safety.state}
        onRetryStop={() => void g.safety.request()}
        onRetryGps={g.tracking?.foreground === false && active ? g.retryTracking : undefined}
        onPermissions={active && (!perms.state.services || perms.state.foreground === "denied")
          ? () => router.push("/permissions")
          : undefined}
        onMenu={hostMenu}
        onSos={() => setSosOpen(true)}
        onStop={safetyStop}
      />

      {sheet ? null : (
        <View style={styles.mapButtons}>
          <IconButton icon="navigation" label="Centrer sur moi" onPress={() => mapRef.current?.recenter()} tint={colors.ivory} />
          <IconButton icon="maximize" label="Voir toute la zone" onPress={() => mapRef.current?.showZone()} tint={colors.ivory} />
        </View>
      )}

      <SafeAreaView edges={["bottom"]} style={styles.bottom}>
        {sheet ? (
          <GameSheet
            s={s}
            now={g.now}
            online={g.online}
            tab={tab}
            setTab={setTab}
            team={<TeamPanel s={s} now={g.now} pending={g.pending} onMessage={(code) => void c.teamMessage(code)} onRemoveMarker={(mid) => void c.removeMarker(mid)} />}
          />
        ) : null}
        {finished ? (
          <FinishedDock s={s} onResults={() => router.replace(`/game/${s.game.id}/results`)} onRoom={() => router.replace(`/room/${s.view.room.id}`)} />
        ) : (
          <ActiveDock
            s={s}
            nearestEnemy={nearestEnemy}
            clockOffset={c.clock.offset}
            sheetOpen={sheet}
            onToggleSheet={() => setSheet((v) => !v)}
            actions={
              <AbilityBar s={s} c={c} now={g.now} pending={g.pending} active={active} onScan={() => setScanOpen(true)} onMyQr={() => setQrOpen(true)} onCapture={() => void capture()} />
            }
          />
        )}
      </SafeAreaView>

      {ext.sos ? (
        <SosActive
          sos={ext.sos}
          canResolve={canResolveSos}
          isHost={isHost}
          controller={c}
          onCenter={ext.sos.lat != null && ext.sos.lng != null ? () => mapRef.current?.focus(ext.sos!.lat!, ext.sos!.lng!) : undefined}
        />
      ) : null}
      <SosRaise controller={c} visible={sosOpen} onClose={() => setSosOpen(false)} />
      {qrOpen ? <MyCaptureCode controller={c} onClose={() => setQrOpen(false)} now={g.now} /> : null}
      {scanOpen ? <ScanCapture controller={c} onClose={() => setScanOpen(false)} onCaptured={() => toast.push("Capture confirmée.", "success")} /> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  mapButtons: { position: "absolute", right: space.md, top: "45%", backgroundColor: "rgba(16,19,25,0.9)", borderRadius: radius.control },
  bottom: { position: "absolute", left: 0, right: 0, bottom: 0 },
});
