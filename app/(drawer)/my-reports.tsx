import { useAppTheme } from "@/providers/ThemeProvider";
import { LocalDraftReport } from "@/types/LocalDraftReport";
import { Ionicons } from "@expo/vector-icons";
import { useFocusEffect, useRouter } from "expo-router";
import { useCallback, useMemo, useState } from "react";
import { FlatList, Text, TouchableOpacity, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { recordDiagnostic } from "../../utils/diagnostics";
import { DraftService } from "../../services/DraftService";
import DraftReportItem from "../components/common/DraftReportItem";
import Header from "../components/common/Header";
import { useAuth } from "../_providers/AuthProvider";
/* =========================
   TIPOS INTERNOS
========================= */
type ListItem =
  | { type: "separator"; label: string }
  | { type: "draft"; data: LocalDraftReport };

export default function MyReportsScreen() {
  const { themeColor } = useAppTheme();
  const router = useRouter();
  const { user } = useAuth();
  const [drafts, setDrafts] = useState<LocalDraftReport[]>([]);

  /* =========================
     LOAD DRAFTS
  ========================== */
  const loadDrafts = useCallback(async () => {
    try {
      if (!user) {
        setDrafts([]);
        return;
      }

      const data = await DraftService.getAllForUser(
        user.id,
        user.roleName === "Supervisor",
      );
      const list = Array.isArray(data) ? data : [];

      // Un borrador sin fecha rompia el sort y dejaba la pantalla a medias.
      setDrafts(
        [...list].sort((a, b) =>
          String(b?.updatedAt ?? "").localeCompare(String(a?.updatedAt ?? "")),
        ),
      );
    } catch (error) {
      recordDiagnostic({
        level: "error",
        source: "mis-reportes",
        message: "No se pudieron leer los borradores guardados",
        error,
      });
      setDrafts([]);
    }
  }, [user]);

  useFocusEffect(
    useCallback(() => {
      void loadDrafts();
    }, [loadDrafts]),
  );

  /* =========================
     HELPERS
  ========================== */
  const hoursDiff = (date: string) => {
    const diffMs = Date.now() - new Date(date).getTime();
    return diffMs / (1000 * 60 * 60);
  };

  const insets = useSafeAreaInsets();

  /* =========================
     AGRUPAR POR ANTIGÜEDAD
  ========================== */
  const groupedList: ListItem[] = useMemo(() => {
    const recent: LocalDraftReport[] = [];
    const previous: LocalDraftReport[] = [];
    const old: LocalDraftReport[] = [];

    drafts.forEach((draft) => {
      const diffHours = hoursDiff(draft.updatedAt);

      if (diffHours <= 12) {
        recent.push(draft);
      } else if (diffHours <= 72) {
        previous.push(draft);
      } else {
        old.push(draft);
      }
    });

    const result: ListItem[] = [];

    if (recent.length > 0) {
      result.push({ type: "separator", label: "🟢 Recientes" });
      recent.forEach((d) => result.push({ type: "draft", data: d }));
    }

    if (previous.length > 0) {
      result.push({ type: "separator", label: "🟡 Anteriores" });
      previous.forEach((d) => result.push({ type: "draft", data: d }));
    }

    if (old.length > 0) {
      result.push({ type: "separator", label: "🔴 Antiguos" });
      old.forEach((d) => result.push({ type: "draft", data: d }));
    }

    return result;
  }, [drafts]);

  /* =========================
     ACTIONS
  ========================== */
  const openDraft = (draftId: string) => {
    router.push(`/new?draftId=${draftId}`);
  };

  const deleteDraft = async (draftId: string) => {
    await DraftService.delete(draftId);
    loadDrafts();
  };

  const createNewReport = () => {
    router.push("/new");
  };

  /* =========================
     RENDER ITEM
  ========================== */
  const renderItem = ({ item }: { item: ListItem }) => {
    if (item.type === "separator") {
      return (
        <Text className="text-xs uppercase tracking-wide text-[#6A5F3B] dark:text-[#AAB9CD] font-semibold mt-6 mb-2 px-2">
          {item.label}
        </Text>
      );
    }

    return (
      <DraftReportItem
        draft={item.data}
        onOpen={() => openDraft(item.data.localId)}
        onDelete={() => deleteDraft(item.data.localId)}
      />
    );
  };

  /* =========================
     UI
  ========================== */
  return (
    <View className="flex-1 bg-[#F9F7F1] dark:bg-[#0C1422]">
      <Header title="Borradores del celular" />
      <Text className="px-4 pt-3 text-sm text-[#514A3B] dark:text-[#AAB9CD]">Cualquier persona que inicie sesión en este celular puede continuar estos borradores.</Text>

      {drafts.length === 0 ? (
        <View className="flex-1 items-center justify-center px-6">
          <Ionicons name="document-text-outline" size={48} color={themeColor("#C9A13B")} />
          <Text className="mt-3 text-gray-600 dark:text-[#AAB9CD] text-center">
            No hay borradores guardados en este celular.
          </Text>
        </View>
      ) : (
        <FlatList
          data={groupedList}
          keyExtractor={(item, index) =>
            item.type === "separator"
              ? `sep-${item.label}-${index}`
              : item.data.localId
          }
          contentContainerStyle={{ padding: 16, paddingBottom: 120 }}
          renderItem={renderItem}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* BOTÓN NUEVO */}
      <View
        style={{
          position: "absolute",
          left: 16,
          right: 16,
          bottom: insets.bottom + 16, // 👈 evita barra del sistema
        }}
      >
        <TouchableOpacity
          onPress={createNewReport}
          activeOpacity={0.9}
          className="flex-row items-center justify-center bg-[#006bb3] py-4 rounded-2xl shadow-lg"
        >
          <Ionicons
            name="add-circle-outline"
            size={22}
            color={themeColor("#fff")}
            style={{ marginRight: 8 }}
          />
          <Text className="text-white font-semibold text-base">
            Nuevo Reporte
          </Text>
        </TouchableOpacity>
      </View>
    </View>
  );
}
