import { useAppTheme } from "@/providers/ThemeProvider";
import { LocalDraftReport } from "@/types/LocalDraftReport";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Alert, Text, TouchableOpacity, View } from "react-native";

type Props = {
  draft: LocalDraftReport;
  onOpen: () => void;
  onDelete: () => void;
};

/**
 * Un borrador viejo puede traer la fecha vacia o con otro formato, y
 * toLocaleString sobre una fecha invalida ensucia la tarjeta o revienta segun
 * el motor. Mejor un texto neutro que una pantalla caida.
 */
function formatEdited(value: string | undefined) {
  if (!value) return "sin fecha";

  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "sin fecha";

  try {
    return date.toLocaleString();
  } catch {
    return date.toISOString().slice(0, 16).replace("T", " ");
  }
}

export default function DraftReportItem({ draft, onOpen, onDelete }: Props) {
  const { themeColor } = useAppTheme();
  return (
    <TouchableOpacity
      onPress={onOpen}
      activeOpacity={0.9}
      className="bg-white dark:bg-[#152238] border border-[#E4D8B4] dark:border-[#637A95] rounded-2xl p-4 mb-3 shadow-sm"
    >
      {/* =======================
          HEADER
      ======================= */}
      <View className="flex-row justify-between items-start">
        <View className="flex-1 pr-2">
          <Text className="text-xs uppercase tracking-wide text-[#6A5F3B] dark:text-[#AAB9CD] font-semibold">
            {draft.propertyName || "Propiedad no seleccionada"}
          </Text>

          <Text
            className="text-lg font-semibold text-gray-900 dark:text-[#E8EDF5] mt-1"
            numberOfLines={2}
          >
            {draft.incidentLabel || "Incidente sin definir"}
          </Text>
        </View>

        {/* DELETE */}
        <TouchableOpacity
          onPress={() => {
            Alert.alert(
              "Eliminar borrador",
              "¿Deseas eliminar este reporte guardado?",
              [
                { text: "Cancelar", style: "cancel" },
                {
                  text: "Eliminar",
                  style: "destructive",
                  onPress: onDelete,
                },
              ],
            );
          }}
          hitSlop={10}
        >
          <Ionicons name="trash-outline" size={20} color={themeColor("#C62828")} />
        </TouchableOpacity>
      </View>

      {/* =======================
          BADGES
      ======================= */}
      <View className="flex-row items-center gap-3 mt-3">
        <View className="flex-row items-center bg-[#FFF3E0] dark:bg-[#1C2D43] px-3 py-1 rounded-full">
          <MaterialCommunityIcons
            name="file-document-edit-outline"
            size={14}
            color={themeColor("#A67C00")}
          />
          <Text className="text-xs text-[#A67C00] dark:text-[#E0B035] ml-1 font-semibold">
            Borrador
          </Text>
        </View>

        {Boolean(draft.isHighPriority) && (
          <View className="flex-row items-center bg-[#FDECEA] dark:bg-[#0C1422] px-3 py-1 rounded-full">
            <Ionicons name="alert-circle" size={14} color={themeColor("#D32F2F")} />
            <Text className="text-xs text-[#D32F2F] dark:text-[#FFA7A7] ml-1 font-semibold">
              Prioridad Alta
            </Text>
          </View>
        )}
      </View>

      {/* =======================
          MONITOR
      ======================= */}
      <View className="flex-row items-center mt-3">
        <MaterialCommunityIcons
          name="account-outline"
          size={18}
          color={themeColor("#6A5F3B")}
        />
        <Text className="text-sm text-gray-700 dark:text-[#E8EDF5] ml-2" numberOfLines={1}>
          {draft.monitorName || "Monitor no asignado"}
        </Text>
      </View>

      <Text className="text-xs text-[#514A3B] dark:text-[#AAB9CD] mt-2">Iniciado por {draft.ownerUserName || "Sin registro"}{draft.lastEditedByUserName ? ` · Continuado por ${draft.lastEditedByUserName}` : ""}</Text>
      {draft.submittedReportId ? <Text className="text-xs text-[#8A1C13] dark:text-[#FFA7A7] mt-2">Reporte #{draft.submittedReportId} creado; pendiente de completar el envío.</Text> : null}
      {/* =======================
          DESCRIPTION
      ======================= */}
      <Text className="text-gray-600 dark:text-[#AAB9CD] text-sm mt-2" numberOfLines={2}>
        {draft.description || "Sin descripción aún"}
      </Text>

      {/* =======================
          FOOTER
      ======================= */}
      <Text className="text-xs text-gray-400 dark:text-[#AAB9CD] mt-3">
        Última edición: {formatEdited(draft.updatedAt)}
      </Text>
    </TouchableOpacity>
  );
}
