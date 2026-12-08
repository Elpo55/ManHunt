// La tâche GPS d'arrière-plan doit être déclarée au chargement du bundle,
// avant toute navigation (exigence expo-task-manager).
import { Barlow_400Regular, Barlow_500Medium, Barlow_600SemiBold, useFonts } from "@expo-google-fonts/barlow";
import { BarlowCondensed_600SemiBold, BarlowCondensed_700Bold } from "@expo-google-fonts/barlow-condensed";
import { JetBrainsMono_500Medium, JetBrainsMono_700Bold } from "@expo-google-fonts/jetbrains-mono";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { useEffect, useState } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { LaunchIntro } from "../components/LaunchIntro";
import { ActionSheetProvider, ToastProvider } from "../components/ui";
import { AuthProvider } from "../lib/auth";
// Ce module déclare la tâche GPS (TaskManager.defineTask) dès son import.
import { cleanupOrphanTracking } from "../lib/location/tracking";
import { colors, fonts } from "../theme";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  const [loaded, fontError] = useFonts({
    Barlow_400Regular,
    Barlow_500Medium,
    Barlow_600SemiBold,
    BarlowCondensed_600SemiBold,
    BarlowCondensed_700Bold,
    JetBrainsMono_500Medium,
    JetBrainsMono_700Bold,
  });
  // Animation de lancement, une fois par démarrage, par-dessus l'app qui se charge dessous.
  const [intro, setIntro] = useState(true);

  useEffect(() => {
    if (loaded || fontError) void SplashScreen.hideAsync();
  }, [loaded, fontError]);

  useEffect(() => { void cleanupOrphanTracking(); }, []);

  if (!loaded && !fontError) return null;
  return (
    <SafeAreaProvider>
      <AuthProvider>
        <ToastProvider>
          <ActionSheetProvider>
          <StatusBar style="light" />
          <Stack
            screenOptions={{
              headerStyle: { backgroundColor: colors.abyss },
              headerTintColor: colors.ivory,
              headerTitleStyle: { fontFamily: fonts.display, fontSize: 20 },
              headerShadowVisible: false,
              contentStyle: { backgroundColor: colors.abyss },
              animation: "slide_from_right",
              animationDuration: 220,
            }}
          >
            <Stack.Screen name="(tabs)" options={{ headerShown: false, title: "Accueil" }} />
            <Stack.Screen name="onboarding" options={{ gestureEnabled: false }} />
            <Stack.Screen name="game/[id]/index" options={{ headerShown: false, gestureEnabled: false }} />
          </Stack>
          {intro ? <LaunchIntro onDone={() => setIntro(false)} /> : null}
          </ActionSheetProvider>
        </ToastProvider>
      </AuthProvider>
    </SafeAreaProvider>
  );
}
