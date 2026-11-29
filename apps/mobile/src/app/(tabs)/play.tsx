/** Jouer : créer ou rejoindre un salon, salons en cours, configurations enregistrées. */
import { Feather } from "@expo/vector-icons";
import { toAppError } from "@traque/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useState } from "react";
import { Pressable, View } from "react-native";
import { Guard } from "../../components/Guard";
import { Button, Loading, Notice, Panel, Screen, SectionTitle, T } from "../../components/ui";
import { api, type MyRoom } from "../../lib/api";
import { colors, space } from "../../theme";

const STATUS: Record<string, string> = { lobby: "En attente", playing: "Partie en cours", results: "Résultats" };

export default function Play() {
  const router = useRouter();
  const [rooms, setRooms] = useState<MyRoom[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      setError(null);
      api.myRooms().then(setRooms).catch((e) => setError(toAppError(e).message));
    }, []),
  );

  return (
    <Guard>
      <Screen>
        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Button label="Créer un salon" icon="plus" style={{ flex: 1 }} onPress={() => router.push("/rooms/new")} />
          <Button label="Rejoindre" icon="log-in" variant="secondary" style={{ flex: 1 }} onPress={() => router.push("/join")} />
        </View>

        <SectionTitle>Vos salons</SectionTitle>
        {error ? <Notice tone="error">{error}</Notice> : null}
        {rooms === null && !error ? <Loading lines={2} /> : null}
        {rooms && rooms.length === 0 ? <T v="small">Aucun salon pour l’instant : créez-en un ou rejoignez celui d’un ami.</T> : null}
        {rooms && rooms.length > 0 ? (
          <Panel style={{ padding: 0, gap: 0 }}>
            {rooms.map((r) => (
              <Pressable
                key={r.id}
                onPress={() => router.push(r.status === "playing" && r.current_game_id ? `/game/${r.current_game_id}` : `/room/${r.id}`)}
                style={({ pressed }) => [{ padding: space.lg, flexDirection: "row", alignItems: "center", gap: space.md }, pressed && { backgroundColor: colors.slate }]}
                accessibilityRole="button"
                accessibilityLabel={`${r.name}, ${STATUS[r.status] ?? r.status}`}
              >
                <View style={{ flex: 1 }}>
                  <T numberOfLines={1}>{r.name}</T>
                  <T v="small">
                    {r.code} · {r.members} joueur{r.members > 1 ? "s" : ""}
                    {r.is_host ? " · hôte" : ""}
                  </T>
                </View>
                <T v="caption" color={r.status === "playing" ? colors.volt : colors.fog}>{STATUS[r.status] ?? r.status}</T>
                <Feather name="chevron-right" size={18} color={colors.fog2} />
              </Pressable>
            ))}
          </Panel>
        ) : null}

        <SectionTitle>Préparer</SectionTitle>
        <Button label="Mes configurations de partie" variant="secondary" icon="folder" onPress={() => router.push("/configs")} />
        <Button label="Règles du jeu" variant="secondary" icon="book-open" onPress={() => router.push("/rules")} />
        <Button label="Classement" variant="ghost" icon="award" onPress={() => router.push("/leaderboard")} />
      </Screen>
    </Guard>
  );
}
