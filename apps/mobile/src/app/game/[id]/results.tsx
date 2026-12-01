/** Résultats : vainqueur, classement de la partie, chronologie. Positions brutes jamais affichées. */
import { TEAM_LABEL, describeEvent, formatDuration, fromView, gameXpParts, levelFor, type GameEvent, type GameState } from "@traque/shared";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Feather } from "@expo/vector-icons";
import { View } from "react-native";
import { Guard } from "../../../components/Guard";
import { LevelBar } from "../../../components/LevelBar";
import { Avatar, Button, Loading, Notice, Panel, Screen, SectionTitle, Stat, T, TeamTag } from "../../../components/ui";
import { api, gameApi } from "../../../lib/api";
import { getSupabase } from "../../../lib/supabase";
import { useRequest } from "../../../lib/useRequest";
import { colors, space } from "../../../theme";

const REASON: Record<string, string> = {
  all_captured: "Tous les Fugitifs ont été capturés.",
  time_up: "Les Fugitifs ont tenu jusqu'à la fin.",
  hunters_left: "Tous les Chasseurs ont quitté la partie.",
  fugitives_left: "Tous les Fugitifs ont quitté la partie.",
  aborted: "Partie interrompue par l'hôte (non comptée).",
  no_players: "Plus aucun joueur actif.",
  objectives: "Les Fugitifs ont atteint tous les objectifs.",
};

const HIGHLIGHTS = new Set(["capture", "extracted", "objective_claimed", "zone_shrink", "sos", "game_finished"]);
const EVENT_TYPES = [...HIGHLIGHTS, "player_status", "phase_changed", "zone_status", "admin_action"];
const EVENT_LIMIT = 500;
const EVENT_PAGE = 30;

async function readTimeline(id: string, signal: AbortSignal): Promise<GameEvent[]> {
  const sb = getSupabase();
  if (!sb) throw new Error("Serveur non configuré.");
  const { data, error } = await sb.from("game_events")
    .select("stream,sn,type,payload,created_at")
    .eq("game_id", id)
    .in("type", EVENT_TYPES)
    .order("id", { ascending: false })
    .limit(EVENT_LIMIT)
    .abortSignal(signal);
  if (error) throw error;
  return (data ?? []).reverse().map((r) => ({ s: r.stream, sn: r.sn, t: r.type, d: r.payload, at: new Date(r.created_at).getTime() }));
}

export default function Results() {
  const { id } = useLocalSearchParams<{ id: string }>();
  return (
    <Guard>
      <Stack.Screen options={{ title: "Résultats" }} />
      {id ? <ResultsView key={id} id={id} /> : <Screen><Notice tone="error">Partie introuvable.</Notice></Screen>}
    </Guard>
  );
}

function ResultsView({ id }: { id: string }) {
  const router = useRouter();
  const result = useRequest(useCallback(async (signal) => fromView(await gameApi.gameView(id, signal)), [id]));
  if (result.state.status === "loading") return <Loading label="Chargement des résultats" />;
  if (result.state.status === "failed") {
    return <Screen><Notice tone="error">{result.state.error.message}</Notice><Button label="Réessayer" onPress={result.retry} /></Screen>;
  }
  const s = result.state.data;
  if (s.game.phase !== "finished") {
    return (
      <Screen>
        <T>La partie n’est pas terminée.</T>
        <Button label="Retour à la partie" onPress={() => router.replace(`/game/${id}`)} />
      </Screen>
    );
  }
  return <FinishedResults s={s} />;
}

