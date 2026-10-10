import { useAppTheme } from "@/providers/ThemeProvider";
import { useEffect, useState } from "react";
import { AppState, Text, View } from "react-native";
import { useAuth } from "../_providers/AuthProvider";

export default function ShiftNotice() {
  const { themeStyle } = useAppTheme();
  const { session, closingError } = useAuth();
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    const listener = AppState.addEventListener("change", state => { if (state === "active") setNow(Date.now()); });
    return () => { clearInterval(timer); listener.remove(); };
  }, []);
  if (!session) return null;
  const warningAt = new Date(session.shiftEndsAt || session.expiresAt).getTime();
  if (now < warningAt && !closingError) return null;
  const remaining = Math.max(0, Math.ceil((new Date(session.expiresAt).getTime() - now) / 60_000));
  return (
    <View style={themeStyle({ backgroundColor: "#FFF0C2", paddingHorizontal: 16, paddingVertical: 12 })} accessibilityLiveRegion="polite">
      <Text style={themeStyle({ color: "#514015", fontWeight: "700" })}>{remaining > 0 ? `Cambio de turno · cierre en ${remaining} min` : "Cerrando turno"}</Text>
      <Text style={themeStyle({ color: "#514015", marginTop: 4, lineHeight: 20 })}>{closingError || (remaining > 0 ? "Termina de enviar tus reportes. Los borradores quedan en este celular para que la siguiente persona los continúe." : "Se guardará el borrador. Si hay un envío en curso, la sesión se cerrará cuando termine.")}</Text>
    </View>
  );
}
