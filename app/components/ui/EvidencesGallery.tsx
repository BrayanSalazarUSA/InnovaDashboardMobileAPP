import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import React, { useEffect, useState } from "react";
import { Text, TouchableOpacity, View } from "react-native";
import MediaViewer from "./MediaViewer";

export default function EvidencesGallery({ report, BUCKET_URL }: any) {
  const [selected, setSelected] = useState<{ uri: string; isVideo: boolean } | null>(null);
  const [evidences, setEvidences] = useState<any[]>([]);
  const [refreshKey, setRefreshKey] = useState(Date.now()); // 🔑 Fuerza recarga de imágenes

  const resolveEvidenceUri = (evidence: any) => {
    const raw = evidence?.url || evidence?.path || evidence?.uri || "";

    if (!raw) return "";
    if (raw.startsWith("http")) return raw;
    return `${BUCKET_URL}${raw}`;
  };

  /**
   * Poster del video. Las capturas hechas desde los PCs traen su miniatura
   * guardada (thumbnailPath). Para las que vienen del celular no hay ninguna,
   * asi que se busca una imagen con el mismo numero de secuencia: la app de
   * captura nombra los archivos "1-foto.jpg" / "1-video.mp4".
   */
  const sequenceOf = (evidence: any) => {
    const source = `${evidence?.name || ""} ${evidence?.path || ""}`;
    return source.match(/(?:^|[\s/])(\d+)-/)?.[1] || "";
  };

  const resolveThumbUri = (evidence: any, all: any[]) => {
    const own = evidence?.thumbnailPath;
    if (own) return own.startsWith("http") ? own : `${BUCKET_URL}${own}`;

    const sequence = sequenceOf(evidence);
    if (!sequence) return "";

    const poster = all.find(
      (other) => !isVideoEvidence(other) && sequenceOf(other) === sequence,
    );

    return poster ? resolveEvidenceUri(poster) : "";
  };

  /**
   * El backend guarda type como "image" o "video"; si viniera vacio, la
   * extension del archivo decide.
   */
  const isVideoEvidence = (evidence: any) => {
    const type = String(evidence?.type || "").toLowerCase();
    if (type.includes("video")) return true;

    const raw = String(evidence?.url || evidence?.path || evidence?.uri || "").toLowerCase();
    return /\.(mp4|mov|m4v|webm)(\?|$)/.test(raw);
  };

  useEffect(() => {
    if (report?.evidences?.length) {
      setEvidences(report.evidences);
      setRefreshKey(Date.now()); // 🔁 Refresca imágenes cada vez que cambia el reporte
    } else {
      setEvidences([]);
    }
    return () => {
      setSelected(null);
      setEvidences([]);
    };
  }, [report?.id, report?.evidences]);

  if (!report) return null;

  return (
    <View className="mt-3">
      <Text className="text-[#6A5F3B] text-xs uppercase font-semibold tracking-wide mb-2">
        Evidencias{evidences.length > 0 ? ` (${evidences.length})` : ""}
      </Text>

      {/* Miniaturas */}
      <View className="flex-row flex-wrap justify-between">
        {evidences.length > 0 ? (
          evidences.map((e, i) => {
            const uri = `${resolveEvidenceUri(e)}?v=${refreshKey}`;
            const isVideo = isVideoEvidence(e);
            const thumbUri = isVideo ? resolveThumbUri(e, evidences) : "";

            return (
              <TouchableOpacity
                key={e.id || i}
                activeOpacity={0.9}
                className="mb-3"
                style={{ width: "48%" }}
                onPress={() => setSelected({ uri, isVideo })}
              >
                {isVideo ? (
                  // Un <Image> con un mp4 dentro sale como recuadro en blanco,
                  // por eso el poster va aparte y el mp4 solo se abre al tocar.
                  <View className="w-full aspect-square rounded-xl border border-[#EDE8D3] bg-[#20242B] items-center justify-center overflow-hidden">
                    {thumbUri ? (
                      <ExpoImage
                        source={{ uri: thumbUri }}
                        style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        recyclingKey={thumbUri}
                      />
                    ) : null}

                    <View
                      style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0 }}
                      className="items-center justify-center"
                    >
                      <MaterialCommunityIcons
                        name="play-circle"
                        size={44}
                        color="rgba(255,255,255,0.92)"
                      />
                      {!thumbUri && (
                        <Text className="text-[#C9CDD4] text-[11px] mt-1.5">Video</Text>
                      )}
                    </View>
                  </View>
                ) : (
                  // El tamano va en el View, no en el ExpoImage: expo-image no
                  // entiende className (NativeWind no lo mapea), y sin ancho ni
                  // alto la foto se dibujaba de 0 px, o sea invisible. Asi
                  // desaparecieron las fotos del detalle en la v3.2.4.
                  <View className="w-full aspect-square rounded-xl border border-[#EDE8D3] bg-[#F4F1E6] overflow-hidden">
                    <ExpoImage
                      key={`${uri}-${i}`}
                      source={{ uri }}
                      style={{ width: "100%", height: "100%" }}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      recyclingKey={uri}
                    />
                  </View>
                )}
              </TouchableOpacity>
            );
          })
        ) : (
          <Text className="text-gray-500 text-center w-full mb-4 italic">
            No hay evidencias registradas.
          </Text>
        )}
      </View>

      <MediaViewer
        visible={selected !== null}
        uri={selected?.uri ?? null}
        isVideo={selected?.isVideo ?? false}
        title="Evidencia del reporte"
        onClose={() => setSelected(null)}
      />
    </View>
  );
}
