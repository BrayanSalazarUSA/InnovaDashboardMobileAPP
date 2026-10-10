import { Ionicons } from "@expo/vector-icons";
import {
  DrawerContentScrollView,
  DrawerItemList,
  useDrawerStatus,
} from "@react-navigation/drawer";
import { Drawer } from "expo-router/drawer";
import { useEffect, useState } from "react";
import { Image, Modal, Text, TouchableOpacity, View } from "react-native";

import ScreenErrorBoundary from "../components/common/ScreenErrorBoundary";
import { getAppVersionLabel } from "../../utils/diagnostics";
import { useAuth } from "../_providers/AuthProvider";
import UserAvatar from "../components/common/UserAvatar";
import { OPERATIONAL_COLORS as colors } from "@/constants/operationalTheme";
import { useAppTheme } from "@/providers/ThemeProvider";
import { StatusBar } from "expo-status-bar";

/**
 * expo-router usa este export cuando una pantalla de este grupo falla al
 * dibujarse. Sin el, el error cierra la app entera y no queda rastro.
 */
export { ScreenErrorBoundary as ErrorBoundary };

function AppDrawerContent(props: any) {
  const { themeStyle, themeColor } = useAppTheme();
  const { user, signOut, refreshProfile } = useAuth();
  const drawerStatus = useDrawerStatus();
  const [confirmingSignOut, setConfirmingSignOut] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [signOutError, setSignOutError] = useState<string | null>(null);

  useEffect(() => {
    if (drawerStatus === "open") {
      void refreshProfile().catch(() => {
        // Keep the current profile when the server is unavailable.
      });
    }
  }, [drawerStatus, refreshProfile]);

  const completeSignOut = async () => {
    if (signingOut) return;
    setSigningOut(true);
    try {
      await signOut();
      setConfirmingSignOut(false);
    } catch {
      setSignOutError("No se pudo cerrar la sesión. Intenta nuevamente.");
    } finally {
      setSigningOut(false);
    }
  };

  return (
    <DrawerContentScrollView {...props} contentContainerStyle={{ flexGrow: 1 }}>
      <View style={themeStyle({ marginHorizontal: 12, marginBottom: 16, borderRadius: 16, backgroundColor: colors.blue, padding: 16 })}>
        <View className="flex-row items-center">
          <UserAvatar name={user?.name} image={user?.image} size={52} />
          <View className="ml-3 flex-1">
            <Text style={themeStyle({ fontSize: 16, fontWeight: "700", color: "white" })} numberOfLines={2}>
              {user?.name || "Sin sesión"}
            </Text>
            <Text style={themeStyle({ marginTop: 5, fontSize: 12, color: "white", fontWeight: "500" })}>
              {user?.roleName || ""} · Turno activo
            </Text>
          </View>
          <Ionicons name="shield-checkmark" size={21} color={themeColor(colors.gold)} />
        </View>
      </View>

      <View style={{ flex: 1 }}>
        <DrawerItemList {...props} />
      </View>

      <TouchableOpacity
        onPress={() => {
          setSignOutError(null);
          setConfirmingSignOut(true);
        }}
        activeOpacity={0.8}
        accessibilityRole="button"
        accessibilityLabel="Cerrar sesión y cambiar de usuario"
        style={themeStyle({ marginHorizontal: 16, marginBottom: 16, minHeight: 52, flexDirection: "row", alignItems: "center", justifyContent: "center", borderRadius: 12, borderWidth: 1, borderColor: colors.border, backgroundColor: "white", paddingHorizontal: 16 })}
      >
        <Ionicons name="log-out-outline" size={20} color={themeColor("#8A1C13")} />
        <Text className="ml-2 font-semibold text-[#8A1C13] dark:text-[#FFA7A7]">
          Cerrar sesión
        </Text>
      </TouchableOpacity>
      <Modal
        visible={confirmingSignOut}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!signingOut) setConfirmingSignOut(false);
        }}
      >
        <View style={themeStyle({ flex: 1, backgroundColor: "rgba(0,0,0,0.45)", justifyContent: "center", padding: 24 })}>
          <View style={themeStyle({ backgroundColor: "white", borderRadius: 16, padding: 24, width: "100%", maxWidth: 420, alignSelf: "center" })}>
            <Text style={themeStyle({ fontSize: 20, fontWeight: "700", color: "#1F1A0F" })}>
              Cerrar turno en este dispositivo
            </Text>
            <Text style={themeStyle({ marginTop: 12, lineHeight: 22, color: "#514A3B" })}>
              Los borradores quedan guardados en este celular para el siguiente turno. La siguiente persona deberá ingresar con su propia contraseña.
            </Text>
            {signOutError ? <Text accessibilityRole="alert" style={themeStyle({ marginTop: 12, color: "#8A1C13" })}>{signOutError}</Text> : null}
            <View style={{ marginTop: 20, gap: 12 }}>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={signingOut}
                onPress={() => void completeSignOut()}
                style={themeStyle({ minHeight: 48, justifyContent: "center", alignItems: "center", backgroundColor: "#8A1C13", borderRadius: 12 })}
              >
                <Text style={themeStyle({ color: "white", fontWeight: "700" })}>{signingOut ? "Cerrando sesión…" : "Cerrar sesión"}</Text>
              </TouchableOpacity>
              <TouchableOpacity
                accessibilityRole="button"
                disabled={signingOut}
                onPress={() => setConfirmingSignOut(false)}
                style={{ minHeight: 48, justifyContent: "center", alignItems: "center" }}
              >
                <Text style={themeStyle({ color: "#514A3B", fontWeight: "600" })}>Cancelar</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </DrawerContentScrollView>
  );
}

