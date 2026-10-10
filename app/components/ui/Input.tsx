import { useAppTheme } from "@/providers/ThemeProvider";
import React from "react";
import { TextInput } from "react-native";

export default function Input({ ...props }) {
  const { themeColor } = useAppTheme();
  return (
    <TextInput
      {...props}
      className="bg-white dark:bg-[#152238] border border-gray-200 dark:border-[#637A95] rounded-xl px-4 py-3 text-gray-800 dark:text-[#E8EDF5] shadow-sm"
      placeholderTextColor={themeColor("#aaa")}
    />
  );
}
