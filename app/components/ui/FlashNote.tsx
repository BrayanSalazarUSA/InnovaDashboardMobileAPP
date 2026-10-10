import { useAppTheme } from "@/providers/ThemeProvider";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useRef } from "react";
import { Animated, Text, View } from "react-native";

export type FlashTone = "ok" | "error";

export type FlashMessage = {
  text: string;
  tone?: FlashTone;
  /** Se usa para volver a mostrar el mismo texto dos veces seguidas. */
  key?: number;
};

type Props = {
  note: FlashMessage | null;
  onDone: () => void;
  /** Separacion desde abajo, para no quedar debajo de la botonera. */
  bottom?: number;
};

const TONES = {
  ok: { bg: "#1F3D2B", icon: "check-circle" as const, accent: "#5DD48B" },
  error: { bg: "#3D1F1F", icon: "alert-circle" as const, accent: "#F08A8A" },
};

/**
 * Confirmacion corta, sin botones. Reemplaza los Alert del sistema, que
 * obligan al agente a tocar "OK" para seguir: en medio de un escaneo eso es
 * un toque de mas por cada tanda de evidencias.
 */
export default function FlashNote({ note, onDone, bottom = 24 }: Props) {
  const { themeStyle, themeColor } = useAppTheme();
  const opacity = useRef(new Animated.Value(0)).current;
  const shift = useRef(new Animated.Value(12)).current;

  useEffect(() => {
    if (!note) return;

    opacity.setValue(0);
    shift.setValue(12);

    Animated.parallel([
      Animated.timing(opacity, { toValue: 1, duration: 160, useNativeDriver: true }),
      Animated.timing(shift, { toValue: 0, duration: 160, useNativeDriver: true }),
    ]).start();

    const timer = setTimeout(() => {
      Animated.timing(opacity, {
        toValue: 0,
        duration: 220,
        useNativeDriver: true,
      }).start(({ finished }) => {
        if (finished) onDone();
      });
    }, note.tone === "error" ? 4200 : 2400);

    return () => clearTimeout(timer);
    // key permite relanzar la animacion con el mismo texto
  }, [note?.key, note?.text, note?.tone]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!note) return null;

  const tone = TONES[note.tone ?? "ok"];

  return (
    <Animated.View
      pointerEvents="none"
      style={{
        position: "absolute",
        left: 16,
        right: 16,
        bottom,
        opacity,
        transform: [{ translateY: shift }],
      }}
    >
      <View
        style={themeStyle({
          flexDirection: "row",
          alignItems: "center",
          backgroundColor: tone.bg,
          borderRadius: 14,
          paddingVertical: 12,
          paddingHorizontal: 14,
          shadowColor: "#000",
          shadowOpacity: 0.28,
          shadowRadius: 14,
          shadowOffset: { width: 0, height: 6 },
          elevation: 8,
        })}
      >
        <MaterialCommunityIcons name={tone.icon} size={20} color={themeColor(tone.accent)} />
        <Text
          style={themeStyle({
            flex: 1,
            marginLeft: 10,
            color: "#F3EFE4",
            fontSize: 13.5,
            fontWeight: "600",
          })}
        >
          {note.text}
        </Text>
      </View>
    </Animated.View>
  );
}