export default function DrawerLayout() {
  const { themeColor, themeStyle } = useAppTheme();
  const { dark, toggleTheme } = useAppTheme();

  return (
    <>
    <StatusBar style={dark ? "light" : "dark"} />
    <Drawer
      drawerContent={(props) => <AppDrawerContent {...props} />}
      screenOptions={{
        headerShown: true,
        headerTitleAlign: "left",
        drawerActiveTintColor: "#FFFFFF",
        drawerActiveBackgroundColor: colors.blue,
        drawerInactiveTintColor: dark ? "#AAB9CD" : "#334155",
        drawerStyle: { backgroundColor: dark ? "#152238" : colors.background },
        sceneStyle: { backgroundColor: dark ? "#0C1422" : colors.background },
        drawerItemStyle: { borderRadius: 12, marginHorizontal: 12 },
        drawerLabelStyle: { fontSize: 15, fontWeight: "600" },
        headerStyle: { backgroundColor: dark ? "#152238" : colors.gold },
        headerTintColor: dark ? "white" : colors.ink,
        headerTitle: () => (
          <View style={{ flexDirection: "row", alignItems: "center" }}>
            <Image
              source={require("../../assets/images/logo.png")}
              style={{ width: 28, height: 28, marginRight: 10 }}
            />
            <View>
              <Text
                style={themeStyle({
                  fontSize: 18,
                  fontWeight: "600",
                  color: dark ? "#fff" : colors.ink,
                })}
              >
                Innova Dashboard App
              </Text>
              <Text
                style={themeStyle({
                  marginTop: 1,
                  fontSize: 11,
                  fontWeight: "600",
                  color: dark ? "#E7D28B" : colors.goldInk,
                })}
              >
                {getAppVersionLabel()}
              </Text>
            </View>
          </View>
        ),
        headerRight: () => (
          <TouchableOpacity
            onPress={toggleTheme}
            accessibilityRole="button"
            accessibilityLabel={dark ? "Activar modo claro" : "Activar modo oscuro"}
            style={{ marginRight: 8, width: 48, height: 48, alignItems: "center", justifyContent: "center" }}
          >
            <Ionicons
              name={dark ? "moon" : "sunny"}
              size={24}
              color={themeColor(dark ? "#fff" : colors.ink)}
            />
          </TouchableOpacity>
        ),
      }}
    >
      <Drawer.Screen
        name="index"
        options={{
          drawerLabel: "Reportes Pendientes",
          title: "Reportes Pendientes",
          drawerIcon: ({ color, size }) => (
            <Ionicons name="list" color={themeColor(color)} size={size} />
          ),
        }}
      />

      <Drawer.Screen
        name="new"
        options={{
          drawerLabel: "Agregar Reporte",
          title: "Agregar Reporte",
          drawerItemStyle: { display: "none" },
          drawerIcon: ({ color, size }) => (
            <Ionicons name="add-circle-outline" color={themeColor(color)} size={size} />
          ),
        }}
      />

      {/* Oculta detalles */}
      <Drawer.Screen
        name="my-reports"
        options={{
          drawerLabel: "Borradores del celular",
          title: "Borradores del celular",
          drawerIcon: ({ color, size }) => (
            <Ionicons name="folder-outline" color={themeColor(color)} size={size} />
          ),
        }}
      />

      <Drawer.Screen
        name="scans"
        options={{
          drawerLabel: "Escaneos",
          title: "Escaneos",
          drawerIcon: ({ color, size }) => (
            <Ionicons name="images-outline" color={themeColor(color)} size={size} />
          ),
        }}
      />

      <Drawer.Screen
        name="protocols"
        options={{
          drawerLabel: "Protocolos",
          title: "Protocolos",
          drawerIcon: ({ color, size }) => (
            <Ionicons name="alarm-outline" color={themeColor(color)} size={size} />
          ),
        }}
      />
      <Drawer.Screen
        name="attendance"
        options={{
          drawerLabel: "Control horario",
          title: "Control horario",
          drawerIcon: ({ color, size }) => (
            <Ionicons name="time-outline" color={themeColor(color)} size={size} />
          ),
        }}
      />
      <Drawer.Screen
        name="support-tickets"
        options={{
          drawerLabel: "Casos de Soporte",
          title: "Casos de Soporte",
          drawerIcon: ({ color, size }) => (
            <Ionicons name="construct-outline" color={themeColor(color)} size={size} />
          ),
        }}
      />
      <Drawer.Screen
        name="change-password"
        options={{ drawerLabel: "Cambiar contraseña", title: "Cambiar contraseña", drawerIcon: ({ color, size }) => <Ionicons name="key-outline" color={themeColor(color)} size={size} /> }}
      />
      <Drawer.Screen
        name="diagnostics"
        options={{
          drawerLabel: "Diagnostico",
          title: "Diagnostico",
          drawerIcon: ({ color, size }) => (
            <Ionicons name="bug-outline" color={themeColor(color)} size={size} />
          ),
        }}
      />
      <Drawer.Screen
        name="report"
        options={{
          drawerItemStyle: { display: "none" },
        }}
      />
    </Drawer>
    </>
  );
}
