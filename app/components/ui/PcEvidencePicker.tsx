import {
  PcCapture,
  captureDay,
  captureDayLabel,
  captureFileUrl,
  captureTime,
  listCaptureStations,
  listRecentCaptures,
} from "@/services/evidenceCaptures";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

type Props = {
  visible: boolean;
  onClose: () => void;
  /** Capturas ya elegidas, para llegar con el estado correcto al reabrir. */
  initialSelection: PcCapture[];
  onConfirm: (captures: PcCapture[]) => void;
  maxSelectable?: number;
};

const TIME_WINDOWS = [
  { label: "15 min", minutes: 15 },
  { label: "1 hora", minutes: 60 },
  { label: "4 horas", minutes: 240 },
  { label: "24 horas", minutes: 1440 },
];

const screenWidth = Dimensions.get("window").width;
const TILE = (screenWidth - 16 * 2 - 10 * 2) / 3;

/** Agrupa primero por fecha y dentro de cada fecha por PC, como pidio Brayan. */
function groupCaptures(captures: PcCapture[]) {
  const byDay = new Map<string, Map<string, PcCapture[]>>();

  captures.forEach((capture) => {
    const day = captureDay(capture.capturedAt);
    const station = capture.stationName || capture.stationCode || "Sin estación";

    if (!byDay.has(day)) byDay.set(day, new Map());
    const stations = byDay.get(day)!;
    if (!stations.has(station)) stations.set(station, []);
    stations.get(station)!.push(capture);
  });

  return Array.from(byDay.entries())
    .sort((a, b) => b[0].localeCompare(a[0]))
    .map(([day, stations]) => ({
      day,
      stations: Array.from(stations.entries())
        .sort((a, b) => a[0].localeCompare(b[0]))
        .map(([station, items]) => ({ station, items })),
    }));
}

