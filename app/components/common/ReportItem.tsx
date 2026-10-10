import { useAppTheme } from "@/providers/ThemeProvider";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

import UserAvatar from "./UserAvatar";

type Props = {
  report: any;
  onPress?: () => void;
};

const stateStyles = {
  PENDING: { label: "Pendiente", color: "#C9A13B", icon: "clock-outline" },
  IN_PROGRESS: {
    label: "En proceso",
    color: "#2196F3",
    icon: "progress-clock",
  },
  COMPLETED: {
    label: "Terminado",
    color: "#4CAF50",
    icon: "check-circle-outline",
  },
};

export default function ReportItem({ report, onPress }: Props) {
  const { themeStyle, themeColor } = useAppTheme();
  const {
    caseType,
    property,
    madeBy,
    status,
    reportDetails,
    followings,
    evidences,
    incidentDate,
    contributedBy,
    priority,
    incidentLocations,
  } = report;

  const followingsCount = report.followingCount ?? followings?.length ?? 0;
  const evidencesCount = report.evidenceCount ?? evidences?.length ?? 0;
  const incidentLocationsCount =
    report.incidentLocationCount ?? incidentLocations?.length ?? 0;

  /** 🔥 NORMALIZACIÓN Y FALLBACK SEGURO */
  const normalizedStatus = (status || "PENDING").trim().toUpperCase();
  const { label, color, icon } =
    stateStyles[normalizedStatus] || stateStyles["PENDING"];

  return (
    <TouchableOpacity
      onPress={onPress}
      activeOpacity={0.9}
      className="bg-white dark:bg-[#152238] border border-[#F2DEA2] dark:border-[#637A95] rounded-2xl p-4 mb-3 shadow-sm"
    >
      {/* HEADER */}
      <View className="flex-row justify-between items-center mb-2">
        <Text className="text-lg font-semibold text-gray-900 dark:text-[#E8EDF5] mr-2">
          {caseType?.translate || "Caso sin tipo"}{" "}
          {priority === "ALTA" && (
            <MaterialCommunityIcons
              name="alert-circle"
              size={20}
              color={themeColor("#D32F2F")}
            />
          )}
        </Text>

        <View
          className="flex-row items-center px-3 py-1 rounded-full"
          style={themeStyle({ backgroundColor: color + "20" })}
        >
          <MaterialCommunityIcons name={icon} size={16} color={themeColor(color)} />
          <Text className="dark:text-[#E8EDF5]" style={themeStyle({ color, fontWeight: "600", marginLeft: 4 })}>
            {label}
          </Text>
        </View>
      </View>

      {/* PROPERTY & DATE */}
      <View className="flex-row items-center">
        {property?.name && (
          <Text className="text-gray-600 dark:text-[#AAB9CD] text-sm">{property.name}</Text>
        )}
        {incidentDate && (
          <Text className="text-gray-400 dark:text-[#AAB9CD] text-xs ml-2">• {incidentDate}</Text>
        )}
      </View>

      <View className="mt-3">
        {/* FILA: CREADO POR - ATENDIDO POR */}
        <View className="flex-row items-center justify-between">
          {/* CREADO POR */}
          <View className="flex-row items-center gap-2 flex-[1.7]">
            <UserAvatar name={contributedBy?.name} image={contributedBy?.image} size={40} />

            <View className="flex-1">
              <Text className="text-[#6A5F3B] dark:text-[#AAB9CD] text-xs uppercase font-semibold tracking-wide">
                Creado por
              </Text>
              <Text
                className="text-gray-800 dark:text-[#E8EDF5] font-medium text-sm"
                numberOfLines={1}
              >
                {contributedBy?.name || "Sin responsable"}
              </Text>
            </View>
          </View>

          {/* ATENDIDO POR */}
          <View className="flex-row items-center gap-1 flex-[0.7] justify-end">
            {madeBy ? <UserAvatar name={madeBy.name} image={madeBy.image} size={28} /> : null}

            <View className="flex-col items-end max-w-full">
              <Text className="text-[#6A5F3B] dark:text-[#AAB9CD] text-xs uppercase font-semibold tracking-wide">
                Atendido por
              </Text>

              <Text
                className="text-gray-800 dark:text-[#E8EDF5] text-sm font-medium"
                numberOfLines={1}
              >
                {madeBy?.name || "No asignado"}
              </Text>

              {normalizedStatus === "IN_PROGRESS" && (
                <View className="flex-row items-center gap-1">
                  <View className="w-2 h-2 rounded-full bg-blue-400 animate-ping" />
                  <Text className="text-blue-500 dark:text-[#7CC4FF] text-xs font-medium">
                    Trabajando...
                  </Text>
                </View>
              )}

              {normalizedStatus === "COMPLETED" && (
                <Text className="text-green-600 dark:text-[#8BDBAF] text-xs font-medium">
                  Completado ✅
                </Text>
              )}
            </View>
          </View>
        </View>
      </View>

      {/* DESCRIPTION */}
      {reportDetails && (
        <Text className="text-gray-600 dark:text-[#AAB9CD] text-sm mt-3" numberOfLines={2}>
          {reportDetails}
        </Text>
      )}

      {/* FOOTER */}
      <View className="flex-row items-center mt-4 gap-4">
        {followingsCount > 0 && (
          <View className="flex-row items-center">
            <MaterialCommunityIcons name="video-outline" size={17} />
            <Text className="text-[#A67C00] dark:text-[#E0B035] text-xs ml-1">
              {followingsCount} seguimientos
            </Text>
          </View>
        )}

        {evidencesCount > 0 && (
          <View className="flex-row items-center">
            <MaterialCommunityIcons name="folder-outline" size={17} />
            <Text className="text-[#A67C00] dark:text-[#E0B035] text-xs ml-1">
              {evidencesCount} evidencias
            </Text>
          </View>
        )}

        {incidentLocationsCount > 0 && (
          <View className="flex-row items-center">
            <MaterialCommunityIcons name="map-outline" size={17} />
            <Text className="text-[#A67C00] dark:text-[#E0B035] text-xs ml-1">
              {incidentLocationsCount} ubicaciones
            </Text>
          </View>
        )}
      </View>
    </TouchableOpacity>
  );
}
