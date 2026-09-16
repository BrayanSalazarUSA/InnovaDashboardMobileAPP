import { MaterialCommunityIcons } from "@expo/vector-icons";
import { useVideoPlayer, VideoView } from "expo-video";
import React from "react";
import {
  ActivityIndicator,
  Image,
  Modal,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type Props = {
  visible: boolean;
  uri: string | null;
  isVideo: boolean;
  title?: string;
  subtitle?: string;
  onClose: () => void;
  /** Opcional: si se pasa, aparece el boton de descargar. */
  onDownload?: () => void;
  downloading?: boolean;
};

/**
 * Ver una evidencia en grande: imagen o video.
 *
 * Usa expo-video y no expo-av porque expo-av quedo obsoleto en SDK 54 y
 * desaparece en el 55. Escribir codigo nuevo contra el seria heredar una
 * migracion.
 */
export default function MediaViewer({
  visible,
  uri,
  isVideo,
  title,
  subtitle,
  onClose,
  onDownload,
  downloading = false,
}: Props) {
  // Solo se carga el video cuando el visor esta abierto: asi no queda un
  // reproductor consumiendo memoria detras de la cuadricula.
  const source = visible && isVideo && uri ? uri : null;

  const player = useVideoPlayer(source, (instance) => {
    instance.loop = false;
    instance.play();
  });

  return (
    <Modal visible={visible} animationType="fade" onRequestClose={onClose} transparent={false}>
      <View className="flex-1 bg-black">
        {/* Cabecera */}
        <View className="flex-row items-center justify-between px-4 pt-14 pb-3">
          <View className="flex-1 pr-3">
            {!!title && (
              <Text className="text-white font-semibold text-base" numberOfLines={1}>
                {title}
              </Text>
            )}
            {!!subtitle && (
              <Text className="text-[#9AA0AA] text-xs mt-0.5" numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>

          <TouchableOpacity onPress={onClose} className="p-2">
            <MaterialCommunityIcons name="close" size={26} color="#fff" />
          </TouchableOpacity>
        </View>

        {/* Contenido */}
        <View className="flex-1 items-center justify-center">
          {!uri ? (
            <ActivityIndicator color="#A67C00" />
          ) : isVideo ? (
            <VideoView
              player={player}
              style={{ width: "100%", height: "100%" }}
              contentFit="contain"
              allowsFullscreen
              nativeControls
            />
          ) : (
            <Image
              source={{ uri }}
              style={{ width: "100%", height: "100%" }}
              resizeMode="contain"
            />
          )}
        </View>

        {/* Pie */}
        {onDownload && (
          <View className="px-4 pb-10 pt-3">
            <TouchableOpacity
              onPress={onDownload}
              disabled={downloading}
              style={{ opacity: downloading ? 0.5 : 1 }}
              className="flex-row items-center justify-center py-3.5 rounded-2xl bg-[#A67C00]"
            >
              <MaterialCommunityIcons name="download" size={19} color="#fff" />
              <Text className="text-white font-bold text-[15px] ml-2">
                {downloading ? "Guardando…" : "Guardar en galería"}
              </Text>
            </TouchableOpacity>
          </View>
        )}
      </View>
    </Modal>
  );
}
