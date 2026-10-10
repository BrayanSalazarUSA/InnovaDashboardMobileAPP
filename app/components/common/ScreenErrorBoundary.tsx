import { useAppTheme } from "@/providers/ThemeProvider";
import { Ionicons } from "@expo/vector-icons";
import type { ErrorBoundaryProps } from "expo-router";
import React, { useEffect } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";

import { recordDiagnostic } from "@/utils/diagnostics";

/**
 * Pantalla de respaldo cuando una pantalla falla al dibujarse.
 *
 * Sin esto, un error de JavaScript en una pantalla cierra la app entera: el
 * agente pierde lo que estaba haciendo en mitad del turno y en Diagnostico no
 * queda rastro, porque la app muere antes de poder anotar nada.
 *
 * Ahora el error se guarda en Diagnostico y la pantalla ofrece reintentar, asi
 * el agente vuelve al menu en vez de quedarse sin app.
 */
export default function ScreenErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  const { themeColor } = useAppTheme();
  useEffect(() => {
    recordDiagnostic({
      level: "error",
      source: "pantalla",
      message: error?.message || "Error desconocido al abrir la pantalla",
      error,
    });
  }, [error]);

  return (
    <View className="flex-1 bg-[#F9F7F1] dark:bg-[#0C1422] px-6 pt-16">
      <View className="items-center">
        <Ionicons name="warning-outline" size={44} color={themeColor("#C9A13B")} />
        <Text className="text-lg font-bold text-[#6B5200] dark:text-[#E0B035] mt-3 text-center">
          Esta pantalla no se pudo abrir
        </Text>
        <Text className="text-sm text-[#8A7433] dark:text-[#AAB9CD] mt-2 text-center">
          El resto de la app sigue funcionando. Ya quedo anotado en Diagnostico.
        </Text>
      </View>

      <ScrollView
        className="mt-5 max-h-48 bg-white dark:bg-[#152238] rounded-2xl border border-[#E4D8B4] dark:border-[#637A95] p-3"
        contentContainerStyle={{ paddingBottom: 4 }}
      >
        <Text selectable className="text-xs text-gray-600 dark:text-[#AAB9CD]">
          {error?.message || "Sin detalle"}
        </Text>
      </ScrollView>

      <TouchableOpacity
        onPress={retry}
        activeOpacity={0.9}
        className="flex-row items-center justify-center bg-[#A67C00] py-4 rounded-2xl mt-5"
      >
        <Ionicons name="refresh" size={20} color={themeColor("#fff")} />
        <Text className="text-white font-semibold text-base ml-2">
          Reintentar
        </Text>
      </TouchableOpacity>
    </View>
  );
}
