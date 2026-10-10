import { useAppTheme } from "@/providers/ThemeProvider";
import { Ionicons } from "@expo/vector-icons";
import { Text, TouchableOpacity, View } from "react-native";

type Props = {
  title: string;
  onBack?: () => void;
  onClear?: () => void;
  icon?: keyof typeof Ionicons.glyphMap;
};

export default function Header({
  title,
  onBack,
  onClear,
  icon = "menu-outline",
}: Props) {
  const { themeColor } = useAppTheme();
  return (
    <View
      style={{ padding: 6 }}
      className="bg-[#F9F7F1] dark:bg-[#0C1422] border-b border-[#E4D8B4] dark:border-[#637A95] shadow-sm px-4 flex-row items-center justify-between"
    >
      {/* Botón atrás */}
      {onBack ? (
        <TouchableOpacity
          onPress={onBack}
          className="p-2 rounded-full active:opacity-80"
        >
          <Ionicons name="chevron-back" size={24} color={themeColor("#A67C00")} />
        </TouchableOpacity>
      ) : (
        <View className="w-8" />
      )}

      {/* Título */}
      <Text className="text-[#070c14] dark:text-[#E8EDF5] font-semibold text-lg flex-1 text-center">
        {title}
      </Text>

      {/* Acciones derecha */}
      <View className="flex-row items-center gap-2">
        {onClear && (
          <TouchableOpacity
            onPress={onClear}
            className="p-2 rounded-full active:opacity-80"
          >
            <Ionicons
              name="refresh-outline" // 🧹 limpiar
              size={20}
              color={themeColor("green")}
            />
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
