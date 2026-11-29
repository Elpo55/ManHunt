/**
 * Premier lancement en 3 étapes : profil → règles de sécurité (acceptation tracée
 * côté serveur) → autorisations. Rejoué à l'étape « règles » si leur version change.
 */
import { SAFETY_RULES_VERSION, safeNext, toAppError, withNext } from "@traque/shared";
import { Stack, useLocalSearchParams, useRouter } from "expo-router";
import { useState } from "react";
import { View } from "react-native";
import { Guard } from "../components/Guard";
import { ProfileForm } from "../components/ProfileForm";
import { SafetyRules } from "../components/SafetyRules";
import { Button, Notice, Panel, Screen, T, Toggle } from "../components/ui";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { colors, radius, space } from "../theme";

type Step = "profile" | "safety";

function Steps({ current }: { current: 1 | 2 | 3 }) {
  return (
    <View style={{ gap: space.sm }}>
      <T v="label">{`Étape ${current} / 3`}</T>
      <View style={{ flexDirection: "row", gap: 6 }}>
        {[1, 2, 3].map((i) => (
          <View key={i} style={{ flex: 1, height: 4, borderRadius: radius.control, backgroundColor: i <= current ? colors.volt : colors.slate2 }} />
        ))}
      </View>
    </View>
  );
}

function SafetyStep({ onDone }: { onDone: () => void }) {
  const { refreshProfile } = useAuth();
  const [agree, setAgree] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  return (
    <>
      <Steps current={2} />
      <T v="title">Règles de sécurité</T>
      <T v="small">ManHunt se joue dehors, au milieu de personnes qui ne jouent pas. Ces règles s’appliquent à chaque partie, même en pleine course.</T>
      <Panel>
        <SafetyRules />
      </Panel>
      <Toggle label="J’ai lu ces règles et je m’engage à les respecter" value={agree} onChange={setAgree} />
      {error ? <Notice tone="error">{error}</Notice> : null}
      <Button
        label="Accepter et continuer"
        disabled={!agree}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          setError(null);
          try {
            await api.acceptSafetyRules(SAFETY_RULES_VERSION);
            await refreshProfile();
            onDone();
          } catch (e) {
            setError(toAppError(e).message);
          } finally {
            setBusy(false);
          }
        }}
      />
      <T v="caption">Votre acceptation est enregistrée (date et version des règles). Elle vous sera redemandée si les règles changent.</T>
    </>
  );
}

export default function Onboarding() {
  const router = useRouter();
  const { profile } = useAuth();
  const next = safeNext(useLocalSearchParams<{ next?: string }>().next);
  const [step, setStep] = useState<Step>(profile?.username ? "safety" : "profile");
  const finish = () => router.replace(withNext("/permissions", next));
  const afterProfile = () => ((profile?.safety_version ?? 0) >= SAFETY_RULES_VERSION ? finish() : setStep("safety"));

  return (
    <Guard requireProfile={false}>
      <Screen>
        <Stack.Screen options={{ title: step === "profile" ? "Votre profil" : "Avant de jouer" }} />
        {step === "profile" ? (
          <>
            <Steps current={1} />
            <T v="small">Choisissez un pseudo et un avatar. Vous pourrez les changer à tout moment.</T>
            <Panel>
              <ProfileForm submitLabel="Continuer" onSaved={afterProfile} />
            </Panel>
          </>
        ) : (
          <SafetyStep onDone={finish} />
        )}
      </Screen>
    </Guard>
  );
}
