import { useAppTheme } from "@/providers/ThemeProvider";
import { useState } from "react";
import { Buffer } from "buffer";
import { Ionicons } from "@expo/vector-icons";
import { ScrollView, Text, TextInput, TouchableOpacity, View } from "react-native";
import { MobileAuthError, MobileAuthService } from "@/services/mobileAuth";
import { useAuth } from "../_providers/AuthProvider";

export default function ChangePassword() {
  const { themeStyle, themeColor } = useAppTheme();
  const { user, renewSession, signOut } = useAuth();
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [visible, setVisible] = useState(false);
  const [needsSignIn, setNeedsSignIn] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{ success: boolean; message: string } | null>(null);
  const valid = current.length > 0 && password.length >= 8 && /\p{L}/u.test(password)
    && /\d/.test(password) && Buffer.byteLength(password, "utf8") <= 72
    && password === password.trim() && password === confirmation && password !== current;
  async function save() {
    if (!user || !valid || saving) return;
    setSaving(true);
    setFeedback(null);
    try {
      await MobileAuthService.changePassword(user.id, current, password, confirmation);
      let renewed = true;
      try { await renewSession(password); } catch { renewed = false; }
      setNeedsSignIn(!renewed);
      setCurrent(""); setPassword(""); setConfirmation(""); setVisible(false);
      setFeedback({ success: true, message: renewed
        ? "Contraseña actualizada. Úsala en tu próximo acceso."
        : "Contraseña actualizada. Vuelve a ingresar con la nueva para continuar; tus borradores quedan en este celular." });
    } catch (error) {
      const incorrectCurrentPassword =
        (error instanceof MobileAuthError && error.code === "INVALID_CREDENTIALS")
        || (error instanceof Error && error.message === "Usuario o contraseña incorrectos.");
      setFeedback({
        success: false,
        message: incorrectCurrentPassword
          ? "Tu contraseña actual no es correcta. Revísala e intenta nuevamente."
          : error instanceof Error
            ? error.message
            : "No se pudo cambiar la contraseña. Intenta nuevamente.",
      });
    } finally { setSaving(false); }
  }
  return (
    <ScrollView style={themeStyle({ flex: 1, backgroundColor: "#FFFFFF" })} keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: 24, paddingBottom: 48 }}>
      <View style={{ width: "100%", maxWidth: 560, alignSelf: "center" }}>
        <Text style={themeStyle({ fontSize: 24, fontWeight: "700", color: "#152238" })}>Cambiar contraseña</Text>
        <Text style={themeStyle({ marginTop: 10, marginBottom: 24, lineHeight: 22, color: "#536476" })}>Confirma tu contraseña actual y crea una nueva para {user?.name}.</Text>
        {[
          { label: "Contraseña actual", value: current, set: setCurrent },
          { label: "Nueva contraseña", value: password, set: setPassword },
          { label: "Repite la nueva contraseña", value: confirmation, set: setConfirmation },
        ].map((field, index) => (
          <View key={field.label} style={{ marginBottom: 20 }}>
            <Text style={themeStyle({ marginBottom: 8, color: "#536476", fontWeight: "600" })}>{field.label}</Text>
            <TextInput
              accessibilityLabel={field.label}
              value={field.value}
              onChangeText={value => { field.set(value); setFeedback(null); }}
              editable={!saving}
              secureTextEntry={!visible}
              autoCapitalize="none"
              autoCorrect={false}
              textContentType={index === 0 ? "password" : "newPassword"}
              autoComplete={index === 0 ? "current-password" : "new-password"}
              returnKeyType={index === 2 ? "done" : "next"}
              onSubmitEditing={index === 2 ? () => void save() : undefined}
              style={themeStyle({ minHeight: 54, borderWidth: 1, borderColor: "#DCE3EB", borderRadius: 12, backgroundColor: "white", color: "#152238", padding: 14, fontSize: 16 })}
            />
          </View>
        ))}
        <TouchableOpacity accessibilityRole="button" accessibilityLabel={visible ? "Ocultar contraseñas" : "Mostrar contraseñas"} onPress={() => setVisible(!visible)} style={{ minHeight: 48, flexDirection: "row", alignItems: "center", gap: 8 }}>
          <Ionicons name={visible ? "eye-off-outline" : "eye-outline"} size={20} color={themeColor("#006BB3")} />
          <Text style={themeStyle({ color: "#006BB3" })}>{visible ? "Ocultar contraseñas" : "Mostrar contraseñas"}</Text>
        </TouchableOpacity>
        <Text style={themeStyle({ marginVertical: 16, lineHeight: 22, color: "#536476" })}>Mínimo 8 caracteres, una letra y un número. Debe ser diferente a la actual, sin espacios al principio o al final.</Text>
        {feedback ? <Text accessibilityRole="alert" style={themeStyle({ marginBottom: 16, lineHeight: 22, color: feedback.success ? "#1D5D43" : "#8A1C13" })}>{feedback.message}</Text> : null}
        {needsSignIn ? <TouchableOpacity accessibilityRole="button" onPress={() => void signOut().catch(() => setFeedback({ success: false, message: "No se pudo guardar el trabajo antes de cerrar. Intenta nuevamente." }))} style={{ minHeight: 48, justifyContent: "center", marginBottom: 16 }}><Text style={themeStyle({ color: "#006BB3", fontWeight: "700" })}>Volver a ingresar</Text></TouchableOpacity> : null}
        <TouchableOpacity accessibilityRole="button" disabled={!valid || saving || needsSignIn} onPress={() => void save()} style={themeStyle({ minHeight: 54, borderRadius: 12, backgroundColor: valid && !saving ? "#006BB3" : "#69757D", alignItems: "center", justifyContent: "center" })}>
          <Text style={themeStyle({ color: "white", fontWeight: "700" })}>{saving ? "Actualizando…" : "Guardar contraseña"}</Text>
        </TouchableOpacity>
      </View>
    </ScrollView>
  );
}
