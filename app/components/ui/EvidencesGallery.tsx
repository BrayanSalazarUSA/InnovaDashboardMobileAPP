import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useEffect, useState } from "react";
import { Image, Text, TouchableOpacity, View } from "react-native";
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
      {/* Miniaturas */}
      <View className="flex-row flex-wrap justify-between">
        {evidences.length > 0 ? (
          evidences.map((e, i) => {
            const uri = `${resolveEvidenceUri(e)}?v=${refreshKey}`;
            const isVideo = isVideoEvidence(e);

            return (
              <TouchableOpacity
                key={e.id || i}
                activeOpacity={0.9}
                className="mb-3"
                style={{ width: "48%" }}
                onPress={() => setSelected({ uri, isVideo })}
              >
                {isVideo ? (
                  // Un <Image> con un mp4 dentro sale como recuadro en blanco.
                  <View className="w-full aspect-square rounded-xl border border-[#EDE8D3] bg-[#20242B] items-center justify-center">
                    <MaterialCommunityIcons
                      name="play-circle"
                      size={44}
                      color="rgba(255,255,255,0.9)"
                    />
                    <Text className="text-[#C9CDD4] text-[11px] mt-1.5">Video</Text>
                  </View>
                ) : (
                  <Image
                    key={`${uri}-${i}`}
                    source={{ uri }}
                    className="w-full aspect-square rounded-xl border border-[#EDE8D3]"
                    resizeMode="cover"
                  />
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
