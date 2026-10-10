import { useAppTheme } from "@/providers/ThemeProvider";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Haptics from "expo-haptics";
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Animated,
  Easing,
  Image,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";

type Protocol = {
  id: string;
  title: string;
  description?: string;
  scheduledFor?: string;
  scheduledTimeZone?: string;
};

type Monitor = {
  id: number | string;
  name: string;
  image?: string;
  email?: string;
};

type PropertyOption = {
  id: number | string;
  name?: string;
  label?: string;
  address?: string;
};

type Props = {
  visible: boolean;
  onClose: () => void;
  protocol: Protocol;
  monitors: Monitor[];
  authenticatedResponder?: Monitor;
  properties?: PropertyOption[];
  onSave: (
    answer: "sí" | "no",
    note: string,
    respondedBy: string,
  ) => Promise<void>;
};

export default function ProtocolReminderModal({
  visible,
  onClose,
  protocol,
  monitors,
  authenticatedResponder,
  properties = [],
  onSave,
}: Props) {
  const { themeColor } = useAppTheme();
  const [answer, setAnswer] = useState<"sí" | "no" | null>(null);
  const [note, setNote] = useState("");
  const [selectedMonitor, setSelectedMonitor] = useState<Monitor | null>(null);
  const [selectedPropertyIds, setSelectedPropertyIds] = useState<string[]>([]);
  const [currentTime, setCurrentTime] = useState("");
  const [searchMonitor, setSearchMonitor] = useState("");
  const [propertySearch, setPropertySearch] = useState("");
  const [showResponsableModal, setShowResponsableModal] = useState(false);
  const [showConfirmModal, setShowConfirmModal] = useState(false);
  const [showPropertySelectorModal, setShowPropertySelectorModal] =
    useState(false);
  const [showSuccessState, setShowSuccessState] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const introAnim = useRef(new Animated.Value(0)).current;
  const cardAnim = useRef(new Animated.Value(0)).current;
  const titleScale = useRef(new Animated.Value(0.98)).current;
  const successScale = useRef(new Animated.Value(0.92)).current;
  const successOpacity = useRef(new Animated.Value(0)).current;
  const confirmTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const successTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const clearPendingTimers = () => {
    if (confirmTimeoutRef.current) {
      clearTimeout(confirmTimeoutRef.current);
      confirmTimeoutRef.current = null;
    }

    if (successTimeoutRef.current) {
      clearTimeout(successTimeoutRef.current);
      successTimeoutRef.current = null;
    }
  };

  const formattedTime = useMemo(() => currentTime, [currentTime]);
  const scheduledTimeLabel = useMemo(() => {
    if (!protocol.scheduledFor) {
      return null;
    }

    const scheduledDate = new Date(protocol.scheduledFor);
    if (Number.isNaN(scheduledDate.getTime())) {
      return null;
    }

    return scheduledDate.toLocaleTimeString("es-CO", {
      hour: "2-digit",
      minute: "2-digit",
    });
  }, [protocol.scheduledFor]);

  const getPropertyLabel = React.useCallback(
    (property: PropertyOption) =>
      property?.name ||
      property?.label ||
      property?.address ||
      `Propiedad ${property?.id ?? ""}`.trim(),
    [],
  );

  const propertyOptions = useMemo(
    () =>
      properties.map((property) => ({
        ...property,
        label: getPropertyLabel(property),
      })),
    [properties, getPropertyLabel],
  );

  const filteredPropertyOptions = useMemo(() => {
    const search = propertySearch.trim().toLowerCase();
    if (!search) {
      return propertyOptions;
    }

    return propertyOptions.filter((property) =>
      String(property.label).toLowerCase().includes(search),
    );
  }, [propertyOptions, propertySearch]);

  const selectedProperties = useMemo(() => {
    const selected = new Set(selectedPropertyIds.map(String));
    return propertyOptions
      .filter((property) => selected.has(String(property.id)))
      .map((property) => ({
        id: String(property.id),
        label: property.label || `Propiedad ${property.id}`,
      }));
  }, [propertyOptions, selectedPropertyIds]);

  const selectedPropertyLabels = useMemo(
    () => selectedProperties.map((property) => property.label),
    [selectedProperties],
  );

  const selectedPropertyCount = selectedPropertyLabels.length;

  useEffect(() => {
    if (visible) {
      setAnswer(null);
      setNote("");
      setSelectedMonitor(authenticatedResponder ?? null);
      setSelectedPropertyIds([]);
      setSearchMonitor("");
      setPropertySearch("");
      setShowResponsableModal(false);
      setShowConfirmModal(false);
      setShowPropertySelectorModal(false);
      setShowSuccessState(false);
      setIsSubmitting(false);
      setErrorMessage(null);
      clearPendingTimers();
      // Actualizar la hora actual
      const now = new Date();
      const timeStr = now.toLocaleTimeString("es-ES", {
        hour: "2-digit",
        minute: "2-digit",
      });
      setCurrentTime(timeStr);

      introAnim.setValue(0);
      cardAnim.setValue(0);
      titleScale.setValue(0.98);
      Animated.parallel([
        Animated.timing(introAnim, {
          toValue: 1,
          duration: 180,
          useNativeDriver: true,
        }),
        Animated.spring(cardAnim, {
          toValue: 1,
          tension: 72,
          friction: 10,
          useNativeDriver: true,
        }),
        Animated.spring(titleScale, {
          toValue: 1,
          tension: 85,
          friction: 8,
          useNativeDriver: true,
        }),
      ]).start();
    }
  }, [
    visible,
    protocol.id,
    authenticatedResponder,
    introAnim,
    cardAnim,
    titleScale,
  ]);

  useEffect(() => {
    return () => {
      clearPendingTimers();
    };
  }, []);

  const filteredMonitors = monitors.filter((monitor) =>
    monitor.name.toLowerCase().includes(searchMonitor.toLowerCase()),
  );

  const readyToSelectResponsable = answer !== null;

  const toggleProperty = (propertyId: string) => {
    setSelectedPropertyIds((current) =>
      current.includes(propertyId)
        ? current.filter((id) => id !== propertyId)
        : [...current, propertyId],
    );
  };

  const removeProperty = (propertyId: string) => {
    setSelectedPropertyIds((current) =>
      current.filter((id) => id !== propertyId),
    );
  };

  const buildResponseNote = () => {
    const trimmedNote = note.trim();

    if (selectedPropertyCount === 0) {
      return trimmedNote;
    }

    const propertyBlock = [
      `Propiedades escaneadas (${selectedPropertyCount}):`,
      ...selectedPropertyLabels.map((label) => `- ${label}`),
    ].join("\n");

    if (!trimmedNote) {
      return propertyBlock;
    }

    return `${propertyBlock}\n\n${trimmedNote}`;
  };

  const handleSendClick = () => {
    if (!answer) return;

    if (authenticatedResponder) {
      setSelectedMonitor(authenticatedResponder);
      setShowConfirmModal(true);
    } else {
      setShowResponsableModal(true);
    }
  };

  const handleSelectResponsable = (monitor: Monitor) => {
    setSelectedMonitor(monitor);
    setShowResponsableModal(false);
    setShowConfirmModal(true);
  };

  const handleConfirmResponsable = () => {
    if (!selectedMonitor || !answer || isSubmitting) {
      return;
    }

    const run = async () => {
      setIsSubmitting(true);
      setErrorMessage(null);

      try {
        await onSave(answer, buildResponseNote(), selectedMonitor.name);
        void Haptics.notificationAsync(
          Haptics.NotificationFeedbackType.Success,
        );
        setShowConfirmModal(false);
        setShowResponsableModal(false);
        setShowSuccessState(true);

        Animated.parallel([
          Animated.spring(successScale, {
            toValue: 1,
            tension: 90,
            friction: 7,
            useNativeDriver: true,
          }),
          Animated.timing(successOpacity, {
            toValue: 1,
            duration: 180,
            easing: Easing.out(Easing.quad),
            useNativeDriver: true,
          }),
        ]).start();

        confirmTimeoutRef.current = setTimeout(() => {
          onClose();
          confirmTimeoutRef.current = null;
        }, 700);

        successTimeoutRef.current = setTimeout(() => {
          setShowSuccessState(false);
          successTimeoutRef.current = null;
        }, 900);
      } catch (error) {
        const rawMessage =
          error instanceof Error ? error.message : String(error);
        const normalizedMessage = /not pending for this device/i.test(
          rawMessage,
        )
          ? "Este protocolo ya no está pendiente para este dispositivo. Recarga la pantalla y prueba con el siguiente evento."
          : /HTTP\s+(409|500)\b/i.test(rawMessage)
            ? "El backend rechazó la respuesta de este protocolo. Puede que ya no esté pendiente o que haya cambiado su estado."
            : rawMessage || "No se pudo guardar la respuesta del protocolo.";

        setErrorMessage(normalizedMessage);
        setShowSuccessState(false);
        setShowConfirmModal(false);
        setShowResponsableModal(false);
      } finally {
        setIsSubmitting(false);
      }
    };

    void run();
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        className="flex-1"
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <Animated.View
          className="flex-1 bg-black/60 justify-center px-4"
          style={{ opacity: introAnim }}
        >
          <Pressable
            onPress={onClose}
            style={{ position: "absolute", inset: 0 }}
          />

          <Animated.View
            className="w-full rounded-[28px] bg-white dark:bg-[#152238] px-4 py-4 shadow-xl max-h-[88%] border border-[#E5E7EB] dark:border-[#637A95] overflow-hidden"
            style={{
              opacity: cardAnim,
              transform: [
                {
                  translateY: cardAnim.interpolate({
                    inputRange: [0, 1],
                    outputRange: [18, 0],
                  }),
                },
                { scale: titleScale },
              ],
            }}
          >
            <ScrollView
              className="w-full"
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
              keyboardDismissMode="on-drag"
              nestedScrollEnabled
              contentContainerStyle={{ flexGrow: 1, paddingBottom: 28 }}
            >
              <View className="mb-4 rounded-[26px] border border-[#DBEAFE] dark:border-[#637A95] bg-[#F8FBFF] dark:bg-[#152238] p-4">
                <View className="rounded-[24px] border border-[#DBEAFE] dark:border-[#637A95] bg-white/90 dark:bg-[#152238]/90 px-4 py-4">
                  <View className="flex-row items-start justify-between gap-3">
                    <View className="flex-1 min-w-0 pr-2">
                      <View className="flex-row items-center gap-2">
                        <View className="h-7 w-7 items-center justify-center rounded-2xl bg-[#EFF6FF] dark:bg-[#0C1422] border border-[#BFDBFE] dark:border-[#637A95]">
                          <Ionicons
                            name="notifications"
                            size={13}
                            color={themeColor("#1D4ED8")}
                          />
                        </View>
                        <Text className="text-[10px] uppercase font-semibold tracking-[0.2em] text-[#1D4ED8] dark:text-[#7CC4FF]">
                          Protocolo
                        </Text>
                      </View>
                      <Text
                        className="mt-2 text-[18px] leading-6 font-bold text-[#0F172A] dark:text-[#E8EDF5]"
                        numberOfLines={2}
                      >
                        {protocol.title}
                      </Text>
                    </View>

                    {scheduledTimeLabel ? (
                      <View className="shrink-0 min-w-[92px] rounded-2xl border border-[#BFDBFE] dark:border-[#637A95] bg-[#EFF6FF] dark:bg-[#0C1422] px-3 py-2">
                        <Text className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[#1D4ED8] dark:text-[#7CC4FF]">
                          Hora
                        </Text>
                        <Text
                          className="mt-0.5 text-[16px] font-extrabold leading-5 text-[#0F172A] dark:text-[#E8EDF5]"
                          numberOfLines={1}
                        >
                          {scheduledTimeLabel}
                        </Text>
                      </View>
                    ) : null}
                  </View>

                  <Text className="mt-3 text-sm leading-6 text-[#475569] dark:text-[#7CC4FF]">
                    {protocol.description ||
                      "Responde el protocolo desde este formulario y deja el registro al instante."}
                  </Text>
                </View>

                <View className="mt-4 flex-row items-center justify-between rounded-2xl bg-white dark:bg-[#152238] px-4 py-3 border border-[#E5E7EB] dark:border-[#637A95]">
                  <View className="flex-1 flex-row items-center gap-2 pr-3">
                    <View className="h-2.5 w-2.5 rounded-full bg-[#22C55E]" />
                    <Text className="flex-1 text-sm font-medium text-[#374151] dark:text-[#E8EDF5]">
                      {scheduledTimeLabel
                        ? "Disponible desde esa hora"
                        : "Disponible para responder ahora"}
                    </Text>
                  </View>
                  <Text className="text-sm font-semibold text-[#1D4ED8] dark:text-[#7CC4FF]">
                    {scheduledTimeLabel || formattedTime}
                  </Text>
                </View>
              </View>

              {/* Sección de respuesta */}
              <View className="mb-4 rounded-[24px] border border-[#E5E7EB] dark:border-[#637A95] bg-[#F8FAFC] dark:bg-[#152238] p-4">
                <View className="flex-row items-center justify-between mb-3">
                  <Text className="text-sm font-semibold text-[#111827] dark:text-[#E8EDF5]">
                    ¿Lo realizaste?
                  </Text>
                  <Text className="text-xs text-[#6B7280] dark:text-[#AAB9CD]">
                    Elige una opción
                  </Text>
                </View>
                <View className="flex-row gap-2">
                  {[
                    { label: "Sí", value: "sí", icon: "checkmark-circle" },
                    { label: "No", value: "no", icon: "close-circle" },
                  ].map((option) => (
                    <TouchableOpacity
                      key={option.value}
                      onPress={() => setAnswer(option.value as "sí" | "no")}
                      className={`flex-1 rounded-2xl border px-3 py-3 items-center justify-center transition-all ${
                        answer === option.value
                          ? option.value === "sí"
                            ? "border-[#16A34A] dark:border-[#4D9C78] bg-[#DCFCE7] dark:bg-[#1C2D43]"
                            : "border-[#DC2626] dark:border-[#B96572] bg-[#FEE2E2] dark:bg-[#0C1422]"
                          : "border-[#E5E7EB] dark:border-[#637A95] bg-white dark:bg-[#152238]"
                      }`}
                    >
                      <Ionicons
                        name={option.icon as any}
                        size={18}
                        color={
                          themeColor(answer === option.value
                            ? option.value === "sí"
                              ? "#16A34A"
                              : "#DC2626"
                            : "#9CA3AF")
                        }
                      />
                      <Text
                        className={`text-sm font-semibold mt-1 ${
                          answer === option.value
                            ? option.value === "sí"
                              ? "text-[#16A34A] dark:text-[#8BDBAF]"
                              : "text-[#DC2626] dark:text-[#FFA7A7]"
                            : "text-[#4B5563] dark:text-[#AAB9CD]"
                        }`}
                      >
                        {option.label}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              <View className="mb-4 rounded-[22px] border border-[#DBEAFE] dark:border-[#637A95] bg-[#F8FBFF] dark:bg-[#152238] px-4 py-3">
                <View className="flex-row items-center justify-between gap-3">
                  <Text className="flex-1 text-sm font-semibold text-[#111827] dark:text-[#E8EDF5]">
                    Propiedades escaneadas
                  </Text>
                  <TouchableOpacity
                    onPress={() => setShowPropertySelectorModal(true)}
                    className="rounded-2xl border border-[#BFDBFE] dark:border-[#637A95] bg-white dark:bg-[#152238] px-4 py-2"
                  >
                    <Text className="text-xs font-semibold text-[#1D4ED8] dark:text-[#7CC4FF]">
                      {selectedPropertyCount > 0
                        ? `Editar (${selectedPropertyCount})`
                        : "Seleccionar"}
                    </Text>
                  </TouchableOpacity>
                </View>

                {selectedPropertyCount > 0 ? (
                  <View className="mt-3 flex-row flex-wrap gap-2">
                    {selectedProperties.slice(0, 3).map((property) => (
                      <View
                        key={property.id}
                        className="h-7 max-w-[132px] justify-center rounded-full bg-[#EFF6FF] dark:bg-[#0C1422] border border-[#BFDBFE] dark:border-[#637A95] px-2.5"
                      >
                        <Text
                          className="text-[11px] font-semibold text-[#1D4ED8] dark:text-[#7CC4FF]"
                          numberOfLines={1}
                        >
                          {property.label}
                        </Text>
                      </View>
                    ))}
                    {selectedPropertyCount > 3 ? (
                      <View className="h-7 justify-center rounded-full bg-[#EEF2FF] dark:bg-[#0C1422] border border-[#C7D2FE] dark:border-[#637A95] px-2.5">
                        <Text className="text-[11px] font-semibold text-[#4F46E5] dark:text-[#7CC4FF]">
                          +{selectedPropertyCount - 3} más
                        </Text>
                      </View>
                    ) : null}
                  </View>
                ) : null}
              </View>

              <View className="mb-4 rounded-[24px] border border-[#E5E7EB] dark:border-[#637A95] bg-white dark:bg-[#152238] p-4">
                <View className="flex-row items-center justify-between mb-3">
                  <View>
                    <Text className="text-sm font-semibold text-[#111827] dark:text-[#E8EDF5]">
                      Detalles del protocolo
                    </Text>
                    <Text className="text-xs text-[#6B7280] dark:text-[#AAB9CD] mt-1">
                      Describe lo observado o añade comentarios clave.
                    </Text>
                  </View>
                  <View className="items-end">
                    <Text className="text-[10px] uppercase tracking-[0.18em] text-[#9CA3AF] dark:text-[#AAB9CD]">
                      Hora actual
                    </Text>
                    <Text className="text-xs font-semibold text-[#475569] dark:text-[#7CC4FF]">
                      {currentTime}
                    </Text>
                  </View>
                </View>
                <TextInput
                  value={note}
                  onChangeText={setNote}
                  placeholder="Ej. Se realizó sin novedades, con revisión de seguridad y cierre de área"
                  placeholderTextColor={themeColor("#9CA3AF")}
                  multiline
                  numberOfLines={6}
                  scrollEnabled
                  textAlignVertical="top"
                  className="rounded-3xl border border-[#E5E7EB] dark:border-[#637A95] bg-[#F8FAFC] dark:bg-[#152238] px-4 py-4 text-base text-[#1C1C1C] dark:text-[#E8EDF5]"
                  style={{ minHeight: 150, maxHeight: 200 }}
                />
              </View>

              {errorMessage ? (
                <View className="mb-4 rounded-[22px] border border-[#FECACA] dark:border-[#637A95] bg-[#FEF2F2] dark:bg-[#152238] px-4 py-3">
                  <Text className="text-sm font-semibold text-[#B91C1C] dark:text-[#FFA7A7]">
                    No se pudo guardar la respuesta
                  </Text>
                  <Text className="mt-1 text-sm leading-5 text-[#7F1D1D] dark:text-[#FFA7A7]">
                    {errorMessage}
                  </Text>
                </View>
              ) : null}

              {authenticatedResponder ? (
                <View className="mb-4 flex-row items-center rounded-2xl border border-[#DBEAFE] dark:border-[#637A95] bg-[#F8FBFF] dark:bg-[#152238] px-4 py-3">
                  <View className="h-9 w-9 items-center justify-center rounded-xl bg-[#DBEAFE] dark:bg-[#192F49]">
                    <Ionicons name="person" size={18} color={themeColor("#1D4ED8")} />
                  </View>
                  <View className="ml-3 flex-1">
                    <Text className="text-[10px] font-semibold uppercase tracking-[0.14em] text-[#1D4ED8] dark:text-[#7CC4FF]">
                      Responde como
                    </Text>
                    <Text className="mt-0.5 text-sm font-bold text-[#0F172A] dark:text-[#E8EDF5]">
                      {authenticatedResponder.name}
                    </Text>
                  </View>
                  <Ionicons name="lock-closed" size={17} color={themeColor("#64748B")} />
                </View>
              ) : null}

              {/* Botones de acción */}
              <View className="flex-row gap-3 mt-1 mb-2">
                <TouchableOpacity
                  onPress={onClose}
                  className="flex-1 rounded-2xl border border-[#E5E7EB] dark:border-[#637A95] bg-white dark:bg-[#152238] px-4 py-3"
                >
                  <Text className="text-center text-[#6B7280] dark:text-[#AAB9CD] font-semibold">
                    Cancelar
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSendClick}
                  disabled={!readyToSelectResponsable || isSubmitting}
                  className={`flex-1 rounded-2xl px-4 py-3 flex-row items-center justify-center ${
                    readyToSelectResponsable && !isSubmitting
                      ? "bg-[#006bb3]"
                      : "bg-[#D1D5DB] dark:bg-[#1C2D43]"
                  }`}
                >
                  <Ionicons
                    name="send"
                    size={18}
                    color={
                      themeColor(readyToSelectResponsable && !isSubmitting
                        ? "white"
                        : "#9CA3AF")
                    }
                  />
                  <Text
                    className={`text-center font-semibold ml-2 text-sm ${
                      readyToSelectResponsable && !isSubmitting
                        ? "text-white"
                        : "text-[#9CA3AF] dark:text-[#AAB9CD]"
                    }`}
                  >
                    {isSubmitting ? "Guardando..." : "Enviar Respuesta"}
                  </Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </Animated.View>

          <Modal
            visible={showPropertySelectorModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowPropertySelectorModal(false)}
          >
            <KeyboardAvoidingView
              className="flex-1"
              behavior={Platform.OS === "ios" ? "padding" : "height"}
            >
              <View className="flex-1 bg-black/60 justify-end">
                <Pressable
                  onPress={() => setShowPropertySelectorModal(false)}
                  style={{ position: "absolute", inset: 0 }}
                />
                <View
                  className="w-full rounded-t-[30px] border border-[#DBEAFE] dark:border-[#637A95] bg-white dark:bg-[#152238] px-5 pt-5 shadow-xl"
                  style={{ height: "92%" }}
                >
                  <View className="mb-3 flex-row items-start justify-between gap-3">
                    <View className="flex-1">
                      <Text className="text-lg font-bold text-[#111827] dark:text-[#E8EDF5]">
                        Seleccionar propiedades
                      </Text>
                      <Text className="mt-1 text-xs font-semibold text-[#1D4ED8] dark:text-[#7CC4FF]">
                        {selectedPropertyCount} seleccionadas
                      </Text>
                    </View>
                    <TouchableOpacity
                      onPress={() => setSelectedPropertyIds([])}
                      disabled={selectedPropertyCount === 0}
                      className={`rounded-full px-3 py-1.5 ${
                        selectedPropertyCount > 0 ? "bg-[#F8FAFC] dark:bg-[#152238]" : "bg-white dark:bg-[#152238]"
                      }`}
                    >
                      <Text
                        className={`text-xs font-semibold ${
                          selectedPropertyCount > 0
                            ? "text-[#64748B] dark:text-[#AAB9CD]"
                            : "text-[#CBD5E1]"
                        }`}
                      >
                        Limpiar
                      </Text>
                    </TouchableOpacity>
                  </View>

                  {selectedPropertyCount > 0 ? (
                    <ScrollView
                      horizontal
                      showsHorizontalScrollIndicator={false}
                      keyboardShouldPersistTaps="handled"
                      className="mb-3 max-h-8"
                      style={{ height: 32 }}
                      contentContainerStyle={{ gap: 8, paddingRight: 6 }}
                    >
                      {selectedProperties.map((property) => (
                        <TouchableOpacity
                          key={property.id}
                          onPress={() => removeProperty(property.id)}
                          activeOpacity={0.78}
                          className="h-7 w-[136px] flex-row items-center gap-1 rounded-full border border-[#BFDBFE] dark:border-[#637A95] bg-[#EFF6FF] dark:bg-[#0C1422] px-2.5"
                        >
                          <Text
                            className="w-[108px] text-[11px] font-semibold text-[#1D4ED8] dark:text-[#7CC4FF]"
                            numberOfLines={1}
                          >
                            {property.label}
                          </Text>
                          <Ionicons name="close" size={13} color={themeColor("#1D4ED8")} />
                        </TouchableOpacity>
                      ))}
                    </ScrollView>
                  ) : null}

                  <View className="mb-3 flex-row items-center gap-2 rounded-2xl border border-[#BFDBFE] dark:border-[#637A95] bg-[#F8FBFF] dark:bg-[#152238] px-3 py-3">
                    <MaterialCommunityIcons
                      name="magnify"
                      size={18}
                      color={themeColor("#1D4ED8")}
                    />
                    <TextInput
                      value={propertySearch}
                      onChangeText={setPropertySearch}
                      placeholder="Buscar propiedad..."
                      placeholderTextColor={themeColor("#94A3B8")}
                      className="flex-1 text-base text-[#111827] dark:text-[#E8EDF5]"
                      autoCorrect={false}
                      returnKeyType="search"
                    />
                    {propertySearch ? (
                      <TouchableOpacity onPress={() => setPropertySearch("")}>
                        <Ionicons
                          name="close-circle"
                          size={18}
                          color={themeColor("#94A3B8")}
                        />
                      </TouchableOpacity>
                    ) : null}
                  </View>

                  <ScrollView
                    className="flex-1"
                    showsVerticalScrollIndicator={false}
                    nestedScrollEnabled
                    keyboardShouldPersistTaps="handled"
                    keyboardDismissMode="on-drag"
                    contentContainerStyle={{ paddingBottom: 16 }}
                  >
                    {filteredPropertyOptions.length === 0 ? (
                      <Text className="py-8 text-center text-sm text-[#6B7280] dark:text-[#AAB9CD]">
                        No hay propiedades con ese nombre.
                      </Text>
                    ) : (
                      filteredPropertyOptions.map((property) => {
                        const propertyId = String(property.id);
                        const isSelected =
                          selectedPropertyIds.includes(propertyId);

                        return (
                          <TouchableOpacity
                            key={propertyId}
                            onPress={() => toggleProperty(propertyId)}
                            className={`mb-2 flex-row items-center justify-between rounded-2xl border px-4 py-3 ${
                              isSelected
                                ? "border-[#1D4ED8] dark:border-[#5486B3] bg-[#EFF6FF] dark:bg-[#0C1422]"
                                : "border-[#E5E7EB] dark:border-[#637A95] bg-white dark:bg-[#152238]"
                            }`}
                          >
                            <View className="flex-1 pr-3">
                              <Text className="text-sm font-semibold text-[#111827] dark:text-[#E8EDF5]">
                                {property.label}
                              </Text>
                              {property.address ? (
                                <Text
                                  className="mt-1 text-xs text-[#64748B] dark:text-[#AAB9CD]"
                                  numberOfLines={1}
                                >
                                  {property.address}
                                </Text>
                              ) : null}
                            </View>
                            {isSelected ? (
                              <View className="h-7 w-7 items-center justify-center rounded-full border border-[#BFDBFE] dark:border-[#637A95] bg-white dark:bg-[#152238]">
                                <Ionicons
                                  name="close"
                                  size={15}
                                  color={themeColor("#1D4ED8")}
                                />
                              </View>
                            ) : (
                              <View className="h-7 w-7 rounded-full border border-[#CBD5E1] dark:border-[#637A95] bg-white dark:bg-[#152238]" />
                            )}
                          </TouchableOpacity>
                        );
                      })
                    )}
                  </ScrollView>

                  <TouchableOpacity
                    onPress={() => setShowPropertySelectorModal(false)}
                    className="mb-4 mt-2 rounded-2xl bg-[#006bb3] px-4 py-3"
                  >
                    <Text className="text-center font-semibold text-white">
                      Hecho
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </KeyboardAvoidingView>
          </Modal>

          {showSuccessState ? (
            <Animated.View
              pointerEvents="none"
              className="absolute inset-0 items-center justify-center"
              style={{
                opacity: successOpacity,
                transform: [{ scale: successScale }],
              }}
            >
              <View className="items-center rounded-[28px] border border-[#DCFCE7] dark:border-[#637A95] bg-white dark:bg-[#152238] px-6 py-5 shadow-xl">
                <View className="mb-3 h-16 w-16 items-center justify-center rounded-full bg-[#DCFCE7] dark:bg-[#1C2D43]">
                  <Ionicons name="checkmark" size={32} color={themeColor("#16A34A")} />
                </View>
                <Text className="text-lg font-bold text-[#0F172A] dark:text-[#E8EDF5]">
                  Respuesta guardada
                </Text>
                <Text className="mt-1 text-sm text-[#475569] dark:text-[#7CC4FF]">
                  Gracias por responder el protocolo.
                </Text>
              </View>
            </Animated.View>
          ) : null}

          {/* Modal para seleccionar responsable */}
          <Modal
            visible={showResponsableModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowResponsableModal(false)}
          >
            <View className="flex-1 bg-black/60 justify-center px-4">
              <TouchableWithoutFeedback
                onPress={() => setShowResponsableModal(false)}
              >
                <View className="flex-1 justify-center">
                  <TouchableWithoutFeedback>
                    <View className="bg-white dark:bg-[#152238] rounded-3xl p-6 shadow-xl max-h-[70%] border border-[#E5E7EB] dark:border-[#637A95]">
                      <View className="items-center mb-4">
                        <View className="rounded-full bg-[#EFF6FF] dark:bg-[#0C1422] p-3 mb-3">
                          <Ionicons
                            name="person-circle"
                            size={30}
                            color={themeColor("#2563EB")}
                          />
                        </View>
                        <Text className="text-lg font-bold text-[#111827] dark:text-[#E8EDF5]">
                          Selecciona tu nombre
                        </Text>
                        <Text className="text-sm text-[#6B7280] dark:text-[#AAB9CD] text-center mt-1">
                          Elige quién registra esta respuesta de protocolo.
                        </Text>
                      </View>

                      {/* Buscador */}
                      <View className="flex-row items-center mb-4 border border-[#E5E7EB] dark:border-[#637A95] rounded-lg px-3 py-2 bg-[#F9F7F1] dark:bg-[#0C1422]">
                        <MaterialCommunityIcons
                          name="magnify"
                          size={18}
                          color={themeColor("#A67C00")}
                        />
                        <TextInput
                          value={searchMonitor}
                          onChangeText={setSearchMonitor}
                          placeholder="Buscar persona..."
                          placeholderTextColor={themeColor("#B8A896")}
                          className="flex-1 ml-2 text-sm text-[#1C1C1C] dark:text-[#E8EDF5]"
                        />
                      </View>

                      {/* Lista de monitores */}
                      <ScrollView
                        showsVerticalScrollIndicator={false}
                        nestedScrollEnabled
                      >
                        {filteredMonitors.length === 0 ? (
                          <Text className="text-center text-[#6B7280] dark:text-[#AAB9CD] py-4">
                            No hay personas disponibles.
                          </Text>
                        ) : (
                          filteredMonitors.map((item) => (
                            <TouchableOpacity
                              key={String(item.id)}
                              onPress={() => handleSelectResponsable(item)}
                              className="flex-row items-center px-4 py-3 rounded-xl mb-2 bg-[#F9F7F1] dark:bg-[#0C1422]"
                            >
                              <View className="w-12 h-12 rounded-full overflow-hidden mr-3 bg-[#E5E7EB] dark:bg-[#1C2D43] items-center justify-center">
                                <Image
                                  source={{
                                    uri: item.image?.startsWith("http")
                                      ? item.image
                                      : `https://ui-avatars.com/api/?name=${encodeURIComponent(
                                          item.name,
                                        )}&background=E5E7EB&color=3B4252`,
                                  }}
                                  className="w-full h-full"
                                />
                              </View>
                              <View className="flex-1">
                                <Text className="font-semibold text-[#1C1C1C] dark:text-[#E8EDF5] text-base">
                                  {item.name}
                                </Text>
                                {item.email ? (
                                  <Text className="text-xs text-[#6B7280] dark:text-[#AAB9CD] mt-1">
                                    {item.email}
                                  </Text>
                                ) : null}
                              </View>
                              <Ionicons
                                name="chevron-forward"
                                size={18}
                                color={themeColor("#9CA3AF")}
                              />
                            </TouchableOpacity>
                          ))
                        )}
                      </ScrollView>

                      <TouchableOpacity
                        onPress={() => setShowResponsableModal(false)}
                        className="mt-4 rounded-xl border-2 border-[#E5E7EB] dark:border-[#637A95] bg-white dark:bg-[#152238] px-4 py-3"
                      >
                        <Text className="text-center text-[#6B7280] dark:text-[#AAB9CD] font-semibold">
                          Cancelar
                        </Text>
                      </TouchableOpacity>
                    </View>
                  </TouchableWithoutFeedback>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </Modal>

          <Modal
            visible={showConfirmModal}
            transparent
            animationType="fade"
            onRequestClose={() => setShowConfirmModal(false)}
          >
            <View className="flex-1 bg-black/60 justify-center px-4">
              <TouchableWithoutFeedback>
                <View className="bg-white dark:bg-[#152238] rounded-3xl p-6 shadow-xl border border-[#E5E7EB] dark:border-[#637A95]">
                  <View className="items-center mb-5">
                    <View className="w-20 h-20 rounded-full overflow-hidden bg-[#F8FAFC] dark:bg-[#152238] items-center justify-center mb-4">
                      {selectedMonitor?.image ? (
                        <Image
                          source={{
                            uri: selectedMonitor.image.startsWith("http")
                              ? selectedMonitor.image
                              : `https://ui-avatars.com/api/?name=${encodeURIComponent(selectedMonitor.name)}&background=EFF6FF&color=2563EB`,
                          }}
                          className="w-full h-full"
                        />
                      ) : (
                        <Ionicons
                          name="person-circle"
                          size={48}
                          color={themeColor("#2563EB")}
                        />
                      )}
                    </View>
                    <Text className="text-lg font-bold text-[#111827] dark:text-[#E8EDF5] text-center">
                      Confirmar responsable
                    </Text>
                    <Text className="text-sm text-[#6B7280] dark:text-[#AAB9CD] text-center mt-2">
                      Confirmas que esta respuesta de protocolo quedará
                      registrada por:
                    </Text>
                    <Text className="text-base font-semibold text-[#111827] dark:text-[#E8EDF5] text-center mt-3">
                      {selectedMonitor?.name}
                    </Text>
                    {selectedPropertyCount > 0 ? (
                      <Text className="mt-3 text-center text-xs leading-5 text-[#475569] dark:text-[#7CC4FF]">
                        Propiedades: {selectedPropertyLabels.join(", ")}
                      </Text>
                    ) : null}
                  </View>

                  <TouchableOpacity
                    onPress={() => {
                      handleConfirmResponsable();
                    }}
                    disabled={isSubmitting}
                    className="rounded-2xl bg-[#006bb3] px-4 py-3 mb-3"
                    activeOpacity={0.85}
                  >
                    <Text className="text-center font-semibold text-white">
                      {isSubmitting ? "Guardando..." : "Confirmar y guardar"}
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => setShowConfirmModal(false)}
                    className="rounded-2xl border border-[#E5E7EB] dark:border-[#637A95] bg-white dark:bg-[#152238] px-4 py-3"
                    activeOpacity={0.85}
                  >
                    <Text className="text-center font-semibold text-[#6B7280] dark:text-[#AAB9CD]">
                      Volver
                    </Text>
                  </TouchableOpacity>
                </View>
              </TouchableWithoutFeedback>
            </View>
          </Modal>
        </Animated.View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
