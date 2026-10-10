import { useAppTheme } from "@/providers/ThemeProvider";
import { ReportImage } from "@/app/(drawer)/new";
import { galleryEvidence } from "@/utils/galleryEvidence";
import { countReportEvidence } from "@/utils/reportEvidence";
import {
  PcCapture,
  captureFileUrl,
  captureThumbnailUrl,
  captureTime,
} from "@/services/evidenceCaptures";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import * as ImagePicker from "expo-image-picker";
import React from "react";
import {
  ActivityIndicator,
  Alert,
  Dimensions,
  Linking,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import MediaViewer from "./MediaViewer";
import PcEvidencePicker from "./PcEvidencePicker";
import VideoPoster from "./VideoPoster";

type Props = {
  images: ReportImage[];
  setImages: React.Dispatch<React.SetStateAction<ReportImage[]>>;
  label?: string;
  onRemoveRemoteImage?: (image: ReportImage) => Promise<void>;
  maxImages?: number;
  /** Capturas hechas desde los PCs de monitoreo. Opcional: si no se pasan,
   *  el componente se comporta igual que antes. */
  pcCaptures?: PcCapture[];
  setPcCaptures?: React.Dispatch<React.SetStateAction<PcCapture[]>>;
};

const screenWidth = Dimensions.get("window").width;

export default function ImageUploader({
  images,
  setImages,
  label,
  onRemoveRemoteImage,
  maxImages = 10,
  pcCaptures,
  setPcCaptures,
}: Props) {
  const { themeStyle, themeColor } = useAppTheme();
  const [pcPickerVisible, setPcPickerVisible] = React.useState(false);
  const [openingGallery, setOpeningGallery] = React.useState(false);
  const [viewing, setViewing] = React.useState<PcCapture | null>(null);
  const [viewingLocal, setViewingLocal] = React.useState<ReportImage | null>(null);

  const pcEnabled = Boolean(pcCaptures && setPcCaptures);
  const selectedPcCaptures = pcCaptures ?? [];
  const totalEvidences = images.length + selectedPcCaptures.length;
  const limitReached = totalEvidences >= maxImages;

  /* =========================
     📸 GALERÍA DEL CELULAR
  ========================== */
  const abrirGaleria = () =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: true,
      selectionLimit: Math.max(1, maxImages - totalEvidences),
      quality: 0.8,
    });

  const pickImage = async () => {
    if (openingGallery) return;
    setOpeningGallery(true);

    try {
      let result;

      try {
        // Android abre su propio selector de fotos, que NO necesita permiso.
        // Antes se pedia el permiso de la galeria primero y eso agregaba un
        // dialogo y varios segundos de espera cada vez.
        result = await abrirGaleria();
      } catch {
        // Celulares viejos sin ese selector: ahi si hace falta el permiso.
        const permiso = await ImagePicker.requestMediaLibraryPermissionsAsync();
        const puedeAbrir =
          permiso.granted || permiso.accessPrivileges === "limited";

        if (!puedeAbrir) {
          Alert.alert(
            "Sin acceso a fotos y videos",
            permiso.canAskAgain
              ? "Toca Permitir cuando Android lo pregunte para poder adjuntar evidencias."
              : "El acceso a las fotos esta bloqueado. Abre los ajustes de la app y activalo.",
            permiso.canAskAgain
              ? [{ text: "Entendido" }]
              : [
                  { text: "Cancelar", style: "cancel" },
                  {
                    text: "Abrir ajustes",
                    onPress: () => Linking.openSettings(),
                  },
                ],
          );
          return;
        }

        result = await abrirGaleria();
      }

      if (!result.canceled) {
        const newImages: ReportImage[] = result.assets.map(galleryEvidence);

        setImages((prev) => [...prev, ...newImages]);
      }
    } catch {
      Alert.alert("No se pudo abrir la galería", "Intenta seleccionar las fotos y los videos nuevamente.");
    } finally {
      setOpeningGallery(false);
    }
  };

  /* =========================
     ❌ QUITAR
  ========================== */
  const removeImage = async (index: number) => {
    const img = images[index];

    if (img.isRemote && onRemoveRemoteImage) {
      try {
        await onRemoveRemoteImage(img);
      } catch (e) {
        console.error("❌ Error eliminando imagen remota", e);
        Alert.alert("Error", "No se pudo eliminar la imagen del servidor");
        return;
      }
    }

    setImages((prev) => prev.filter((_, i) => i !== index));
  };

  const removePcCapture = (captureId: number) => {
    setPcCaptures?.((prev) => prev.filter((c) => c.id !== captureId));
  };

  /* =========================
     UI
  ========================== */
  const tileSize = (screenWidth - 60) / 2;

  return (
    <View className="mb-6">
      {label && (
        <Text className="font-semibold text-[#A67C00] dark:text-[#E0B035] mb-3 text-base">
          {label}
        </Text>
      )}

      {/* ORIGEN DE LA EVIDENCIA */}
      {pcEnabled ? (
        <View className="flex-row" style={{ gap: 10 }}>
          <TouchableOpacity
            onPress={pickImage}
            disabled={limitReached || openingGallery}
            style={{ flex: 1, opacity: limitReached || openingGallery ? 0.5 : 1 }}
            className="border-2 border-dashed border-[#C9A13B] dark:border-[#A78A46] rounded-2xl bg-[#fffbe6] dark:bg-[#0C1422] px-3 py-5 items-center"
          >
            {openingGallery ? (
              <ActivityIndicator color={themeColor("#A67C00")} size={28} />
            ) : (
              <MaterialCommunityIcons
                name="camera-plus-outline"
                size={28}
                color={themeColor("#A67C00")}
              />
            )}
            <Text className="text-[#A67C00] dark:text-[#E0B035] font-semibold mt-2 text-center text-[13px]">
              {openingGallery ? "Abriendo…" : "Galería del celular"}
            </Text>
            <Text className="text-[#8A7433] dark:text-[#AAB9CD] text-[10px] mt-0.5">Fotos y videos</Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setPcPickerVisible(true)}
            disabled={limitReached}
            style={{ flex: 1, opacity: limitReached ? 0.5 : 1 }}
            className="border-2 border-dashed border-[#7FA0C9] dark:border-[#5486B3] rounded-2xl bg-[#F0F5FB] dark:bg-[#0C1422] px-3 py-5 items-center"
          >
            <MaterialCommunityIcons name="monitor" size={28} color={themeColor("#3C6A9E")} />
            <Text className="text-[#3C6A9E] dark:text-[#7CC4FF] font-semibold mt-2 text-center text-[13px]">
              Evidencias del PC
            </Text>
            <Text className="text-[#7C93AC] dark:text-[#7CC4FF] text-[10px] mt-0.5">
              alta calidad
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          onPress={pickImage}
          disabled={limitReached || openingGallery}
          className="border-2 border-dashed border-[#C9A13B] dark:border-[#A78A46] rounded-2xl bg-[#fffbe6] dark:bg-[#0C1422] p-6 items-center"
        >
          {openingGallery ? (
            <ActivityIndicator color={themeColor("#A67C00")} size={32} />
          ) : (
            <MaterialCommunityIcons
              name="camera-plus-outline"
              size={32}
              color={themeColor("#A67C00")}
            />
          )}
          <Text className="text-[#A67C00] dark:text-[#E0B035] font-semibold mt-2">
            {openingGallery
              ? "Abriendo…"
              : limitReached
                ? "Límite alcanzado"
                : "Seleccionar fotos y videos"}
          </Text>
        </TouchableOpacity>
      )}

      {limitReached && (
        <Text className="text-[#9A8A63] dark:text-[#AAB9CD] text-xs mt-2 text-center">
          Límite de {maxImages} evidencias alcanzado.
        </Text>
      )}

      {/* EVIDENCIAS DEL PC SELECCIONADAS */}
      {selectedPcCaptures.length > 0 && (
        <View className="mt-5">
          <View className="flex-row items-center mb-2">
            <MaterialCommunityIcons name="monitor" size={14} color={themeColor("#3C6A9E")} />
            <Text className="text-[#3C6A9E] dark:text-[#7CC4FF] font-semibold text-xs ml-1.5">
              Desde el PC de monitoreo ({selectedPcCaptures.length})
            </Text>
          </View>

          <View className="flex flex-wrap flex-row justify-between">
            {selectedPcCaptures.map((capture) => (
              <View
                key={`pc-${capture.id}`}
                style={themeStyle({
                  width: tileSize,
                  aspectRatio: 1,
                  borderRadius: 16,
                  marginBottom: 12,
                  overflow: "hidden",
                  borderWidth: 2,
                  borderColor: "#7FA0C9",
                  backgroundColor: "#EAF0F7",
                })}
              >
                {/* Toda la miniatura abre el visor, igual que en el selector:
                    un boton de play que no reproduce confunde. */}
                <TouchableOpacity
                  onPress={() => setViewing(capture)}
                  activeOpacity={0.85}
                  style={{ width: "100%", height: "100%" }}
                >
                  <ExpoImage
                    source={{ uri: captureThumbnailUrl(capture.id) }}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={String(capture.id)}
                  />

                  {capture.captureType === "VIDEO" && (
                    <View
                      style={{
                        position: "absolute",
                        top: 0, left: 0, right: 0, bottom: 0,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                      pointerEvents="none"
                    >
                      <MaterialCommunityIcons
                        name="play-circle"
                        size={38}
                        color={themeColor("rgba(255,255,255,0.92)")}
                      />
                    </View>
                  )}
                </TouchableOpacity>

                <View
                  style={themeStyle({
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    backgroundColor: "rgba(0,0,0,0.6)",
                    paddingVertical: 3,
                    paddingHorizontal: 6,
                  })}
                >
                  <Text style={themeStyle({ color: "#fff", fontSize: 10 })} numberOfLines={1}>
                    {capture.stationName || capture.stationCode} ·{" "}
                    {captureTime(capture.capturedAt)}
                    {capture.captureType === "VIDEO"
                      ? ` · ${capture.durationSeconds ?? 0}s`
                      : ""}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => removePcCapture(capture.id)}
                  style={themeStyle({
                    position: "absolute",
                    top: 8,
                    right: 8,
                    backgroundColor: "rgba(0,0,0,0.6)",
                    borderRadius: 20,
                    padding: 4,
                  })}
                >
                  <MaterialCommunityIcons name="close" size={18} color={themeColor("#fff")} />
                </TouchableOpacity>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* IMÁGENES DEL CELULAR */}
      {images.length > 0 && (
        <View className="mt-3">
          {selectedPcCaptures.length > 0 && (
            <View className="flex-row items-center mb-2">
              <MaterialCommunityIcons
                name="cellphone"
                size={14}
                color={themeColor("#A67C00")}
              />
              <Text className="text-[#A67C00] dark:text-[#E0B035] font-semibold text-xs ml-1.5">
                Desde el celular ({images.length})
              </Text>
            </View>
          )}

          <View className="flex flex-wrap flex-row justify-between">
            {images.map((img, i) => {
              const isVideo = countReportEvidence([img]).videos > 0;
              const displayUri = img.isRemote
                ? img.uri + "?v=" + Date.now()
                : img.uri;

              return (
                <View
                  key={`${displayUri}-${i}`}
                  style={{
                    width: tileSize,
                    aspectRatio: 1,
                    borderRadius: 16,
                    marginBottom: 12,
                    overflow: "hidden",
                  }}
                >
                  {/*
                    Con el <Image> de React Native, una foto de 12 MP ocupa unos
                    48 MB en memoria aunque se vea del tamano de una estampilla:
                    Android la descomprime entera. Con seis o siete fotos la app
                    se pasa del limite y el sistema la cierra sin ningun error
                    de JavaScript. Ese era el cierre "en cualquier momento"
                    despues de agregar fotos.

                    expo-image la decodifica al tamano en que se va a ver y
                    ademas la cachea, asi que la memoria deja de crecer con cada
                    foto que se agrega.
                  */}
                  {isVideo ? (
                    <TouchableOpacity
                      onPress={() => setViewingLocal(img)}
                      accessibilityRole="button"
                      accessibilityLabel={`Reproducir ${img.name || "video"}`}
                      style={themeStyle({ width: "100%", height: "100%", backgroundColor: "#EFE9D8", alignItems: "center", justifyContent: "center", padding: 16 })}
                    >
                      <VideoPoster uri={img.uri} />
                      <MaterialCommunityIcons name="play-circle" size={48} color={themeColor("#FFFFFF")} />
                    </TouchableOpacity>
                  ) : <TouchableOpacity
                    onPress={() => setViewingLocal(img)}
                    accessibilityRole="button"
                    accessibilityLabel="Ver foto"
                    style={{ width: "100%", height: "100%" }}
                  ><ExpoImage
                    source={{ uri: displayUri }}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={displayUri}
                  /></TouchableOpacity>}

                  <TouchableOpacity
                    onPress={() => removeImage(i)}
                    style={themeStyle({
                      position: "absolute",
                      top: 8,
                      right: 8,
                      backgroundColor: "rgba(0,0,0,0.6)",
                      borderRadius: 20,
                      padding: 4,
                    })}
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={18}
                      color={themeColor("#fff")}
                    />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </View>
      )}

      <MediaViewer
        visible={viewingLocal !== null}
        uri={viewingLocal?.uri ?? null}
        isVideo={viewingLocal ? countReportEvidence([viewingLocal]).videos > 0 : false}
        title={viewingLocal?.name || "Evidencia del celular"}
        onClose={() => setViewingLocal(null)}
      />

      <MediaViewer
        visible={viewing !== null}
        uri={viewing ? captureFileUrl(viewing.id) : null}
        isVideo={viewing?.captureType === "VIDEO"}
        title={viewing ? viewing.stationName || viewing.stationCode : undefined}
        subtitle={viewing ? captureTime(viewing.capturedAt) : undefined}
        onClose={() => setViewing(null)}
      />

      {pcEnabled && (
        <PcEvidencePicker
          visible={pcPickerVisible}
          onClose={() => setPcPickerVisible(false)}
          initialSelection={selectedPcCaptures}
          onConfirm={(captures) => setPcCaptures?.(captures)}
          maxSelectable={Math.max(1, maxImages - images.length)}
        />
      )}
    </View>
  );
}