function FinishedResults({ s }: { s: GameState }) {
  const router = useRouter();
  const id = s.game.id;
  const xp = useRequest(useCallback((signal) => api.myGameResult(id, signal), [id]));
  const timeline = useRequest(useCallback((signal) => readTimeline(id, signal), [id]));
  const [allEvents, setAllEvents] = useState(false);
  const [visibleCount, setVisibleCount] = useState(EVENT_PAGE);
  const mineXp = xp.state.status === "ready" ? xp.state.data : null;
  const events = timeline.state.status === "ready" ? timeline.state.data : [];
  const w = s.game.winner === "hunter" || s.game.winner === "fugitive" ? s.game.winner : "draw";
  const mine = s.final?.find((f) => f.u === s.me.u);
  const xpParts = mineXp ? gameXpParts({ ...mineXp.stats, counted: mineXp.counted }) : [];
  const levelUp = mineXp && mineXp.xp > 0 ? levelFor(mineXp.xp_before + mineXp.xp) > levelFor(mineXp.xp_before) : false;
  const shown = allEvents ? events : events.filter((e) => HIGHLIGHTS.has(e.t));
  return (
    <Screen>
        <View>
          <T v="title" color={w === "hunter" ? colors.hunter : w === "fugitive" ? colors.fugitive : colors.ivory}>
            {w === "draw" ? "Égalité" : `Victoire des ${TEAM_LABEL[w]}`}
          </T>
          <T v="small">{REASON[s.game.end_reason ?? ""] ?? ""}</T>
        </View>
        {mine ? (
          <Panel>
            <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: space.md }}>
              <Stat label="Votre score" value={mine.score} />
              <Stat label={mine.initial_team === "hunter" ? "Captures" : "Survie"} value={mine.initial_team === "hunter" ? mine.captures : formatDuration(mine.survival_seconds)} />
              <Stat label="Distance" value={`${((mine.distance ?? 0) / 1000).toFixed(1)} km`} />
              {mine.objectives ? <Stat label="Balises" value={mine.objectives} /> : null}
            </View>
          </Panel>
        ) : null}
        {xp.state.status === "loading" ? <T v="small">Chargement du bilan…</T> : null}
        {xp.state.status === "failed" ? (
          <Panel>
            <Notice tone="warn">Le bilan personnel est indisponible.</Notice>
            <Button label="Réessayer le bilan" small variant="secondary" onPress={xp.retry} />
          </Panel>
        ) : null}
        {mineXp ? (
          <Panel style={{ gap: space.sm }}>
            <SectionTitle right={<T v="num" color={colors.volt} style={{ fontSize: 18 }}>{`+${mineXp.xp} XP`}</T>}>Votre bilan</SectionTitle>
            {xpParts.length ? (
              xpParts.map((p) => (
                <View key={p.key} style={{ flexDirection: "row", justifyContent: "space-between" }}>
                  <T v="small" color={colors.ivory}>{p.label}</T>
                  <T v="small" color={colors.fog}>{`+${p.xp}`}</T>
                </View>
              ))
            ) : (
              <T v="small">{mineXp.counted ? "Partie quittée avant la fin : aucune XP." : "Partie interrompue : elle ne compte pas."}</T>
            )}
            {levelUp ? (
              <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                <Feather name="chevrons-up" size={18} color={colors.volt} />
                <T color={colors.volt}>{`Niveau ${levelFor(mineXp.xp_before + mineXp.xp)} atteint !`}</T>
              </View>
            ) : null}
            <LevelBar xp={mineXp.total_xp} compact />
            {mineXp.achievements.length ? (
              <View style={{ gap: 4, paddingTop: space.sm }}>
                <T v="label">Insignes débloqués</T>
                {mineXp.achievements.map((a) => (
                  <View key={a.key} style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
                    <Feather name="award" size={16} color={colors.volt} />
                    <T v="small" color={colors.ivory} style={{ flex: 1 }}>{`${a.name} — ${a.description}`}</T>
                  </View>
                ))}
              </View>
            ) : null}
            <T v="caption">{`${mineXp.stats.abilities_used} capacité${mineXp.stats.abilities_used > 1 ? "s" : ""} utilisée${mineXp.stats.abilities_used > 1 ? "s" : ""}${mineXp.stats.extracted ? " · extraction réussie" : ""}`}</T>
          </Panel>
        ) : null}
        <Panel style={{ gap: space.sm }}>
          <SectionTitle>Classement</SectionTitle>
          {s.final?.map((f, i) => (
            <View key={f.u} style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 44 }}>
              <T v="num" style={{ width: 22, fontSize: 15 }} color={colors.fog}>{i + 1}</T>
              <Avatar avatar={s.players[f.u]?.avatar} name={s.players[f.u]?.username} size={30} />
              <T style={{ flex: 1 }} numberOfLines={1}>{s.players[f.u]?.username ?? "Joueur"}</T>
              <TeamTag team={f.initial_team} />
              <T v="num" style={{ width: 52, textAlign: "right", fontSize: 15 }}>{f.score}</T>
            </View>
          ))}
        </Panel>
        <Panel style={{ gap: space.sm }}>
          <SectionTitle right={events.length ? <Button label={allEvents ? "Temps forts" : "Tout"} small variant="ghost" onPress={() => {
              setVisibleCount(EVENT_PAGE);
              setAllEvents((v) => !v);
            }} /> : undefined}>
            {allEvents ? "Chronologie" : "Temps forts"}
          </SectionTitle>
          {timeline.state.status === "loading" ? <T v="small">Chargement de la chronologie…</T> : null}
          {timeline.state.status === "failed" ? (
            <>
              <Notice tone="warn">La chronologie est indisponible.</Notice>
              <Button label="Réessayer la chronologie" small variant="secondary" onPress={timeline.retry} />
            </>
          ) : null}
          {timeline.state.status === "ready" && !shown.length ? <T v="small">Aucun événement à afficher.</T> : null}
          {allEvents && events.length === EVENT_LIMIT ? <T v="caption">Jusqu’aux {EVENT_LIMIT} derniers événements.</T> : null}
          {shown.slice(0, visibleCount).map((e) => {
            const line = describeEvent(e, s);
            return line ? <T key={`${e.s}:${e.sn}`} v="small" color={line.tone === "hunter" ? colors.hunter : colors.ivory}>{line.text}</T> : null;
          })}
          {visibleCount < shown.length ? <Button label="Afficher plus d’événements" small variant="secondary" onPress={() => setVisibleCount((n) => n + EVENT_PAGE)} /> : null}
        </Panel>
        <T v="caption">Les positions GPS détaillées ne sont pas conservées : elles sont effacées 24 h après la partie.</T>
        {s.game.config.replay?.enabled && s.game.ended_at && s.view.server_now - s.game.ended_at < 24 * 3600_000 ? (
          <Button label="Revoir la partie (replay 24 h)" icon="film" variant="secondary" onPress={() => router.push(`/game/${s.game.id}/replay`)} />
        ) : null}
        <Button label="Mes insignes et statistiques" icon="award" variant="ghost" onPress={() => router.push("/profile")} />
        <Button label="Retour au salon" onPress={() => router.replace(`/room/${s.view.room.id}`)} />
    </Screen>
  );
}
