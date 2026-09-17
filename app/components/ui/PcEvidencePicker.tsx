import {
  saveCapturesToGallery,
  shareCapture,
} from "@/services/captureDownloads";
import {
  PcCapture,
  captureDay,
  captureDayLabel,
  captureFileUrl,
  captureThumbnailUrl,
  captureTime,
  listCaptureStations,
  listRecentCaptures,
} from "@/services/evidenceCaptures";
import { MaterialCommunityIcons } from "@expo/vector-icons";
import { Image as ExpoImage } from "expo-image";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Dimensions,
  Image,
  Modal,
  RefreshControl,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import FlashNote, { FlashMessage } from "./FlashNote";
import MediaViewer from "./MediaViewer";

type Props = {
  /**
   * "picker": se abre como modal desde el formulario y termina en
   * "Agregar N evidencias".
   * "gallery": es una pantalla del menu (Escaneos). No hay limite ni boton de
   * agregar: el agente entra, elige y comparte, sin pasar por un reporte.
   */
  mode?: "picker" | "gallery";
  visible?: boolean;
  onClose?: () => void;
  initialSelection?: PcCapture[];
  onConfirm?: (captures: PcCapture[]) => void;
  maxSelectable?: number;
};

// Se trae lo del ultimo dia y se agrupa por PC. Antes habia filtros de 15 min /
// 1 h / 4 h / 24 h: al equipo le resultaba confuso ver la pantalla vacia y no
// entender que era el filtro, no que faltaran evidencias.
const WINDOW_MINUTES = 1440;

const screenWidth = Dimensions.get("window").width;
const TILE = (screenWidth - 16 * 2 - 10 * 2) / 3;

