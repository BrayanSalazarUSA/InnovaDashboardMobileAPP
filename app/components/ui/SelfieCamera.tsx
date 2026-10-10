import { useAppTheme } from "@/providers/ThemeProvider";
import { CameraType, CameraView, useCameraPermissions } from "expo-camera";
import { Ionicons } from "@expo/vector-icons";
import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Linking,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { recordDiagnostic } from "../../../utils/diagnostics";

/**
 * Camara dentro de la app para la selfie del turno.
 *
 * Antes se abria la camara del sistema (expo-image-picker). Eso manda la app al
 * fondo, y en celulares con poca memoria Android la mata mientras tanto: el
 * agente tomaba la foto, le daba al chulito y "se cerraba la app".
 *
 * Aqui no se sale de la app en ningun momento, asi que no hay proceso que
 * matar. La foto sale chica a proposito (es una selfie de control horario, no
 * evidencia de camaras) para no gastar memoria de mas.
 */
export default function SelfieCamera({
  visible,
  contextLabel,
  onCancel,
  onCaptured,
}: {
  visible: boolean;
  contextLabel: string;
  onCancel: () => void;
  onCaptured: (uri: string) => void;
}) {
  const { themeColor } = useAppTheme();
  const [permission, requestPermission] = useCameraPermissions();
  const [facing, setFacing] = useState<CameraType>("front");
  const [busy, setBusy] = useState(false);
  const cameraRef = useRef<CameraView | null>(null);
  const insets = useSafeAreaInsets();

  // El boton de disparar quedaba pegado al borde de abajo del celular, justo
  // encima de la barra de gestos. Se sube con el area segura mas un respiro.
  const bottomPadding = Math.max(insets.bottom, 12) + 26;

  // Se pide el permiso apenas se abre la camara: un toque menos para el agente.
  useEffect(() => {
    if (!visible) return;
    if (!permission) return;
    if (permission.granted || !permission.canAskAgain) return;

    void requestPermission();
  }, [visible, permission, requestPermission]);

  const tomarFoto = async () => {
    if (busy) return;
    setBusy(true);

    try {
      const foto = await cameraRef.current?.takePictureAsync({
        quality: 0.5,
        imageType: "jpg",
        shutterSound: false,
      });

      if (foto?.uri) {
        onCaptured(foto.uri);
        return;
      }

      recordDiagnostic({
        source: "SelfieCamera.takePicture",
        message: "La camara no devolvio ninguna foto.",
      });
    } catch (error) {
      recordDiagnostic({
        source: "SelfieCamera.takePicture",
        message: "Fallo al tomar la selfie con la camara de la app.",
        error,
      });
    } finally {
      setBusy(false);
    }
  };

  const renderCuerpo = () => {
    if (!permission) {
      return (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color={themeColor("#FFFFFF")} />
        </View>
      );
    }

    if (!permission.granted) {
      return (
        <View className="flex-1 items-center justify-center px-8">
          <Ionicons name="camera-outline" size={44} color={themeColor("#F2D98D")} />
          <Text className="text-white text-lg font-semibold mt-4 text-center">
            Permiso de camara
          </Text>
          <Text className="text-[#D8D3C6] dark:text-[#AAB9CD] text-sm mt-2 text-center leading-5">
            Necesitamos la camara para la selfie del {contextLabel}.
          </Text>

          <TouchableOpacity
            onPress={() => {
              if (permission.canAskAgain) void requestPermission();
              else void Linking.openSettings();
            }}
            className="bg-[#C9A13B] rounded-2xl px-6 py-3 mt-6"
          >
            <Text className="text-white font-semibold">
              {permission.canAskAgain ? "Dar permiso" : "Abrir ajustes"}
            </Text>
          </TouchableOpacity>
        </View>
      );
    }

    return (
      <>
        <CameraView
          ref={cameraRef}
          facing={facing}
          style={{ flex: 1 }}
          // La foto se sube tal cual: no hace falta pedirle mas resolucion.
          animateShutter={false}
        />

        <View
          className="absolute bottom-0 left-0 right-0 pt-7 items-center bg-black/45"
          style={{ paddingBottom: bottomPadding }}
        >
          <Text className="text-[#E8E2D2] text-sm mb-6">
            Selfie del {contextLabel}
          </Text>

          <View className="flex-row items-center justify-center w-full px-10">
            <TouchableOpacity
              onPress={onCancel}
              disabled={busy}
              className="w-14 h-14 rounded-full items-center justify-center bg-white/15 dark:bg-[#152238]/15"
            >
              <Ionicons name="close" size={24} color={themeColor("#FFFFFF")} />
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => void tomarFoto()}
              disabled={busy}
              activeOpacity={0.85}
              className="w-20 h-20 rounded-full items-center justify-center bg-white dark:bg-[#152238] mx-10"
              style={{ opacity: busy ? 0.6 : 1 }}
            >
              {busy ? (
                <ActivityIndicator color={themeColor("#A67C00")} />
              ) : (
                <View className="w-16 h-16 rounded-full border-4 border-[#C9A13B] dark:border-[#A78A46]" />
              )}
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() =>
                setFacing((actual) => (actual === "front" ? "back" : "front"))
              }
              disabled={busy}
              className="w-14 h-14 rounded-full items-center justify-center bg-white/15 dark:bg-[#152238]/15"
            >
              <Ionicons name="camera-reverse-outline" size={24} color={themeColor("#FFFFFF")} />
            </TouchableOpacity>
          </View>
        </View>
      </>
    );
  };

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onCancel}
      statusBarTranslucent
    >
      <View className="flex-1 bg-black">{renderCuerpo()}</View>
    </Modal>
  );
}
