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

type Property = {
  id: string;
  name: string;
};

type Props = {
  label?: string;
  properties: Property[];
  selectedId: string;
  onSelect: (id: string) => void;
};

export default function PropertyPicker({
  label = "Property",
  properties,
  selectedId,
  onSelect,
}: Props) {
  const { themeStyle, themeColor } = useAppTheme();
  const [visible, setVisible] = useState(false);
  const [search, setSearch] = useState("");

  const selectedProperty = properties.find((p) => String(p.id) === String(selectedId));
  const filtered = properties.filter((p) =>
    p.name.toLowerCase().includes(search.toLowerCase())
  );

  const handleSelect = (id: string) => {
    onSelect(String(id));
    setVisible(false);
    setSearch("");
  };

  return (
    <View>
      {/* Label */}
      <Text className="font-semibold text-[#A67C00] dark:text-[#E0B035] mb-1">{label}</Text>

      {/* Selector principal */}
      <TouchableOpacity
        activeOpacity={0.9}
        onPress={() => setVisible(true)}
        className="flex-row items-center justify-between border border-[#F2DEA2] dark:border-[#637A95] rounded-xl bg-[#fffbe6] dark:bg-[#0C1422] px-4 py-3 mb-4"
        style={themeStyle({
          shadowColor: "#000",
          shadowOpacity: 0.04,
          shadowRadius: 3,
        })}
      >
        <View className="flex-row items-center gap-2">
          <MaterialCommunityIcons name="office-building" size={20} color={themeColor("#A67C00")} />
          <Text className={`${selectedProperty ? "text-gray-800 dark:text-[#E8EDF5]" : "text-gray-400 dark:text-[#AAB9CD]"} text-base`}>
            {selectedProperty ? selectedProperty.name : "Select property"}
          </Text>
        </View>
        <MaterialCommunityIcons name="chevron-down" size={22} color={themeColor("#A67C00")} />
      </TouchableOpacity>

      {/* Modal con buscador */}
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
                {/* Encabezado */}
                <View className="flex-row items-center mb-3 border border-[#F2DEA2] dark:border-[#637A95] rounded-lg px-3 py-2 bg-[#fffbe6] dark:bg-[#0C1422]">
                  <MaterialCommunityIcons name="magnify" size={20} color={themeColor("#A67C00")} />
                  <TextInput
                    value={search}
                    onChangeText={setSearch}
                    placeholder="Search property..."
                    placeholderTextColor={themeColor("#b5a76a")}
                    className="flex-1 ml-2 text-base text-gray-700 dark:text-[#E8EDF5]"
                  />
                </View>

                {/* Lista */}
                {filtered.length === 0 ? (
                  <Text className="text-center text-gray-400 dark:text-[#AAB9CD] py-4">
                    No properties found
                  </Text>
                ) : (
                  <FlatList
                    data={filtered}
                    keyExtractor={(item) => item.id}
                    renderItem={({ item }) => (
                      <TouchableOpacity
                        onPress={() => handleSelect(item.id)}
                        className={`py-3 px-3 rounded-lg mb-1 ${
                          String(item.id) === String(selectedId) ? "bg-[#F8F3DA] dark:bg-[#1C2D43]" : "bg-white dark:bg-[#152238]"
                        }`}
                      >
                        <Text
                          className={`text-base ${
                            String(item.id) === String(selectedId)
                              ? "text-[#A67C00] dark:text-[#E0B035] font-semibold"
                              : "text-gray-700 dark:text-[#E8EDF5]"
                          }`}
                        >
                          {item.name}
                        </Text>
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
