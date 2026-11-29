/** Présentation affichée hors connexion. */
import { Feather } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { APP_NAME } from "../lib/env";
import { colors, space } from "../theme";
import { Button, T } from "./ui";

export function Welcome() {
  const router = useRouter();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.abyss }}>
      <View style={{ flex: 1, padding: space.xl, justifyContent: "flex-end", gap: space.lg }}>
        <View style={{ flexDirection: "row", alignItems: "center", gap: space.sm }}>
          <Feather name="crosshair" size={22} color={colors.volt} />
          <T v="heading">{APP_NAME}</T>
        </View>
        <T v="title" style={{ fontSize: 34, lineHeight: 39 }}>
          Une traque grandeur nature, entre amis, sur une vraie carte.
        </T>
        <T v="body" color={colors.fog}>
          Chasseurs et Fugitifs se déplacent réellement. Chacun voit les autres de façon approximative, le radar affine la poursuite, la capture se fait par proximité ou par QR.
        </T>
        <View style={{ gap: space.sm, marginTop: space.md }}>
          <Button label="Commencer" onPress={() => router.push("/login")} />
          <Button label="J'ai un code de salon" variant="secondary" onPress={() => router.push("/join")} />
          <Button label="Lire les règles" variant="ghost" icon="book-open" onPress={() => router.push("/rules")} />
        </View>
        <T v="caption" style={{ textAlign: "center" }}>
          Votre position n’est partagée que pendant une partie, avec votre accord.
        </T>
      </View>
    </SafeAreaView>
  );
}
