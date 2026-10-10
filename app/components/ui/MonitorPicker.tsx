import { useAppTheme } from "@/providers/ThemeProvider";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useState } from "react";
import {
    FlatList,
    Modal,
    Text,
    TextInput,
    TouchableOpacity,
    TouchableWithoutFeedback,
    View,
} from "react-native";

import UserAvatar from "../common/UserAvatar";

type Monitor = {
  id: number | string;
  name: string;
  email: string;
  image?: string;
  rol?: {
    id: number;
    rolName: string;
  };
  numOfReportsUser?: number;
  numOfCollaborations?: number;
};

type Props = {
  label?: string;
  monitors: Monitor[];
  selectedId: number | string | null;
  onSelect: (id: any) => void;
  disabled?: boolean;
  helperText?: string;
};

export default function MonitorPicker({
  label = "Monitor",
  monitors,
  selectedId,
  onSelect,
  disabled = false,
  helperText,
}: Props) {
  const { themeStyle, themeColor } = useAppTheme();
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState("");

  const selectedMonitor = monitors.find(
    (m) => String(m.id) === String(selectedId),
  );
  const filtered = monitors.filter((m) =>
    m.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (id: number | string) => {
    onSelect(id);
    setVisible(false);
    setSearch("");
  };

  return (
    <View>
      {/* Label */}
      <Text className="font-semibold text-[#A67C00] dark:text-[#E0B035] mb-1">{label}</Text>

      {/* Caja del selector */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => {
          if (!disabled) setVisible(true);
        }}
        disabled={disabled}
        accessibilityRole="button"
        accessibilityState={{ disabled }}
        accessibilityLabel={
          selectedMonitor
            ? `${label}: ${selectedMonitor.name}`
            : `${label}: sin seleccionar`
        }
        className={`flex-row items-center justify-between border rounded-xl px-4 py-3 ${helperText ? "mb-1" : "mb-4"} ${
          disabled
            ? "border-[#D8D4C8] dark:border-[#637A95] bg-[#F2F0EA] dark:bg-[#1C2D43]"
            : "border-[#F2DEA2] dark:border-[#637A95] bg-[#fffbe6] dark:bg-[#0C1422]"
        }`}
        style={themeStyle({
          shadowColor: "#000",
          shadowOpacity: 0.05,
          shadowRadius: 3,
        })}
      >
        <View className="flex-row items-center gap-2">
          {selectedMonitor ? <UserAvatar name={selectedMonitor.name} image={selectedMonitor.image} size={32} /> : <MaterialCommunityIcons name="account-circle-outline" size={22} color={themeColor("#A67C00")} />}
          <Text className={`${selectedMonitor ? "text-gray-800 dark:text-[#E8EDF5]" : "text-gray-400 dark:text-[#AAB9CD]"} text-base`}>
            {selectedMonitor ? selectedMonitor.name : "Seleccionar monitor"}
          </Text>
        </View>
        <MaterialCommunityIcons
          name={disabled ? "lock-outline" : "chevron-down"}
          size={20}
          color={themeColor(disabled ? "#6B7280" : "#A67C00")}
        />
      </TouchableOpacity>

      {helperText ? (
        <Text className="mb-4 text-xs leading-4 text-[#6B675C] dark:text-[#AAB9CD]">
          {helperText}
        </Text>
      ) : null}

      {/* Modal con buscador y lista */}
      <Modal
        visible={visible}
        animationType="fade"
        transparent
        onRequestClose={() => setVisible(false)}
      >
        <TouchableWithoutFeedback onPress={() => setVisible(false)}>
          <View className="flex-1 bg-black/40 justify-center px-6">
            <TouchableWithoutFeedback>
              <View className="bg-white dark:bg-[#152238] rounded-2xl p-4 max-h-[70%]">
                {/* Buscador */}
                <View className="flex-row items-center mb-3 border border-[#F2DEA2] dark:border-[#637A95] rounded-lg px-3 py-2 bg-[#fffbe6] dark:bg-[#0C1422]">
                  <MaterialCommunityIcons name="magnify" size={20} color={themeColor("#A67C00")} />
                  <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Buscar monitor…"
                    placeholderTextColor={themeColor("#b5a76a")}
                    className="flex-1 ml-2 text-base text-gray-700 dark:text-[#E8EDF5]"
                  />
                </View>

                {/* Lista */}
                {filtered.length === 0 ? (
                  <Text className="text-center text-gray-400 dark:text-[#AAB9CD] py-4">
                    No encontramos monitores
                  </Text>
                ) : (
                  <FlatList
                    data={filtered}
                    keyExtractor={(item) => item.id.toString()}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        onPress={() => handleSelect(item.id)}
                        className={`flex-row items-center py-3 px-3 rounded-lg mb-1 ${
                          String(item.id) === String(selectedId)
                            ? "bg-[#F8F3DA] dark:bg-[#1C2D43]"
                            : "bg-white dark:bg-[#152238]"
                        }`}
                      >
                        {/* Avatar */}
                        <UserAvatar name={item.name} image={item.image} size={40} style={{ marginRight: 12 }} />

                        {/* Info */}
                        <View className="flex-1">
                          <Text
                            className={`text-base ${
                              String(item.id) === String(selectedId)
                                ? "text-[#A67C00] dark:text-[#E0B035] font-semibold"
                                : "text-gray-800 dark:text-[#E8EDF5]"
                            }`}
                          >
                            {item.name}
                          </Text>
                          <Text className="text-xs text-gray-500 dark:text-[#AAB9CD]">
                            {item.rol?.rolName ?? "—"} • {item.numOfReportsUser ?? 0} reportes
                          </Text>
                        </View>
                      </TouchableOpacity>
                    )}
                  />
                )}
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </View>
  );
}
