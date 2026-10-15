import { useAuth } from "@/app/_providers/AuthProvider";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { ActivityIndicator, AppState, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useAppTheme } from "@/providers/ThemeProvider";
import { getDeviceAccessStatus, requestDeviceApproval, type DeviceAccessStatus } from "@/services/deviceAccess";
import { getStoredDeviceNameAsync } from "@/utils/deviceIdentity";
import { onControlledAccessDenied } from "@/utils/controlledTransport";

export default function EquipmentAccessGate({ children }: { children: React.ReactNode }) {
  const { themeStyle } = useAppTheme();
  const { signOut } = useAuth();
  const revoked = useRef(false);
  const [status, setStatus] = useState<DeviceAccessStatus | null>(null);
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(true);
  const [needsName, setNeedsName] = useState(false);
  const [networkDenied, setNetworkDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const checking = useRef(false);
  const submitted = useRef(false);
  const alive = useRef(true);
  const entered = useRef(false);
  const check = useCallback(async () => {
    if (checking.current) return;
    checking.current = true;
    try {
      const next = await getDeviceAccessStatus();
      if (next.status === "REVOKED" || next.status === "REJECTED") revoked.current = true;
      if (next.status === "APPROVED" && revoked.current) {
        try { await signOut(); }
        catch {
          if (alive.current) setError("No se pudo guardar el borrador para volver a ingresar. Conserva la app abierta e intenta nuevamente.");
          return;
        }
        revoked.current = false;
      }
      if (alive.current) { setStatus(next); setNeedsName(false); setNetworkDenied(false); setError(null); }
    } catch (e) {
      if (alive.current) {
        if ((e as Error & { status?: number }).status === 401) { setNeedsName(true); setStatus(null); }
        else if ((e as Error & { status?: number }).status === 403) { setStatus(null); setNeedsName(false); setNetworkDenied(true); setError("Conéctate a la red autorizada de la empresa. Lo comprobaremos automáticamente."); }
        else setError("No pudimos comprobar la autorización. Revisa el Wi-Fi; volveremos a intentarlo automáticamente.");
      }
    } finally { checking.current = false; if (alive.current) setLoading(false); }
  }, [signOut]);
  useEffect(() => {
    alive.current = true;
    void getStoredDeviceNameAsync().then(value => { if (alive.current && value) setName(value); }).catch(() => {});
    void check();
    const timer = setInterval(() => { if (AppState.currentState === "active") void check(); }, 10000);
    const appState = AppState.addEventListener("change", state => { if (state === "active") void check(); });
    const remove = onControlledAccessDenied(() => { void check(); });
    return () => { alive.current = false; clearInterval(timer); appState.remove(); remove(); };
  }, [check]);
  const submit = async () => {
    if (submitted.current || name.trim().length < 2) return;
    submitted.current = true; setLoading(true); setError(null);
    try { const next = await requestDeviceApproval(name); if (alive.current) { setStatus(next); setNeedsName(false); } }
    catch (e) { if (alive.current) setError((e as Error).message || "No se pudo enviar. Intenta nuevamente."); }
    finally { submitted.current = false; if (alive.current) setLoading(false); }
  };
  const approved = status?.status === "APPROVED";
  if (approved) entered.current = true;
  const blocked = status?.status === "REVOKED" || status?.status === "REJECTED";
  return (
    <View style={{ flex: 1 }}>
      {/* Preserve the mounted form and its draft when access changes. */}
      {entered.current && <View style={{ flex: 1 }} pointerEvents={approved ? "auto" : "none"} accessibilityElementsHidden={!approved} importantForAccessibility={approved ? "auto" : "no-hide-descendants"}>{children}</View>}
      {!approved && <View style={themeStyle(styles.overlay)}>
        <View style={themeStyle(styles.card)}>
          <Text style={themeStyle(styles.brand)}>Innova · Autorización del equipo</Text>
          <Text accessibilityRole="header" style={themeStyle(styles.title)}>{networkDenied ? "Conéctate al Wi-Fi de la empresa" : needsName ? "Nombra este celular" : blocked ? "Este equipo necesita autorización" : loading && !status ? "Comprobando autorización…" : "Esperando autorización"}</Text>
          <Text style={themeStyle(styles.body)}>{needsName ? "Escribe el nombre que te indicó el administrador, por ejemplo Mesa 1." : blocked ? "Contacta al administrador. Tus borradores permanecen en este celular." : status ? `${status.requestedName}: la solicitud ya fue enviada. Puedes dejar esta pantalla abierta; continuará automáticamente cuando el administrador la apruebe.` : "Estamos conectando con el servidor de la empresa."}</Text>
          {needsName && <TextInput accessibilityLabel="Nombre del equipo" value={name} onChangeText={setName} maxLength={120} placeholder="Mesa 1" autoCapitalize="words" returnKeyType="done" onSubmitEditing={() => void submit()} editable={!loading} style={themeStyle(styles.input)} />}
          {error && <Text accessibilityLiveRegion="polite" style={themeStyle(styles.error)}>{error}</Text>}
          {loading && <ActivityIndicator color="#A67C00" style={{ marginVertical: 16 }} />}
          {needsName ? <Pressable accessibilityRole="button" disabled={loading || name.trim().length < 2} onPress={() => void submit()} style={[styles.button, { opacity: loading || name.trim().length < 2 ? 0.5 : 1 }]}><Text style={styles.buttonText}>Solicitar autorización</Text></Pressable>
            : <Pressable accessibilityRole="button" disabled={loading} onPress={() => void check()} style={styles.button}><Text style={styles.buttonText}>Comprobar nuevamente</Text></Pressable>}
        </View>
      </View>}
    </View>
  );
}
const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, backgroundColor: "#FFFFFF", justifyContent: "center", alignItems: "center", padding: 24 },
  card: { width: "100%", maxWidth: 440 },
  brand: { color: "#475569", fontSize: 14, marginBottom: 20 },
  title: { color: "#0F172A", fontSize: 26, fontWeight: "700", marginBottom: 16 },
  body: { color: "#475569", fontSize: 16, lineHeight: 24, marginBottom: 20 },
  input: { minHeight: 54, borderWidth: 1, borderColor: "#94A3B8", borderRadius: 12, padding: 14, color: "#0F172A", fontSize: 18, marginBottom: 16 },
  error: { color: "#A33A32", fontSize: 15, lineHeight: 22, marginBottom: 16 },
  button: { backgroundColor: "#A67C00", minHeight: 52, padding: 14, borderRadius: 12, alignItems: "center", justifyContent: "center" },
  buttonText: { color: "#FFFFFF", fontSize: 16, fontWeight: "600" },
});