/** Agrupa primero por fecha y dentro de cada fecha por PC. */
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
  mode = "picker",
  visible = true,
  onClose,
  initialSelection,
  onConfirm,
  maxSelectable,
}: Props) {
  const isGallery = mode === "gallery";
  // En la galeria no hay reporte al final, asi que no hay tope de seleccion.
  const limit = maxSelectable ?? (isGallery ? Number.MAX_SAFE_INTEGER : 10);
  const insets = useSafeAreaInsets();

  const [captures, setCaptures] = useState<PcCapture[]>([]);
  const [stations, setStations] = useState<string[]>([]);
  const [station, setStation] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [selected, setSelected] = useState<PcCapture[]>(initialSelection ?? []);
  const [busy, setBusy] = useState<string | null>(null);
  const [viewing, setViewing] = useState<PcCapture | null>(null);
  const [note, setNote] = useState<FlashMessage | null>(null);

  const flash = (text: string, tone: FlashMessage["tone"] = "ok") =>
    setNote({ text, tone, key: Date.now() });

  useEffect(() => {
    if (visible && initialSelection) setSelected(initialSelection);
  }, [visible, initialSelection]);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const items = await listRecentCaptures({ station, minutes: WINDOW_MINUTES });
      setCaptures(items);
    } catch (e: any) {
      setError(e?.message || "No se pudieron cargar las evidencias del PC.");
      setCaptures([]);
    } finally {
      setLoading(false);
    }
  }, [station]);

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

      if (prev.length >= limit) {
        flash(`Un reporte admite ${limit} evidencias`, "error");
        return prev;
      }
      return [...prev, capture];
    });
  };

  /** Para los escaneos: agarrar todo lo de un PC de un solo toque. */
  const selectGroup = (items: PcCapture[]) => {
    setSelected((prev) => {
      const ids = new Set(prev.map((c) => c.id));
      const missing = items.filter((c) => !ids.has(c.id));

      // Si ya estaban todas, el boton deselecciona.
      if (missing.length === 0) {
        const remove = new Set(items.map((c) => c.id));
        return prev.filter((c) => !remove.has(c.id));
      }

      const room = limit - prev.length;
      if (room <= 0) {
        flash(`Un reporte admite ${limit} evidencias`, "error");
        return prev;
      }
      return [...prev, ...missing.slice(0, room)];
    });
  };

  const handleSaveToGallery = async (items: PcCapture[]) => {
    if (items.length === 0) return;

    setBusy("gallery");
    try {
      const { saved, failed } = await saveCapturesToGallery(items);

      if (failed === 0) {
        flash(
          saved === 1
            ? "Evidencia guardada en la galería"
            : `${saved} evidencias guardadas en la galería`,
        );
        if (isGallery) setSelected([]);
      } else {
        flash(`${saved} guardadas · ${failed} no se pudieron guardar`, "error");
      }
    } catch (e: any) {
      flash(e?.message || "No se pudo guardar en la galería", "error");
    } finally {
      setBusy(null);
    }
  };

  const handleShare = async () => {
    if (selected.length === 0) return;

    // El menu de compartir de Android admite un archivo por vez.
    if (selected.length > 1) {
      flash("Compartir admite una a la vez · usa Guardar en galería", "error");
      return;
    }

    setBusy("share");
    try {
      await shareCapture(selected[0]);
    } catch (e: any) {
      flash(e?.message || "No se pudo compartir", "error");
    } finally {
      setBusy(null);
    }
  };

  const chip = (label: string, active: boolean, onPress: () => void, key: string) => (
    <TouchableOpacity
      key={key}
      onPress={onPress}
      className={`px-3 py-2 rounded-full mr-2 border ${
        active ? "bg-[#A67C00] border-[#A67C00]" : "bg-white border-[#E3D9BC]"
      }`}
    >
      <Text className={`text-xs font-semibold ${active ? "text-white" : "text-[#8A7433]"}`}>
        {label}
      </Text>
    </TouchableOpacity>
  );

  /**
   * La miniatura entera abre el visor y SOLO el circulo selecciona. Antes el
   * mismo toque hacia las dos cosas segun donde cayera, que es exactamente el
   * tipo de ambiguedad que hace dudar al agente.
   */
  const renderTile = (capture: PcCapture) => {
    const isSelected = selectedIds.includes(capture.id);
    const isVideo = capture.captureType === "VIDEO";

    return (
      <View key={capture.id} style={{ width: TILE }}>
        <TouchableOpacity onPress={() => setViewing(capture)} activeOpacity={0.85}>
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
            <ExpoImage
              source={{ uri: captureThumbnailUrl(capture.id) }}
              style={{ width: "100%", height: "100%" }}
              contentFit="cover"
              cachePolicy="memory-disk"
              recyclingKey={String(capture.id)}
            />

            {isVideo && (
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
                  size={30}
                  color="rgba(255,255,255,0.92)"
                />
              </View>
            )}

            {capture.status === "LINKED" && (
              <View
                style={{
                  position: "absolute",
                  bottom: 0, left: 0, right: 0,
                  backgroundColor: "rgba(0,0,0,0.55)",
                  paddingVertical: 2,
                }}
                pointerEvents="none"
              >
                <Text style={{ color: "#fff", fontSize: 9, textAlign: "center" }}>
                  ya usada
                </Text>
              </View>
            )}
          </View>
        </TouchableOpacity>

        {/* El circulo de seleccion, con area de toque generosa */}
        <TouchableOpacity
          onPress={() => toggle(capture)}
          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
          activeOpacity={0.7}
          style={{ position: "absolute", top: 5, right: 5 }}
        >
          <View
            style={{
              width: 26,
              height: 26,
              borderRadius: 13,
              alignItems: "center",
              justifyContent: "center",
              backgroundColor: isSelected ? "#A67C00" : "rgba(0,0,0,0.42)",
              borderWidth: 2,
              borderColor: "#fff",
            }}
          >
            {isSelected && (
              <MaterialCommunityIcons name="check" size={15} color="#fff" />
            )}
          </View>
        </TouchableOpacity>

        <Text className="text-[10px] text-[#8A7433] mt-1 text-center">
          {captureTime(capture.capturedAt)}
          {isVideo ? ` · ${capture.durationSeconds ?? 0}s` : ""}
        </Text>
      </View>
    );
  };

  const body = (
    <>
      <View className="flex-1 bg-[#FAF7EE]">
        {/* CABECERA */}
        <View
          className="px-4 pb-3 bg-white border-b border-[#EDE4CC]"
          style={{ paddingTop: isGallery ? 14 : insets.top + 12 }}
        >
          <View className="flex-row items-center justify-between">
            <View className="flex-1 pr-3">
              <Text className="text-lg font-bold text-[#6B5200]">
                {isGallery ? "Escaneos" : "Evidencias del PC"}
              </Text>
              <Text className="text-xs text-[#9A8A63] mt-0.5">
                {selected.length > 0
                  ? isGallery
                    ? `${selected.length} seleccionada${selected.length === 1 ? "" : "s"}`
                    : `${selected.length} de ${limit} seleccionadas`
                  : "Capturas en alta calidad desde los monitores"}
              </Text>
            </View>

            <TouchableOpacity onPress={load} className="p-2 mr-1">
              <MaterialCommunityIcons name="refresh" size={22} color="#A67C00" />
            </TouchableOpacity>

            {!isGallery && (
              <TouchableOpacity onPress={onClose} className="p-2">
                <MaterialCommunityIcons name="close" size={24} color="#6B5200" />
              </TouchableOpacity>
            )}
          </View>

          <ScrollView horizontal showsHorizontalScrollIndicator={false} className="mt-3">
            {chip("Todos los PCs", station === null, () => setStation(null), "all")}
            {stations.map((code) => chip(code, station === code, () => setStation(code), code))}
          </ScrollView>

          <Text className="text-[#9A8A63] text-[11px] mt-2">
            Toca la imagen para verla · Toca el círculo para seleccionarla
          </Text>
        </View>

        {/* CUERPO */}
        <ScrollView
          className="flex-1 px-4"
          contentContainerStyle={{ paddingVertical: 16 }}
          refreshControl={
            <RefreshControl refreshing={loading} onRefresh={load} tintColor="#A67C00" colors={["#A67C00"]} />
          }
        >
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
              <MaterialCommunityIcons name="monitor" size={40} color="#C9B98B" />
              <Text className="text-[#9A8A63] text-center mt-3 text-sm">
                No hay evidencias capturadas desde los PCs en las últimas 24 horas.
                Revisa que el programa esté abierto en el monitor.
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

                {group.stations.map((entry) => {
                  const allSelected = entry.items.every((c) => selectedIds.includes(c.id));

                  return (
                    <View key={`${group.day}-${entry.station}`} className="mb-4">
                      <View className="flex-row items-center mb-2">
                        <MaterialCommunityIcons name="monitor" size={14} color="#A67C00" />
                        <Text className="text-[#A67C00] text-xs font-semibold ml-1.5">
                          {entry.station}
                        </Text>
                        <Text className="text-[#B7A87F] text-xs ml-2">
                          {entry.items.length}
                        </Text>

                        <View style={{ flex: 1 }} />

                        <TouchableOpacity
                          onPress={() => selectGroup(entry.items)}
                          hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                        >
                          <Text className="text-[#8A7433] text-[11px] font-semibold underline">
                            {allSelected ? "Quitar todas" : "Seleccionar todas"}
                          </Text>
                        </TouchableOpacity>
                      </View>

                      <View className="flex-row flex-wrap" style={{ gap: 10 }}>
                        {entry.items.map(renderTile)}
                      </View>
                    </View>
                  );
                })}
              </View>
            ))}
        </ScrollView>

        {/* PIE */}
        <View
          className="px-4 pt-3 bg-white border-t border-[#EDE4CC]"
          style={{ paddingBottom: Math.max(insets.bottom, 12) + 8 }}
        >
          {(selected.length > 0 || isGallery) && (
            <View className={isGallery ? "flex-row" : "flex-row mb-2.5"} style={{ gap: 8 }}>
              <TouchableOpacity
                onPress={() => handleSaveToGallery(selected)}
                disabled={busy !== null || selected.length === 0}
                style={{ flex: 1, opacity: busy || selected.length === 0 ? 0.45 : 1 }}
                className="flex-row items-center justify-center py-3 rounded-xl border border-[#D8CEB2] bg-[#FBF8F0]"
              >
                <MaterialCommunityIcons name="download" size={17} color="#8A7433" />
                <Text className="text-[#8A7433] font-semibold text-[13px] ml-1.5">
                  {busy === "gallery" ? "Guardando…" : "Guardar en galería"}
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleShare}
                disabled={busy !== null || selected.length === 0}
                style={{ flex: 1, opacity: busy || selected.length === 0 ? 0.45 : 1 }}
                className="flex-row items-center justify-center py-3 rounded-xl border border-[#D8CEB2] bg-[#FBF8F0]"
              >
                <MaterialCommunityIcons name="share-variant" size={17} color="#8A7433" />
                <Text className="text-[#8A7433] font-semibold text-[13px] ml-1.5">
                  {busy === "share" ? "Preparando…" : "Compartir"}
                </Text>
              </TouchableOpacity>
            </View>
          )}

          {!isGallery && (
            <TouchableOpacity
              onPress={() => {
                onConfirm?.(selected);
                onClose?.();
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
          )}
        </View>

        <FlashNote
          note={note}
          onDone={() => setNote(null)}
          bottom={Math.max(insets.bottom, 12) + (isGallery ? 78 : 150)}
        />
      </View>

      <MediaViewer
        visible={viewing !== null}
        uri={viewing ? captureFileUrl(viewing.id) : null}
        isVideo={viewing?.captureType === "VIDEO"}
        title={viewing ? viewing.stationName || viewing.stationCode : undefined}
        subtitle={
          viewing
            ? captureTime(viewing.capturedAt) +
              (viewing.captureType === "VIDEO"
                ? `  ·  ${viewing.durationSeconds ?? 0} s`
                : `  ·  ${viewing.width ?? "?"} × ${viewing.height ?? "?"} px`)
            : undefined
        }
        onClose={() => setViewing(null)}
        selected={viewing ? selectedIds.includes(viewing.id) : false}
        onToggleSelect={() => viewing && toggle(viewing)}
        onDownload={() => viewing && handleSaveToGallery([viewing])}
        downloading={busy === "gallery"}
      />
    </>
  );

  // En el formulario va como modal; como pantalla del menu va tal cual, con la
  // cabecera del drawer encima.
  if (isGallery) return body;

  return (
    <Modal visible={visible} animationType="slide" onRequestClose={onClose}>
      {body}
    </Modal>
  );
}
