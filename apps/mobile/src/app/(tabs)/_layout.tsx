/**
 * Navigation principale par onglets : Accueil · Jouer · Profil · Réglages.
 * Hors connexion : présentation. Profil incomplet ou règles de sécurité non
 * acceptées : premier lancement guidé. Les écrans de salon, de partie et
 * d'administration restent dans la pile racine (au-dessus des onglets).
 */
import { Feather } from "@expo/vector-icons";
import { Redirect, Tabs } from "expo-router";
import type { ColorValue } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ProfileError } from "../../components/Guard";
import { Loading, type IconName } from "../../components/ui";
import { Welcome } from "../../components/Welcome";
import { needsOnboarding, useAuth } from "../../lib/auth";
import { colors, fonts } from "../../theme";

const icon = (name: IconName) =>
  function TabIcon({ color }: { color: ColorValue }) {
    return <Feather name={name} size={20} color={color as string} />;
  };

export default function TabsLayout() {
  const { configured, ready, session, profile, profileError } = useAuth();
  // Barre d'onglets au-dessus de la barre de navigation du téléphone (boutons, gestes, encoche),
  // quelle que soit sa hauteur : bord à bord Android 15+, anciens Android, iPhone.
  const insets = useSafeAreaInsets();
  const bottom = Math.max(insets.bottom, 8);
  if (configured && !ready) return <Loading label="Connexion au serveur" />;
  if (!configured || !session) return <Welcome />;
  if (!profile) return profileError ? <ProfileError /> : <Loading label="Chargement du profil" />;
  if (needsOnboarding(profile)) return <Redirect href="/onboarding" />;

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.abyss },
        headerTintColor: colors.ivory,
        headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 },
        headerShadowVisible: false,
        sceneStyle: { backgroundColor: colors.abyss },
        tabBarStyle: {
          backgroundColor: colors.graphite,
          borderTopColor: colors.line,
          borderTopWidth: 1,
          height: 58 + bottom,
          paddingTop: 6,
          paddingBottom: bottom,
        },
        tabBarItemStyle: { paddingVertical: 2 },
        tabBarActiveTintColor: colors.volt,
        tabBarInactiveTintColor: colors.fog2,
        tabBarLabelStyle: { fontFamily: fonts.mono, fontSize: 10, letterSpacing: 1, textTransform: "uppercase" },
        tabBarHideOnKeyboard: true,
        animation: "shift",
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Accueil", headerShown: false, tabBarIcon: icon("home") }} />
      <Tabs.Screen name="play" options={{ title: "Jouer", tabBarIcon: icon("crosshair") }} />
      <Tabs.Screen name="profile" options={{ title: "Profil", tabBarIcon: icon("user") }} />
      <Tabs.Screen name="settings" options={{ title: "Réglages", tabBarIcon: icon("sliders") }} />
    </Tabs>
  );
}
