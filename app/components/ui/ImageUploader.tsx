import { ReportImage } from "@/app/(drawer)/new";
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
  const [pcPickerVisible, setPcPickerVisible] = React.useState(false);
  const [openingGallery, setOpeningGallery] = React.useState(false);
  const [viewing, setViewing] = React.useState<PcCapture | null>(null);

  const pcEnabled = Boolean(pcCaptures && setPcCaptures);
  const selectedPcCaptures = pcCaptures ?? [];
  const totalEvidences = images.length + selectedPcCaptures.length;
  const limitReached = totalEvidences >= maxImages;

  /* =========================
     📸 GALERÍA DEL CELULAR
  ========================== */
  const abrirGaleria = () =>
    ImagePicker.launchImageLibraryAsync({
      mediaTypes: ["images"],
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
            "Sin acceso a las fotos",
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
        const newImages: ReportImage[] = result.assets.map((a) => ({
          uri: a.uri,
          type: a.mimeType || "image/jpeg",
          name: a.fileName || `evidence_${Date.now()}.jpg`,
          file: a.file,
          isRemote: false,
        }));

        setImages((prev) => [...prev, ...newImages]);
      }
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
        <Text className="font-semibold text-[#A67C00] mb-3 text-base">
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
            className="border-2 border-dashed border-[#C9A13B] rounded-2xl bg-[#fffbe6] px-3 py-5 items-center"
          >
            {openingGallery ? (
              <ActivityIndicator color="#A67C00" size={28} />
            ) : (
              <MaterialCommunityIcons
                name="camera-plus-outline"
                size={28}
                color="#A67C00"
              />
            )}
            <Text className="text-[#A67C00] font-semibold mt-2 text-center text-[13px]">
              {openingGallery ? "Abriendo…" : "Galería del celular"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => setPcPickerVisible(true)}
            disabled={limitReached}
            style={{ flex: 1, opacity: limitReached ? 0.5 : 1 }}
            className="border-2 border-dashed border-[#7FA0C9] rounded-2xl bg-[#F0F5FB] px-3 py-5 items-center"
          >
            <MaterialCommunityIcons name="monitor" size={28} color="#3C6A9E" />
            <Text className="text-[#3C6A9E] font-semibold mt-2 text-center text-[13px]">
              Evidencias del PC
            </Text>
            <Text className="text-[#7C93AC] text-[10px] mt-0.5">
              alta calidad
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <TouchableOpacity
          onPress={pickImage}
          disabled={limitReached || openingGallery}
          className="border-2 border-dashed border-[#C9A13B] rounded-2xl bg-[#fffbe6] p-6 items-center"
        >
          {openingGallery ? (
            <ActivityIndicator color="#A67C00" size={32} />
          ) : (
            <MaterialCommunityIcons
              name="camera-plus-outline"
              size={32}
              color="#A67C00"
            />
          )}
          <Text className="text-[#A67C00] font-semibold mt-2">
            {openingGallery
              ? "Abriendo…"
              : limitReached
                ? "Límite alcanzado"
                : "Seleccionar imágenes"}
          </Text>
        </TouchableOpacity>
      )}

      {limitReached && (
        <Text className="text-[#9A8A63] text-xs mt-2 text-center">
          Límite de {maxImages} evidencias alcanzado.
        </Text>
      )}

      {/* EVIDENCIAS DEL PC SELECCIONADAS */}
      {selectedPcCaptures.length > 0 && (
        <View className="mt-5">
          <View className="flex-row items-center mb-2">
            <MaterialCommunityIcons name="monitor" size={14} color="#3C6A9E" />
            <Text className="text-[#3C6A9E] font-semibold text-xs ml-1.5">
              Desde el PC de monitoreo ({selectedPcCaptures.length})
            </Text>
          </View>

          <View className="flex flex-wrap flex-row justify-between">
            {selectedPcCaptures.map((capture) => (
              <View
                key={`pc-${capture.id}`}
                style={{
                  width: tileSize,
                  aspectRatio: 1,
                  borderRadius: 16,
                  marginBottom: 12,
                  overflow: "hidden",
                  borderWidth: 2,
                  borderColor: "#7FA0C9",
                  backgroundColor: "#EAF0F7",
                }}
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
                        color="rgba(255,255,255,0.92)"
                      />
                    </View>
                  )}
                </TouchableOpacity>

                <View
                  style={{
                    position: "absolute",
                    bottom: 0,
                    left: 0,
                    right: 0,
                    backgroundColor: "rgba(0,0,0,0.6)",
                    paddingVertical: 3,
                    paddingHorizontal: 6,
                  }}
                >
                  <Text style={{ color: "#fff", fontSize: 10 }} numberOfLines={1}>
                    {capture.stationName || capture.stationCode} ·{" "}
                    {captureTime(capture.capturedAt)}
                    {capture.captureType === "VIDEO"
                      ? ` · ${capture.durationSeconds ?? 0}s`
                      : ""}
                  </Text>
                </View>

                <TouchableOpacity
                  onPress={() => removePcCapture(capture.id)}
                  style={{
                    position: "absolute",
                    top: 8,
                    right: 8,
                    backgroundColor: "rgba(0,0,0,0.6)",
                    borderRadius: 20,
                    padding: 4,
                  }}
                >
                  <MaterialCommunityIcons name="close" size={18} color="#fff" />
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
                color="#A67C00"
              />
              <Text className="text-[#A67C00] font-semibold text-xs ml-1.5">
                Desde el celular ({images.length})
              </Text>
            </View>
          )}

          <View className="flex flex-wrap flex-row justify-between">
            {images.map((img, i) => {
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
                  <ExpoImage
                    source={{ uri: displayUri }}
                    style={{ width: "100%", height: "100%" }}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    recyclingKey={displayUri}
                  />

                  <TouchableOpacity
                    onPress={() => removeImage(i)}
                    style={{
                      position: "absolute",
                      top: 8,
                      right: 8,
                      backgroundColor: "rgba(0,0,0,0.6)",
                      borderRadius: 20,
                      padding: 4,
                    }}
                  >
                    <MaterialCommunityIcons
                      name="close"
                      size={18}
                      color="#fff"
                    />
                  </TouchableOpacity>
                </View>
              );
            })}
          </View>
        </View>
      )}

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
