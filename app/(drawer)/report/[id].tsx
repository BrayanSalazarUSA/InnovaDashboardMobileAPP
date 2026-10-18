import { useAppTheme } from "@/providers/ThemeProvider";
import UserAvatar from "@/app/components/common/UserAvatar";
import Header from "@/app/components/common/Header";
import EvidencesGallery from "@/app/components/ui/EvidencesGallery";
import IncidentLocationsViewer from "@/app/components/ui/IncidentLocationsViewer";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import React, { useState } from "react";
import { useAuth } from "../../_providers/AuthProvider";
import {
  ActivityIndicator,
  Alert,
  BackHandler,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { ApiService } from "../../../services/api";
const BUCKET_URL = process.env.EXPO_PUBLIC_BUCKET;

const statusLabels = {
  PENDING: { label: "Pendiente", color: "#C9A13B" },
  IN_PROGRESS: { label: "En proceso", color: "#2196F3" },
  COMPLETED: { label: "Completado", color: "#4CAF50" },
};

export default function ReportDetail() {
  const { themeStyle, themeColor } = useAppTheme();
  const { user } = useAuth();
  const { id } = useLocalSearchParams();
  const [report, setReport] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const router = useRouter();

  // 6 horas tiene de plazo
  const canEditOrDelete = (createdAt: string | null | undefined, hours = 6) => {
    if (!createdAt) return false;

    const createdDate = new Date(createdAt.replace(" ", "T")); // convertir string → Date
    const now = new Date();

    const diffMs = now.getTime() - createdDate.getTime();
    const diffHours = diffMs / (1000 * 60 * 60);

    return diffHours <= hours;
  };

  useFocusEffect(
    React.useCallback(() => {
      let isActive = true;

      const loadReport = async () => {
        try {
          setLoading(true);
          const data = await ApiService.getReportById(id);
          if (isActive) setReport(data);
        } catch (e) {
          console.error("Error recargando reporte:", e);
        } finally {
          if (isActive) setLoading(false);
        }
      };

      // Cargar cada vez que la pantalla se enfoca
      loadReport();

      // Control del botón físico de retroceso
      const onBackPress = () => {
        router.replace("/(drawer)");
        return true;
      };

      const subscription = BackHandler.addEventListener(
        "hardwareBackPress",
        onBackPress,
      );

      // Cleanup
      return () => {
        isActive = false;
        subscription.remove();
      };
    }, [id, router]),
  );
  const handleDelete = async () => {
    Alert.alert(
      "Confirmar eliminación",
      "¿Estás seguro de eliminar este reporte?",
      [
        { text: "Cancelar", style: "cancel" },
        {
          text: "Eliminar",
          style: "destructive",
          onPress: async () => {
            try {
              await ApiService.deleteReport(
                id,
                report?.contributedBy?.id || report?.madeBy?.id || 0,
              );
              Alert.alert("✅ Eliminado", "Reporte eliminado correctamente.");
              router.replace("/(drawer)");
            } catch {
              Alert.alert("❌ Error", "No se pudo eliminar el reporte.");
            }
          },
        },
      ],
    );
  };

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-[#F9F7F1] dark:bg-[#0C1422]">
        <ActivityIndicator size="large" color={themeColor("#C9A13B")} />
        <Text className="text-gray-600 dark:text-[#AAB9CD] mt-3">Cargando reporte...</Text>
      </View>
    );
  }

  if (!report) return <View style={themeStyle({ flex: 1, backgroundColor: "white", padding: 24, justifyContent: "center" })}><Text style={themeStyle({ color: "#152238", fontSize: 18 })}>El reporte ya no está disponible.</Text><TouchableOpacity onPress={() => router.replace("/(drawer)")} style={{ minHeight: 48, marginTop: 16, justifyContent: "center" }}><Text style={themeStyle({ color: "#006BB3", fontWeight: "700" })}>Volver a reportes</Text></TouchableOpacity></View>;

  const { label, color } = statusLabels[report.status as keyof typeof statusLabels] || statusLabels.PENDING;

  const roleName = user?.roleName?.toLowerCase();
  const canEditAnyReport = roleName === "supervisor" || roleName === "admin";
  const isResponsible = String(report.contributedBy?.id) === String(user?.id);
  const isEditAllowed = canEditAnyReport || (isResponsible && canEditOrDelete(report.createdAt));
  const isDeleteAllowed = canEditOrDelete(report.createdAt);

  return (
    <View className="flex-1 bg-[#F9F7F1] dark:bg-[#0C1422] mb-16">
      <Header title="Detalle del Reporte" onBack={() => router.replace("/")} />

      <ScrollView className="p-4">
        {/* Encabezado principal */}

        {/* Encabezado principal */}
        <View className="bg-white dark:bg-[#152238] rounded-xl p-4 mb-4 shadow-sm flex-row items-center justify-between">
          {/* Izquierda: Título + estado */}
          <View className="flex-1">
            <Text className="text-[18px] font-semibold text-gray-900 dark:text-[#E8EDF5] mb-1">
              {report.caseType.translate}
            </Text>
            <View
              className="self-start px-3 py-[2px] rounded-full"
              style={themeStyle({ backgroundColor: color + "20" })}
            >
              <Text className="dark:text-[#E8EDF5]" style={themeStyle({ color, fontWeight: "600", fontSize: 12 })}>
                {label}
              </Text>
            </View>
          </View>

          {/* Derecha: Botones de acción */}

          <View className="flex-row items-center gap-3">
            {/* EDITAR */}
            <TouchableOpacity
              disabled={!isEditAllowed}
              className={`p-2 rounded-full ${isEditAllowed ? "bg-[#F5F2E8] dark:bg-[#1C2D43]" : "bg-gray-300 dark:bg-[#1C2D43]"}`}
              onPress={() => router.push(`/new?id=${report.id}`)}
              style={{ opacity: isEditAllowed ? 1 : 0.5 }}
            >
              <MaterialCommunityIcons
                name="pencil-outline"
                size={20}
                color={themeColor(isEditAllowed ? "#C9A13B" : "#777")}
              />
            </TouchableOpacity>

            {/* ELIMINAR */}
            <TouchableOpacity
              disabled={!isDeleteAllowed}
              onPress={() => handleDelete()}
              className={`p-2 rounded-full ${isDeleteAllowed ? "bg-[#F5F2E8] dark:bg-[#1C2D43]" : "bg-gray-300 dark:bg-[#1C2D43]"}`}
              style={{ opacity: isDeleteAllowed ? 1 : 0.5 }}
            >
              <MaterialCommunityIcons
                name="delete-outline"
                size={20}
                color={themeColor(isDeleteAllowed ? "#E53935" : "#777")}
              />
            </TouchableOpacity>
          </View>
        </View>

        {/* Información principal */}
        <View className="bg-white dark:bg-[#152238] rounded-2xl p-4 mb-4 shadow-sm border border-[#EDE8D3] dark:border-[#637A95]">
          <InfoRow label="Propiedad" value={report.property.name} />
          <InfoRow label="Fecha" value={report.incidentDate} />
          <InfoRow
            label="Tiempo"
            value={`${report.incidentStartTime} - ${report.incidentEndTime}`}
          />
          <InfoRow label="Detalles del reporte" value={report.reportDetails} />
          <Text className="dark:text-[#E8EDF5]"> </Text>
        </View>

        {/* Personas involucradas */}
        {/* Personas involucradas */}
        <View className="bg-white dark:bg-[#152238] rounded-2xl p-4 mb-4 shadow-sm border border-[#EDE8D3] dark:border-[#637A95]">
          {/* Título */}
          <SectionTitle text="Personas involucradas" />

          <View style={{ marginTop: 16, gap: 16 }}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <UserAvatar name={report.contributedBy?.name} image={report.contributedBy?.image} size={48} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={themeStyle({ fontSize: 12, color: "#536476" })}>Reportado por</Text>
                <Text style={themeStyle({ color: "#152238", fontSize: 16, lineHeight: 22, fontWeight: "600", marginTop: 3 })}>{report.contributedBy?.name || "Sin responsable"}</Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <UserAvatar name={report.madeBy?.name} image={report.madeBy?.image} size={48} />
              <View style={{ flex: 1, minWidth: 0 }}>
                <Text style={themeStyle({ fontSize: 12, color: "#536476" })}>Atendido por</Text>
                <Text style={themeStyle({ color: "#152238", fontSize: 16, lineHeight: 22, fontWeight: "600", marginTop: 3 })}>{report.madeBy?.name || "Sin asignar"}</Text>
              </View>
            </View>
          </View>
        </View>

        {/* Seguimientos */}
        <View className="bg-white dark:bg-[#152238] rounded-2xl p-4 mb-6 shadow-sm border border-[#EDE8D3] dark:border-[#637A95]">
          <SectionTitle text="Seguimientos" />

          {report.followings?.length > 0 ? (
            report.followings.map((f: any, index: number) => (
              <View
                key={f.id || index}
                className="bg-[#F9F7F1] dark:bg-[#0C1422] rounded-xl p-3 mb-3 border border-[#E4D8B4] dark:border-[#637A95]"
              >
                {/* Encabezado con cámara y hora */}
                <View className="flex-row items-center justify-between mb-1">
                  <View className="flex-row items-center">
                    <MaterialCommunityIcons
                      name="cctv"
                      size={18}
                      color={themeColor("#A67C00")}
                      style={{ marginRight: 6 }}
                    />
                    <Text className="text-gray-900 dark:text-[#E8EDF5] font-semibold">
                      {f.camera || "Cámara desconocida"}
                    </Text>
                  </View>

                  <View className="flex-row items-center">
                    <Ionicons
                      name="time-outline"
                      size={15}
                      color={themeColor("#6A5F3B")}
                      style={{ marginRight: 4 }}
                    />
                    <Text className="text-xs text-gray-700 dark:text-[#E8EDF5] font-medium">
                      {f?.time || "Sin Hora"}
                    </Text>
                  </View>
                </View>

                {/* Descripción */}
                <Text className="text-gray-800 dark:text-[#E8EDF5] text-sm mb-1">
                  {f.description || "Sin descripción registrada."}
                </Text>

                {/* Tipo de hora (si aplica) */}
                <View className="self-start px-2 py-0.5 rounded-full bg-[#EDE8D3] dark:bg-[#1C2D43]">
                  <Text className="text-[11px] text-[#6A5F3B] dark:text-[#AAB9CD] font-medium">
                    {f?.category || "EE.UU"}
                  </Text>
                </View>
              </View>
            ))
          ) : (
            <Text className="text-gray-500 dark:text-[#AAB9CD] text-center italic mt-2">
              No hay seguimientos registrados aún.
            </Text>
          )}
        </View>
        <EvidencesGallery report={report} BUCKET_URL={BUCKET_URL} />
        {/* Ubicaciones del incidente */}
        {report?.incidentLocations?.length > 0 && (
          <View className="bg-white dark:bg-[#152238] rounded-2xl p-4 mb-6 shadow-sm border border-[#EDE8D3] dark:border-[#637A95]">
            <SectionTitle text="Ubicaciones del incidente" />

            <IncidentLocationsViewer
              property={report.property}
              locations={report.incidentLocations}
            />
          </View>
        )}
      </ScrollView>
    </View>
  );
}

function InfoRow({ label, value }: { label: string; value: string }) {
  return (
    <Text className="text-gray-700 dark:text-[#E8EDF5] text-[14px] mb-1">
      <Text className="font-semibold dark:text-[#E8EDF5]">{label}: </Text>
      {value}
    </Text>
  );
}

function SectionTitle({ text }: { text: string }) {
  return (
    <Text className="text-[#6A5F3B] dark:text-[#AAB9CD] text-xs uppercase font-semibold tracking-wide mb-1">
      {text}
    </Text>
  );
}
