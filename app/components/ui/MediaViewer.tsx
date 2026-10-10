import { useAppTheme } from "@/providers/ThemeProvider";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import { useEvent } from "expo";
import { useVideoPlayer, VideoView } from "expo-video";
import React from "react";
import {
  ActivityIndicator,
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
  /**
   * Opcional: permite seleccionar sin volver a la cuadricula. Cierra el ciclo
   * "la veo, me convence, la agrego".
   */
  selected?: boolean;
  onToggleSelect?: () => void;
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
  selected = false,
  onToggleSelect,
}: Props) {
  const { themeColor } = useAppTheme();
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
              <Text className="text-[#9AA0AA] dark:text-[#AAB9CD] text-xs mt-0.5" numberOfLines={1}>
                {subtitle}
              </Text>
            )}
          </View>

          <TouchableOpacity onPress={onClose} className="p-2">
            <MaterialCommunityIcons name="close" size={26} color={themeColor("#fff")} />
          </TouchableOpacity>
        </View>

        {/* Contenido */}
        <View className="flex-1 items-center justify-center">
          {!uri ? (
            <ActivityIndicator color={themeColor("#A67C00")} />
          ) : isVideo ? (
            visible ? <VideoPlayback key={uri} uri={uri} /> : null
          ) : (
            <ExpoImage
              source={{ uri }}
              style={{ width: "100%", height: "100%" }}
              contentFit="contain"
              cachePolicy="memory-disk"
              recyclingKey={uri ?? undefined}
            />
          )}
        </View>

        {/* Pie */}
        {(onDownload || onToggleSelect) && (
          <View className="px-4 pb-10 pt-3 flex-row" style={{ gap: 10 }}>
            {onToggleSelect && (
              <TouchableOpacity
                onPress={onToggleSelect}
                style={{ flex: 1 }}
                className={`flex-row items-center justify-center py-3.5 rounded-2xl ${
                  selected ? "bg-[#3A3D44]" : "bg-[#A67C00]"
                }`}
              >
                <MaterialCommunityIcons
                  name={selected ? "check-circle" : "plus-circle-outline"}
                  size={19}
                  color={themeColor("#fff")}
                />
                <Text className="text-white font-bold text-[15px] ml-2">
                  {selected ? "Seleccionada" : "Seleccionar"}
                </Text>
              </TouchableOpacity>
            )}

            {onDownload && (
              <TouchableOpacity
                onPress={onDownload}
                disabled={downloading}
                style={{ opacity: downloading ? 0.5 : 1, width: onToggleSelect ? 58 : undefined, flex: onToggleSelect ? undefined : 1 }}
                className="flex-row items-center justify-center py-3.5 rounded-2xl border border-[#4A4F58] dark:border-[#637A95]"
              >
                <MaterialCommunityIcons name="download" size={20} color={themeColor("#fff")} />
                {!onToggleSelect && (
                  <Text className="text-white font-bold text-[15px] ml-2">
                    {downloading ? "Guardando…" : "Guardar en galería"}
                  </Text>
                )}
              </TouchableOpacity>
            )}
          </View>
        )}
      </View>
    </Modal>
  );
}

function VideoPlayback({ uri }: { uri: string }) {
  const [attempt, setAttempt] = React.useState(0);
  return <VideoPlaybackAttempt key={attempt} uri={uri} onRetry={() => setAttempt((value) => value + 1)} />;
}

function VideoPlaybackAttempt({ uri, onRetry }: { uri: string; onRetry: () => void }) {
  const { themeStyle, themeColor } = useAppTheme();
  const player = useVideoPlayer(uri, (instance) => {
    instance.loop = false;
    instance.play();
  });
  const { status } = useEvent(player, "statusChange", { status: player.status });
  return (
    <View style={{ width: "100%", height: "100%" }}>
      <VideoView
        player={player}
        style={{ width: "100%", height: "100%" }}
        contentFit="contain"
        surfaceType="textureView"
        allowsFullscreen
        nativeControls
      />
      {(status === "loading" || status === "error") && (
        <View style={themeStyle({ position: "absolute", inset: 0, alignItems: "center", justifyContent: "center", backgroundColor: "#000" })}>
          {status === "loading" ? <ActivityIndicator color={themeColor("#fff")} /> : (
            <>
              <Text style={themeStyle({ color: "#fff", textAlign: "center", padding: 20 })}>No se pudo reproducir este video. Intenta de nuevo.</Text>
              <TouchableOpacity onPress={onRetry} accessibilityRole="button" style={{ padding: 16 }}>
                <Text style={themeStyle({ color: "#fff", textDecorationLine: "underline" })}>Reintentar</Text>
              </TouchableOpacity>
            </>
          )}
        </View>
      )}
    </View>
  );
}
