import { useAppTheme } from "@/providers/ThemeProvider";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect } from "@react-navigation/native";
import * as Clipboard from "expo-clipboard";
import React, { useCallback, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  getStoredDeviceIdAsync,
  getStoredDeviceNameAsync,
} from "../../utils/deviceIdentity";

import {
  clearDiagnosticEntries,
  DiagnosticEntry,
  getAppVersionLabel,
  getDiagnosticEntries,
} from "../../utils/diagnostics";
import { resolveApiBaseUrl } from "../../utils/apiBaseUrl";
import { getStoredExpoPushTokenAsync } from "../../utils/pushNotifications";
import AppVersionFooter from "../_components/AppVersionFooter";

const API_URL = resolveApiBaseUrl();

function formatTimestamp(value: string) {
  return new Date(value).toLocaleString("es-CO", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });
}

function getLevelPalette(level: DiagnosticEntry["level"]) {
  switch (level) {
    case "error":
    default:
      return {
        bg: "#FEF2F2",
        border: "#FECACA",
        text: "#B91C1C",
        label: "Error",
      };
  }
}

export default function DiagnosticsScreen() {
  const { themeStyle, themeColor } = useAppTheme();
  const [entries, setEntries] = useState<DiagnosticEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [pushToken, setPushToken] = useState<string | null>(null);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [deviceName, setDeviceName] = useState<string | null>(null);
  const [identityCopied, setIdentityCopied] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);

  const loadEntries = useCallback(async () => {
    try {
      const results = await Promise.allSettled([
        getDiagnosticEntries(),
        getStoredExpoPushTokenAsync(),
        getStoredDeviceIdAsync(),
        getStoredDeviceNameAsync(),
      ]);

      const [nextEntries, storedToken, storedDeviceId, storedDeviceName] = results;
      setEntries(nextEntries.status === "fulfilled" ? nextEntries.value : []);
      setPushToken(storedToken.status === "fulfilled" ? storedToken.value : null);
      setDeviceId(storedDeviceId.status === "fulfilled" ? storedDeviceId.value : null);
      setDeviceName(storedDeviceName.status === "fulfilled" ? storedDeviceName.value : null);
      setLoadError(
        results.some((result) => result.status === "rejected")
          ? "No pudimos leer algunos datos guardados. Pulsa Actualizar para intentar de nuevo."
          : null,
      );
      setIdentityCopied(false);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      setLoading(true);
      void loadEntries();
    }, [loadEntries]),
  );

  const handleRefresh = useCallback(() => {
    setRefreshing(true);
    void loadEntries();
  }, [loadEntries]);

  const handleClear = useCallback(() => {
    Alert.alert(
      "Limpiar diagnostico",
      "Se borraran los errores guardados en este celular.",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Borrar",
          style: "destructive",
          onPress: async () => {
            await clearDiagnosticEntries();
            setEntries([]);
          },
        },
      ],
    );
  }, []);

  return (
    <ScrollView
      className="flex-1 bg-[#F9F7F1] dark:bg-[#0C1422]"
      contentContainerStyle={{ padding: 16, paddingBottom: 36 }}
      refreshControl={
        <RefreshControl refreshing={refreshing} onRefresh={handleRefresh} />
      }
    >
      {loadError ? (
        <Text accessibilityRole="alert" style={themeStyle({ color: "#B42318", marginBottom: 16 })}>
          {loadError}
        </Text>
      ) : null}
      <View className="rounded-[28px] border border-[#E7DFC4] dark:border-[#637A95] bg-white dark:bg-[#152238] p-5">
        <View className="flex-row items-start justify-between">
          <View className="flex-1 pr-3">
            <Text className="text-2xl font-semibold text-[#111827] dark:text-[#E8EDF5]">
              Diagnostico de la app
            </Text>
            <Text className="mt-2 text-[#6B7280] dark:text-[#AAB9CD] leading-5">
              Identifica este celular y revisa los errores guardados en la app.
            </Text>
          </View>
          <View className="h-12 w-12 items-center justify-center rounded-2xl bg-[#FFF1C7] dark:bg-[#332B19]">
            <Ionicons name="bug-outline" size={24} color={themeColor("#A67C00")} />
          </View>
        </View>
      </View>
      <View className="mt-4 rounded-[28px] border border-[#E7DFC4] dark:border-[#637A95] bg-white dark:bg-[#152238] p-5">
        <Text className="text-lg font-semibold text-[#111827] dark:text-[#E8EDF5]">Este celular</Text>
        <Text className="mt-2 text-sm leading-5 text-[#5B6472] dark:text-[#AAB9CD]">
          Compara este nombre y este ID con los dispositivos destino del protocolo en el dashboard.
        </Text>
        <Text className="mt-4 text-sm text-[#5B6472] dark:text-[#AAB9CD]">Nombre asignado en la app</Text>
        <Text selectable className="mt-1 text-xl font-semibold text-[#0F172A] dark:text-[#E8EDF5]">
          {loading ? "Cargando…" : deviceName || "Pendiente de configurar"}
        </Text>
        <Text className="mt-4 text-sm text-[#5B6472] dark:text-[#AAB9CD]">ID del dispositivo</Text>
        <Text selectable className="mt-1 text-base leading-6 text-[#0F172A] dark:text-[#E8EDF5]">
          {loading ? "Cargando…" : deviceId || "Sin identificador guardado"}
        </Text>
        <Text className="mt-4 text-sm text-[#5B6472] dark:text-[#AAB9CD]">Fecha de registro</Text>
        <Text className="mt-1 text-sm text-[#0F172A] dark:text-[#E8EDF5]">No disponible en este celular</Text>
        <Text className="mt-1 text-xs leading-5 text-[#5B6472] dark:text-[#AAB9CD]">
          La app no conserva esta fecha localmente.
        </Text>
        <TouchableOpacity
          accessibilityRole="button"
          accessibilityLabel="Copiar nombre e ID del dispositivo"
          disabled={loading || !deviceId}
          onPress={async () => {
            try {
              await Clipboard.setStringAsync(`Nombre: ${deviceName || "Pendiente de configurar"}\nID: ${deviceId}`);
              setIdentityCopied(true);
            } catch {
              Alert.alert("No se pudo copiar", "Mantén presionado el nombre o el ID para copiarlo.");
            }
          }}
          className="mt-4 flex-row items-center justify-center rounded-[20px] border border-[#D7DCE5] dark:border-[#637A95] py-3"
          style={{ opacity: loading || !deviceId ? 0.45 : 1, minHeight: 48 }}
        >
          <Ionicons name={identityCopied ? "checkmark-outline" : "copy-outline"} size={18} color={themeColor("#475569")} />
          <Text accessibilityLiveRegion="polite" className="ml-2 font-semibold text-[#475569] dark:text-[#7CC4FF]">
            {identityCopied ? "Datos copiados" : "Copiar nombre e ID"}
          </Text>
        </TouchableOpacity>
      </View>
      <View className="mt-4 flex-row gap-3">
        <TouchableOpacity
          onPress={handleRefresh}
          className="flex-1 flex-row items-center justify-center rounded-[20px] border border-[#D7DCE5] dark:border-[#637A95] bg-white dark:bg-[#152238] py-4"
        >
          <Ionicons name="refresh-outline" size={18} color={themeColor("#475569")} />
          <Text className="ml-2 font-semibold text-[#475569] dark:text-[#7CC4FF]">Actualizar</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={handleClear}
          className="flex-1 flex-row items-center justify-center rounded-[20px] border border-[#F3C7C7] dark:border-[#637A95] bg-[#FFF4F4] dark:bg-[#152238] py-4"
        >
          <Ionicons name="trash-outline" size={18} color={themeColor("#B42318")} />
          <Text className="ml-2 font-semibold text-[#B42318] dark:text-[#FFA7A7]">Limpiar</Text>
        </TouchableOpacity>
      </View>
      <View className="mt-5 rounded-[28px] border border-[#E7DFC4] dark:border-[#637A95] bg-white dark:bg-[#152238] p-5">
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-[#111827] dark:text-[#E8EDF5]">
            Errores recientes
          </Text>
          <Text className="text-sm text-[#8A7355] dark:text-[#AAB9CD]">
            {entries.length} guardados
          </Text>
        </View>

        {loading ? (
          <ActivityIndicator color={themeColor("#C9A13B")} style={{ marginVertical: 20 }} />
        ) : entries.length === 0 ? (
          <View className="rounded-[22px] border border-dashed border-[#D7D0BA] dark:border-[#637A95] bg-[#FFFCF5] dark:bg-[#152238] px-4 py-8">
            <Text className="text-center text-[#7A7464] dark:text-[#AAB9CD]">
              Todavia no hay errores guardados en este dispositivo.
            </Text>
          </View>
        ) : (
          entries.map((entry) => {
            const palette = getLevelPalette(entry.level);

            return (
              <View
                key={entry.id}
                className="mb-3 rounded-[22px] border p-4"
                style={themeStyle({
                  borderColor: palette.border,
                  backgroundColor: "#FFFFFF",
                })}
              >
                <View className="flex-row items-center justify-between">
                  <View
                    className="rounded-full px-3 py-1"
                    style={themeStyle({ backgroundColor: palette.bg })}
                  >
                    <Text
                      style={themeStyle({ color: palette.text })}
                      className="font-semibold"
                    >
                      {palette.label}
                    </Text>
                  </View>
                  <Text className="text-xs text-[#8A7355] dark:text-[#AAB9CD]">
                    {formatTimestamp(entry.timestamp)}
                  </Text>
                </View>

                <Text className="mt-3 text-base font-semibold text-[#111827] dark:text-[#E8EDF5]">
                  {entry.message}
                </Text>
                <Text className="mt-2 text-sm text-[#5B6472] dark:text-[#AAB9CD]">
                  Fuente: {entry.source}
                </Text>
                <Text className="mt-1 text-sm text-[#5B6472] dark:text-[#AAB9CD]">
                  Version: {entry.appVersion} • {entry.platform}
                </Text>

                {entry.extra ? (
                  <Text className="mt-3 text-sm leading-5 text-[#475569] dark:text-[#7CC4FF]">
                    {entry.extra}
                  </Text>
                ) : null}

                {entry.stack ? (
                  <View className="mt-3 rounded-[18px] bg-[#F8FAFC] dark:bg-[#152238] p-3">
                    <Text className="text-xs leading-5 text-[#64748B] dark:text-[#AAB9CD]">
                      {entry.stack}
                    </Text>
                  </View>
                ) : null}
              </View>
            );
          })
        )}
      </View>
      <View className="mt-5 rounded-[28px] border border-[#D8E4F3] dark:border-[#637A95] bg-white dark:bg-[#152238] p-5">
        <View className="mb-4 flex-row items-center justify-between">
          <Text className="text-lg font-semibold text-[#111827] dark:text-[#E8EDF5]">
            Estado tecnico
          </Text>
          <Text className="text-sm text-[#64748B] dark:text-[#AAB9CD]">
            Para validar pushes y backend
          </Text>
        </View>
        <View className="space-y-3">
          <View className="rounded-[20px] bg-[#F8FAFC] dark:bg-[#152238] px-4 py-3 border border-[#E2E8F0] dark:border-[#637A95]">
            <Text className="text-xs uppercase tracking-[0.16em] text-[#64748B] dark:text-[#AAB9CD]">
              Version actual
            </Text>
            <Text className="mt-1 text-sm font-semibold text-[#0F172A] dark:text-[#E8EDF5]">
              {getAppVersionLabel()}
            </Text>
          </View>

          <View className="rounded-[20px] bg-[#F8FAFC] dark:bg-[#152238] px-4 py-3 border border-[#E2E8F0] dark:border-[#637A95]">
            <Text className="text-xs uppercase tracking-[0.16em] text-[#64748B] dark:text-[#AAB9CD]">
              Backend activo
            </Text>
            <Text className="mt-1 text-sm font-semibold text-[#0F172A] dark:text-[#E8EDF5]">
              {API_URL}
            </Text>
          </View>
          <View className="rounded-[20px] bg-[#F8FAFC] dark:bg-[#152238] px-4 py-3 border border-[#E2E8F0] dark:border-[#637A95]">
            <Text className="text-xs uppercase tracking-[0.16em] text-[#64748B] dark:text-[#AAB9CD]">
              Token guardado en el celular
            </Text>
            <Text className="mt-1 text-sm font-semibold text-[#0F172A] dark:text-[#E8EDF5]">
              {pushToken || "No registrado todavia"}
            </Text>
          </View>
        </View>
      </View>
      <AppVersionFooter />
    </ScrollView>
  );
}
