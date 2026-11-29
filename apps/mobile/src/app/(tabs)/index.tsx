/** Accueil : niveau, partie en cours, actions rapides, raccourcis. */
import { Feather } from "@expo/vector-icons";
import { toAppError } from "@traque/shared";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Pressable, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { HomeBanners } from "../../components/HomeBanners";
import { LevelBar } from "../../components/LevelBar";
import { Avatar, IconButton, Notice, Panel, Screen, SectionTitle, Skeleton, T, type IconName } from "../../components/ui";
import { api, type MyRoom } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { colors, radius, space } from "../../theme";

function Tile({ icon, title, text, onPress, primary }: { icon: IconName; title: string; text: string; onPress: () => void; primary?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [
        { borderRadius: radius.panel, padding: space.xl, gap: space.xl, opacity: pressed ? 0.85 : 1, transform: [{ scale: pressed ? 0.99 : 1 }] },
        primary ? { backgroundColor: colors.volt } : { backgroundColor: colors.graphite, borderWidth: 1, borderColor: colors.line },
      ]}
      accessibilityRole="button"
      accessibilityLabel={title}
    >
      <Feather name={icon} size={primary ? 26 : 22} color={primary ? colors.onAccent : colors.fog} />
      <View>
        <T v={primary ? "title" : "heading"} color={primary ? colors.onAccent : colors.ivory}>{title}</T>
        <T v="small" color={primary ? "#0E3A20" : colors.fog}>{text}</T>
      </View>
    </Pressable>
  );
}

function Shortcut({ icon, label, onPress }: { icon: IconName; label: string; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [{ flex: 1, alignItems: "center", gap: 6, paddingVertical: space.md, borderRadius: radius.control, borderWidth: 1, borderColor: colors.line, backgroundColor: pressed ? colors.slate : colors.graphite }]}
      accessibilityRole="button"
      accessibilityLabel={label}
    >
      <Feather name={icon} size={18} color={colors.volt} />
      <T v="label" color={colors.ivory} style={{ letterSpacing: 1 }}>{label}</T>
    </Pressable>
  );
}

export default function Home() {
  const router = useRouter();
  const { profile, refreshProfile } = useAuth();
  const [rooms, setRooms] = useState<MyRoom[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  // refreshProfile change à chaque mise à jour du profil : référence stable pour ne rafraîchir qu'au retour sur l'écran.
  const refreshRef = useRef(refreshProfile);
  useEffect(() => {
    refreshRef.current = refreshProfile;
  }, [refreshProfile]);

  useFocusEffect(
    useCallback(() => {
      api.myRooms().then(setRooms).catch((e) => setError(toAppError(e).message));
      // XP et statistiques à jour après une partie.
      void refreshRef.current().catch(() => undefined);
    }, []),
  );

  const playing = rooms?.filter((r) => r.status === "playing" && r.current_game_id) ?? [];
  const games = profile?.games_played ?? 0;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.abyss }} edges={["top"]}>
      <Screen>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between" }}>
          <Pressable onPress={() => router.push("/profile")} style={{ flexDirection: "row", alignItems: "center", gap: space.md, flex: 1 }} accessibilityRole="button" accessibilityLabel="Mon profil">
            <Avatar avatar={profile?.avatar} name={profile?.username} size={44} />
            <View style={{ flex: 1 }}>
              <T v="label">Opérateur</T>
              <T v="heading" numberOfLines={1}>{profile?.username}</T>
            </View>
          </Pressable>
          <IconButton icon="award" label="Classement" onPress={() => router.push("/leaderboard")} />
        </View>

        <Panel>
          <LevelBar xp={profile?.xp ?? 0} />
          <T v="caption">
            {games ? `${games} partie${games > 1 ? "s" : ""} · ${profile?.wins ?? 0} victoire${(profile?.wins ?? 0) > 1 ? "s" : ""} · ${profile?.captures ?? 0} capture${(profile?.captures ?? 0) > 1 ? "s" : ""}` : "Jouez une première partie pour gagner de l'XP."}
          </T>
        </Panel>

        <HomeBanners />

        {playing.map((r) => (
          <Pressable
            key={r.id}
            onPress={() => router.push(`/game/${r.current_game_id}`)}
            style={({ pressed }) => [{ flexDirection: "row", alignItems: "center", gap: space.md, padding: space.lg, borderRadius: radius.panel, borderWidth: 1, borderColor: colors.volt, backgroundColor: pressed ? colors.slate : colors.voltSoft }]}
            accessibilityRole="button"
            accessibilityLabel={`Reprendre la partie en cours dans ${r.name}`}
          >
            <Feather name="radio" size={20} color={colors.volt} />
            <View style={{ flex: 1 }}>
              <T v="label" color={colors.volt}>Partie en cours</T>
              <T numberOfLines={1}>{r.name}</T>
            </View>
            <T v="caption" color={colors.volt}>Reprendre</T>
            <Feather name="chevron-right" size={18} color={colors.volt} />
          </Pressable>
        ))}

        <Tile primary icon="crosshair" title="Lancer une opération" text="Créer un salon : zone, mode et règles." onPress={() => router.push("/rooms/new")} />
        <Tile icon="log-in" title="Rejoindre un salon" text="Avec le code à 6 caractères ou le QR de l'hôte." onPress={() => router.push("/join")} />

        <View style={{ flexDirection: "row", gap: space.sm }}>
          <Shortcut icon="book-open" label="Règles" onPress={() => router.push("/rules")} />
          <Shortcut icon="list" label="Salons" onPress={() => router.push("/play")} />
          <Shortcut icon="award" label="Classement" onPress={() => router.push("/leaderboard")} />
        </View>

        {error ? <Notice tone="error">{error}</Notice> : null}
        {rooms === null && !error ? (
          <Panel>
            <SectionTitle>Vos salons</SectionTitle>
            <Skeleton height={18} />
            <Skeleton height={18} width="70%" />
          </Panel>
        ) : null}
      </Screen>
    </SafeAreaView>
  );
}