export default function PcEvidencePicker({
  visible,
  onClose,
  initialSelection,
  onConfirm,
  maxSelectable = 10,
}: Props) {
  const [captures, setCaptures] = useState<PcCapture[]>([]);
  const [stations, setStations] = useState<string[]>([]);
  const [station, setStation] = useState<string | null>(null);
  const [minutes, setMinutes] = useState(60);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PcCapture[]>(initialSelection);

  useEffect(() => {
    if (visible) setSelected(initialSelection);
  }, [visible, initialSelection]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await listRecentCaptures({ station, minutes });
      setCaptures(items);
    } catch (e: any) {
      setError(e?.message || "No se pudieron cargar las evidencias del PC.");
      setCaptures([]);
    } finally {
      setLoading(false);
    }
  }, [station, minutes]);

  useEffect(() => {
    if (!visible) return;
    load();
    listCaptureStations()
      .then(setStations)
      .catch(() => setStations([]));
  }, [visible, load]);

  const groups = useMemo(() => groupCaptures(captures), [captures]);
  const selectedIds = useMemo(() => selected.map((c) => c.id), [selected]);

  const toggle = (capture: PcCapture) => {
    setSelected((prev) => {
      const exists = prev.some((c) => c.id === capture.id);
      if (exists) return prev.filter((c) => c.id !== capture.id);
      if (prev.length >= maxSelectable) return prev;
      return [...prev, capture];
    });
  };

  const chip = (label: string, active: boolean, onPress: () => void, key: string) => (
    <TouchableOpacity
      key={key}
      onPress={onPress}
      className={`px-3 py-2 rounded-full mr-2 border ${
        active ? "bg-[#A67C00] border-[#A67C00]" : "bg-white border-[#E3D9BC]"
      }`}
    >
      <Text
        className={`text-xs font-semibold ${active ? "text-white" : "text-[#8A7433]"}`}
      >
        {label}
      </Text>
    </TouchableOpacity>
  );

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      <View className="flex-1 bg-[#FAF7EE]">
        {/* CABECERA */}
        <View className="px-4 pt-14 pb-3 bg-white border-b border-[#EDE4CC]">
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-lg font-bold text-[#6B5200]">
                Evidencias del PC
              </Text>
              <Text className="text-xs text-[#9A8A63] mt-0.5">
                Capturas en alta calidad desde los monitores
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} className="p-2">
              <MaterialCommunityIcons name="close" size={24} color="#6B5200" />
            </TouchableOpacity>
          </View>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-3"
          >
            {chip("Todos los PCs", station === null, () => setStation(null), "all")}
            {stations.map((code) =>
              chip(code, station === code, () => setStation(code), code),
            )}
          </ScrollView>

          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            className="mt-2"
          >
            {TIME_WINDOWS.map((w) =>
              chip(w.label, minutes === w.minutes, () => setMinutes(w.minutes), w.label),
            )}
          </ScrollView>
        </View>

        {/* CUERPO */}
        <ScrollView className="flex-1 px-4" contentContainerStyle={{ paddingVertical: 16 }}>
          {loading && (
            <View className="items-center py-16">
              <ActivityIndicator color="#A67C00" />
              <Text className="text-[#9A8A63] mt-3 text-sm">Buscando evidencias…</Text>
            </View>
          )}

          {!loading && error && (
            <View className="items-center py-14 px-6">
              <MaterialCommunityIcons name="wifi-off" size={40} color="#C08A8A" />
              <Text className="text-[#A85757] text-center mt-3 text-sm">{error}</Text>
              <TouchableOpacity
                onPress={load}
                className="mt-4 bg-[#A67C00] px-5 py-2.5 rounded-xl"
              >
                <Text className="text-white font-semibold">Reintentar</Text>
              </TouchableOpacity>
            </View>
          )}

          {!loading && !error && groups.length === 0 && (
            <View className="items-center py-14 px-8">
              <MaterialCommunityIcons name="monitor-off" size={40} color="#C9B98B" />
              <Text className="text-[#9A8A63] text-center mt-3 text-sm">
                No hay evidencias capturadas desde los PCs en esta ventana de tiempo.
                Prueba ampliándola o revisa que el programa esté abierto en el monitor.
              </Text>
            </View>
          )}

          {!loading &&
            !error &&
            groups.map((group) => (
              <View key={group.day} className="mb-5">
                <Text className="text-[#6B5200] font-bold text-sm mb-2">
                  {captureDayLabel(group.day)}
                </Text>

                {group.stations.map((entry) => (
                  <View key={`${group.day}-${entry.station}`} className="mb-4">
                    <View className="flex-row items-center mb-2">
                      <MaterialCommunityIcons
                        name="monitor"
                        size={14}
                        color="#A67C00"
                      />
                      <Text className="text-[#A67C00] text-xs font-semibold ml-1.5">
                        {entry.station}
                      </Text>
                      <Text className="text-[#B7A87F] text-xs ml-2">
                        {entry.items.length}
                      </Text>
                    </View>

                    <View className="flex-row flex-wrap" style={{ gap: 10 }}>
                      {entry.items.map((capture) => {
                        const isSelected = selectedIds.includes(capture.id);
                        return (
                          <TouchableOpacity
                            key={capture.id}
                            onPress={() => toggle(capture)}
                            activeOpacity={0.8}
                            style={{ width: TILE }}
                          >
                            <View
                              style={{
                                width: TILE,
                                height: TILE,
                                borderRadius: 12,
                                overflow: "hidden",
                                borderWidth: isSelected ? 3 : 1,
                                borderColor: isSelected ? "#A67C00" : "#E3D9BC",
                                backgroundColor: "#EFE9D8",
                              }}
                            >
                              {capture.captureType === "VIDEO" ? (
                                <View className="flex-1 items-center justify-center">
                                  <MaterialCommunityIcons
                                    name="play-circle-outline"
                                    size={30}
                                    color="#A67C00"
                                  />
                                </View>
                              ) : (
                                <Image
                                  source={{ uri: captureFileUrl(capture.id) }}
                                  style={{ width: "100%", height: "100%" }}
                                  resizeMode="cover"
                                />
                              )}

                              {isSelected && (
                                <View
                                  style={{
                                    position: "absolute",
                                    top: 5,
                                    right: 5,
                                    backgroundColor: "#A67C00",
                                    borderRadius: 11,
                                    padding: 2,
                                  }}
                                >
                                  <MaterialCommunityIcons
                                    name="check"
                                    size={15}
                                    color="#fff"
                                  />
                                </View>
                              )}

                              {capture.status === "LINKED" && (
                                <View
                                  style={{
                                    position: "absolute",
                                    bottom: 0,
                                    left: 0,
                                    right: 0,
                                    backgroundColor: "rgba(0,0,0,0.55)",
                                    paddingVertical: 2,
                                  }}
                                >
                                  <Text
                                    style={{
                                      color: "#fff",
                                      fontSize: 9,
                                      textAlign: "center",
                                    }}
                                  >
                                    ya usada
                                  </Text>
                                </View>
                              )}
                            </View>

                            <Text className="text-[10px] text-[#8A7433] mt-1 text-center">
                              {captureTime(capture.capturedAt)}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                ))}
              </View>
            ))}
        </ScrollView>

        {/* PIE */}
        <View className="px-4 py-3 pb-8 bg-white border-t border-[#EDE4CC]">
          <TouchableOpacity
            onPress={() => {
              onConfirm(selected);
              onClose();
            }}
            className={`rounded-2xl py-4 items-center ${
              selected.length ? "bg-[#A67C00]" : "bg-[#D8CEB2]"
            }`}
          >
            <Text className="text-white font-bold text-base">
              {selected.length
                ? `Agregar ${selected.length} evidencia${selected.length === 1 ? "" : "s"}`
                : "Selecciona al menos una"}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
