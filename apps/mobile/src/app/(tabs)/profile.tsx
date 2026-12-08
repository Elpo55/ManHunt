import { formatDuration, toAppError } from "@traque/shared";
import { useRouter } from "expo-router";
import { useEffect, useState } from "react";
import { Alert, View } from "react-native";
import { Guard } from "../../components/Guard";
import { ProfileForm } from "../../components/ProfileForm";
import { EmailCodeForm } from "../../components/EmailCodeForm";
import { LevelBar } from "../../components/LevelBar";
import { ProgressPanels } from "../../components/ProgressPanels";
import { Button, Field, Input, Notice, Panel, Screen, SectionTitle, Stat, T, TeamTag } from "../../components/ui";
import { api } from "../../lib/api";
import { useAuth } from "../../lib/auth";
import { getSupabase } from "../../lib/supabase";
import { colors, space } from "../../theme";

interface Row {
  game_id: string;
  initial_team: "hunter" | "fugitive";
  outcome: "win" | "loss" | "draw";
  captures: number;
  survival_seconds: number;
  distance: number;
  score: number;
  counted: boolean;
}

export default function Profile() {
  const { profile, session, linkEmail, signOut, verifyEmailCode, resendEmailCode, refreshProfile } = useAuth();
  const [linkStep, setLinkStep] = useState<"form" | "code">("form");
  const [confirmDelete, setConfirmDelete] = useState("");
  const [deleting, setDeleting] = useState(false);
  const router = useRouter();
  const [historyResult, setHistoryResult] = useState<{ uid: string; rows: Row[]; error: boolean } | null>(null);
  const [historyAttempt, setHistoryAttempt] = useState(0);
  const uid = session?.user.id;
  const history = historyResult?.uid === uid ? historyResult : null;
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<{ tone: "info" | "error"; text: string } | null>(null);

  useEffect(() => {
    const sb = getSupabase();
    if (!uid || !sb) return;
    const abort = new AbortController();
    void sb.from("game_statistics")
      .select("game_id,initial_team,outcome,captures,survival_seconds,distance,score,counted")
      .eq("user_id", uid)
      .order("created_at", { ascending: false })
      .limit(20)
      .abortSignal(abort.signal)
      .then(({ data, error }) => {
        if (!abort.signal.aborted) setHistoryResult({ uid, rows: (data as Row[] | null) ?? [], error: !!error });
      });
    return () => abort.abort();
  }, [uid, historyAttempt]);

  const p = profile;
  return (
    <Guard>
      <Screen>
        {p ? (
          <>
            <Panel>
              <LevelBar xp={p.xp ?? 0} />
              <View style={{ flexDirection: "row", flexWrap: "wrap", rowGap: space.lg }}>
                <Stat label="Parties" value={p.games_played} />
                <Stat label="Victoires" value={p.wins} sub={p.games_played ? `${Math.round((100 * p.wins) / p.games_played)} %` : undefined} />
                <Stat label="Captures" value={p.captures} />
                <Stat label="Survie cumulée" value={formatDuration(p.survival_seconds)} />
              </View>
            </Panel>
            <ProgressPanels />
            <Panel>
              <SectionTitle>Historique</SectionTitle>
              {!history ? <T v="small">Chargement de l’historique…</T> : history.error ? (
                <>
                  <Notice tone="error">L’historique est indisponible.</Notice>
                  <Button label="Réessayer" small variant="secondary" onPress={() => {
                    setHistoryResult(null);
                    setHistoryAttempt((n) => n + 1);
                  }} />
                </>
              ) : history.rows.length === 0 ? (
                <T v="small">Vos parties terminées apparaîtront ici.</T>
              ) : (
                history.rows.map((h) => (
                  <View key={h.game_id} style={{ flexDirection: "row", alignItems: "center", gap: space.md, minHeight: 44 }}>
                    <T v="small" color={h.outcome === "win" ? colors.fugitive : h.outcome === "loss" ? colors.hunter : colors.fog} style={{ width: 68 }}>
                      {h.outcome === "win" ? "Victoire" : h.outcome === "loss" ? "Défaite" : "Nul"}
                    </T>
                    <TeamTag team={h.initial_team} />
                    <T v="small" style={{ flex: 1 }} numberOfLines={1}>
                      {h.initial_team === "hunter" ? `${h.captures} capt.` : formatDuration(h.survival_seconds)} · {(h.distance / 1000).toFixed(1)} km
                    </T>
                    <T v="num" style={{ fontSize: 15 }}>{h.score}</T>
                  </View>
                ))
              )}
            </Panel>
            <Panel>
              <SectionTitle>Identité</SectionTitle>
              <ProfileForm submitLabel="Enregistrer" />
            </Panel>
            {p.is_guest ? (
              <Panel>
                <SectionTitle>Conserver ce profil</SectionTitle>
                <T v="small">Profil invité : il sera perdu si l’application est désinstallée. Liez un e-mail pour le retrouver partout.</T>
                <Field label="E-mail">
                  <Input value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
                </Field>
                <Field label="Mot de passe" hint="8 caractères minimum.">
                  <Input value={password} onChangeText={setPassword} secureTextEntry />
                </Field>
                {msg ? <Notice tone={msg.tone}>{msg.text}</Notice> : null}
                {linkStep === "code" ? (
                  <EmailCodeForm
                    email={email.trim()}
                    onVerify={async (code) => {
                      await verifyEmailCode(email.trim(), code, "email_change");
                      await refreshProfile();
                      setLinkStep("form");
                      setMsg({ tone: "info", text: "Adresse confirmée : votre profil est conservé sur tous vos appareils." });
                    }}
                    onResend={() => resendEmailCode(email.trim(), "email_change")}
                    submitLabel="Confirmer l'adresse"
                  />
                ) : (
                  <Button
                    label="Lier cet e-mail"
                    variant="secondary"
                    disabled={!email.includes("@") || password.length < 8}
                    onPress={async () => {
                      try {
                        await linkEmail(email.trim(), password);
                        setMsg(null);
                        setLinkStep("code");
                      } catch (e) {
                        setMsg({ tone: "error", text: toAppError(e).message });
                      }
                    }}
                  />
                )}
              </Panel>
            ) : (
              <T v="small">Connecté avec {session?.user.email}</T>
            )}
            <Panel>
              <SectionTitle>Vie privée</SectionTitle>
              <Button label="Confidentialité et données" small variant="secondary" icon="shield" onPress={() => router.push("/privacy")} />
              <T v="small">Supprimer le compte efface définitivement votre profil, vos statistiques, vos succès et vos données de partie. Tapez SUPPRIMER pour confirmer.</T>
              <Input value={confirmDelete} onChangeText={setConfirmDelete} autoCapitalize="characters" placeholder="SUPPRIMER" />
              <Button
                label="Supprimer mon compte"
                small
                variant="danger"
                icon="trash-2"
                loading={deleting}
                disabled={confirmDelete !== "SUPPRIMER"}
                onPress={() =>
                  Alert.alert("Supprimer définitivement ?", "Cette action est irréversible.", [
                    { text: "Annuler", style: "cancel" },
                    {
                      text: "Supprimer",
                      style: "destructive",
                      onPress: async () => {
                        setDeleting(true);
                        try {
                          await api.deleteMyAccount();
                          await signOut().catch(() => undefined);
                          router.replace("/");
                        } catch (e) {
                          setMsg({ tone: "error", text: toAppError(e).message });
                        } finally {
                          setDeleting(false);
                        }
                      },
                    },
                  ])
                }
              />
            </Panel>
            <Button
              label="Se déconnecter"
              variant="danger"
              icon="log-out"
              onPress={() =>
                Alert.alert(
                  "Se déconnecter ?",
                  p.is_guest ? "Profil invité : sans e-mail lié, il ne pourra pas être récupéré." : "Vous pourrez vous reconnecter avec votre e-mail.",
                  [
                    { text: "Annuler", style: "cancel" },
                    {
                      text: "Se déconnecter",
                      style: "destructive",
                      onPress: async () => {
                        try {
                          await signOut();
                          router.replace("/");
                        } catch (e) {
                          Alert.alert("Déconnexion impossible", toAppError(e).message);
                        }
                      },
                    },
                  ],
                )
              }
            />
          </>
        ) : null}
      </Screen>
    </Guard>
  );
}
