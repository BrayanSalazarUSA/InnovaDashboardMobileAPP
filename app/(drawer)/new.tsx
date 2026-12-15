import { useAppTheme } from "@/providers/ThemeProvider";
import { DraftService } from "@/services/DraftService";
import {
  PcCapture,
  linkCapturesToReport,
} from "@/services/evidenceCaptures";
import { LocalDraftReport } from "@/types/LocalDraftReport";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Crypto from "expo-crypto";
import * as Clipboard from "expo-clipboard";
import { useFocusEffect, useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator,
  AppState,
  Alert,
  FlatList,
  ImageBackground,
  Modal,
  ScrollView,
  Text,
  TextInput,
  TouchableOpacity,
  TouchableWithoutFeedback,
  View,
} from "react-native";
import { Switch } from "react-native-gesture-handler";
import { ApiService } from "../../services/api";
import { recordDiagnostic } from "../../utils/diagnostics";
import { submissionFailureFeedback, submissionSupportDetails } from "@/utils/submissionErrors";
import { countReportEvidence, evidenceRequirementText } from "../../utils/reportEvidence";
import { ReportEvidenceRulesService } from "@/services/reportEvidenceRules";
import type { ReportEvidenceRule } from "@/types/reportEvidenceRule";
import Header from "../components/common/Header";
import { useAuth } from "../_providers/AuthProvider";
import CameraFollowingsForm from "../components/ui/CamerasFollowingForm";
import ImageUploader from "../components/ui/ImageUploader";
import IncidentLocationsSelector from "../components/ui/IncidentLocationsSelector";
import IncidentPicker from "../components/ui/IncidentPicker";
import MonitorPicker from "../components/ui/MonitorPicker";
import PropertyPicker from "../components/ui/PropertyPicker";
import TextAreaInput from "../components/ui/TextAreaInput";
import TimePickerInput from "../components/ui/TimePickerInput";
const BUCKET_URL = process.env.EXPO_PUBLIC_BUCKET;

function normalizeId(value: string | number | null | undefined) {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const numeric = Number(value);
  return Number.isFinite(numeric) ? numeric : value;
}

export type ReportImage = {
  id?: number;
  path?: string;
  uri: string;
  type?: string;
  name?: string;
  file?: unknown;
  isRemote: boolean; //  clave
  evidenceId?: string;
  storageKey?: string;
  missing?: boolean;
};

type FormFeedback = {
  title: string;
  message: string;
  actionLabel: string;
  icon: keyof typeof MaterialCommunityIcons.glyphMap;
  reauthenticate?: boolean;
  reference?: string;
  supportDetails?: string;
};

export default function NewReport() {
  const { themeStyle, themeColor, dark } = useAppTheme();
  const router = useRouter();
  const { user, session, signOut, registerBeforeSignOut, holdSessionForUpload } = useAuth();
  const authenticatedMonitorId = user ? String(user.id) : "";
  const { id, draftId } = useLocalSearchParams<{
    id?: string;
    draftId?: string;
  }>();

  /* =========================
     MODOS
  ========================== */
  const [isEditMode, setIsEditMode] = useState(false);
  const [isDraftMode, setIsDraftMode] = useState(false);
  const [currentDraftId, setCurrentDraftId] = useState<string | null>(null);
  const draftIdentity = useRef<string | null>(null);
  const submittedSuccessfully = useRef(false);
  const submissionLock = useRef(false);
  const [resumedDraft, setResumedDraft] = useState<LocalDraftReport | null>(null);
  const pendingSaves = useRef(0);
  const [draftSaving, setDraftSaving] = useState(false);
  const [draftSaveError, setDraftSaveError] = useState<string | null>(null);
  /* =========================
     ESTADOS
  ========================== */
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [feedbackCopied, setFeedbackCopied] = useState(false);

  const [propertyId, setPropertyId] = useState("");
  const [incidentId, setIncidentId] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [description, setDescription] = useState("");
  const [monitorId, setMonitorId] = useState(authenticatedMonitorId);
  const [incidentLocations, setIncidentLocations] = useState<any[]>([]);
  const [followings, setFollowings] = useState<any[]>([]);
  const [isHighPriority, setIsHighPriority] = useState(false);
  const [policeFirstResponderNotified, setPoliceFirstResponderNotified] =
    useState(false);
  const [policeFirstResponderScene, setPoliceFirstResponderScene] =
    useState("");
  const [properties, setProperties] = useState<any[]>([]);
  const [buildings, setBuildings] = useState<any[]>([]);
  const [monitors, setMonitors] = useState<any[]>([]);
  const [incidents, setIncidents] = useState<any[]>([]);
  const [propertyConfirmVisible, setPropertyConfirmVisible] = useState(false);
  const [propertyConfirmSearch, setPropertyConfirmSearch] = useState("");
  const [propertyConfirmSelection, setPropertyConfirmSelection] =
    useState<string>("");
  const [evidenceRequirementVisible, setEvidenceRequirementVisible] =
    useState(false);
  const [formFeedback, setFormFeedback] = useState<FormFeedback | null>(null);

  const [images, setImages] = useState<ReportImage[]>([]);
  // Capturas hechas desde los PCs de monitoreo. No son archivos: ya estan en
  // el servidor, asi que solo viajan sus IDs al enviar el reporte.
  const [pcCaptures, setPcCaptures] = useState<PcCapture[]>([]);

  const scrollRef = useRef<ScrollView>(null);
  const [evidenceRule, setEvidenceRule] = useState<ReportEvidenceRule | null>(null);
  const [ruleError, setRuleError] = useState<string | null>(null);
  const [checkingRule, setCheckingRule] = useState(false);
  const ruleCheckLock = useRef(false);
  const evidenceCounts = countReportEvidence(images, pcCaptures, evidenceRule || undefined);
  const requirementText = evidenceRule ? evidenceRequirementText(evidenceRule) : "Consultando requisitos de evidencias…";

  useFocusEffect(useCallback(() => {
    let active = true;
    if (!isEditMode) {
      setRuleError(null);
      void ReportEvidenceRulesService.getEffective(session).then(rule => {
        if (active) setEvidenceRule(rule);
      }).catch(error => {
        if (active) setRuleError(error instanceof Error ? error.message : "No se pudieron consultar los requisitos. Intenta nuevamente.");
      });
    }
    return () => { active = false; };
  }, [session, isEditMode]));
  const availableMonitors = useMemo(() => {
    if (!user) return monitors;
    if (monitors.some((monitor) => String(monitor.id) === String(user.id))) {
      return monitors;
    }

    return [
      ...monitors,
      {
        id: user.id,
        name: user.name,
        email: user.email || "",
        image: user.image,
        rol: { rolName: user.roleName },
      },
    ];
  }, [monitors, user]);

  const hasMeaningfulChanges = useCallback(() => {
    return (
      propertyId !== "" ||
      incidentId !== "" ||
      startTime !== "" ||
      endTime !== "" ||
      description.trim().length > 0 ||
      images.length > 0 ||
      pcCaptures.length > 0 ||
      incidentLocations.length > 0 ||
      followings.length > 0 ||
      isHighPriority === true ||
      policeFirstResponderNotified === true ||
      policeFirstResponderScene !== ""
    );
  }, [
    propertyId,
    incidentId,
    startTime,
    endTime,
    description,
    images,
    pcCaptures,
    incidentLocations,
    followings,
    isHighPriority,
    policeFirstResponderNotified,
    policeFirstResponderScene,
  ]);

  const getPropertyLabel = useCallback((property: any) => {
    return (
      property?.name ||
      property?.propertyName ||
      property?.label ||
      property?.address ||
      `Propiedad ${property?.id ?? ""}`.trim()
    );
  }, []);

  const openPropertyConfirmation = useCallback(() => {
    if (!propertyId) {
      Alert.alert(
        "Propiedad requerida",
        "Primero selecciona una propiedad antes de enviar el reporte.",
      );
      return;
    }

    setPropertyConfirmSelection("");
    setPropertyConfirmSearch("");
    setPropertyConfirmVisible(true);
  }, [propertyId]);

  const closePropertyConfirmation = useCallback(() => {
    if (submitting) return;
    setPropertyConfirmVisible(false);
    setPropertyConfirmSearch("");
    setPropertyConfirmSelection("");
  }, [submitting]);

  /* =========================
     RESET
  ========================== */
  const resetForm = useCallback(() => {
    setPropertyId("");
    setIncidentId("");
    setStartTime("");
    setEndTime("");
    setDescription("");
    setImages([]);
    setPcCaptures([]);
    setMonitorId(authenticatedMonitorId);
    setIncidentLocations([]);
    setFollowings([]);
    setIsHighPriority(false);
    setPoliceFirstResponderNotified(false);
    setPoliceFirstResponderScene("");
    setPropertyConfirmVisible(false);
    setPropertyConfirmSearch("");
    setPropertyConfirmSelection("");
  }, [authenticatedMonitorId]);

  const hydrateFromDraft = useCallback(
    (draft: LocalDraftReport) => {
      setPropertyId(draft.propertyId || "");
      setIncidentId(draft.incidentId || "");
      // Al continuar un borrador, la autoria siempre corresponde a la sesion
      // activa. Esto tambien permite que un supervisor reclame un borrador
      // antiguo que todavia no tenia propietario.
      setMonitorId(draft.monitorId || authenticatedMonitorId || "");

      setStartTime(draft.startTime || "");
      setEndTime(draft.endTime || "");
      setDescription(draft.description || "");
      setImages(draft.images || []);
      setPcCaptures(draft.pcCaptures || []);
      setIncidentLocations(draft.incidentLocations || []);
      setFollowings(draft.followings || []);
      setIsHighPriority(draft.isHighPriority || false);
      setPoliceFirstResponderNotified(
        draft.policeFirstResponderNotified || false,
      );
      setPoliceFirstResponderScene(draft.policeFirstResponderScene || "");
    },
    [authenticatedMonitorId],
  );

  const persistCurrentDraft = useCallback(async () => {
    //  NUNCA crear drafts en modo edición
    if (isEditMode || loading || submittedSuccessfully.current) return;

    //  Nada que guardar
    if (!hasMeaningfulChanges()) return;

    const localId = currentDraftId || draftIdentity.current || Crypto.randomUUID();
    draftIdentity.current = localId;
    if (!currentDraftId) { setCurrentDraftId(localId); setIsDraftMode(true); }
    const selectedProperty = properties.find(
      (p) => String(p.id) === String(propertyId),
    );
    const selectedIncident = incidents.find(
      (i) => String(i.id) === String(incidentId),
    );
    const selectedMonitor = availableMonitors.find(
      (m) => String(m.id) === String(monitorId),
    );

    const draft: LocalDraftReport = {
      localId,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
      ownerUserId: resumedDraft?.ownerUserId ?? user?.id,
      ownerUserName: resumedDraft?.ownerUserName || user?.name,
      lastEditedByUserId: user?.id,
      lastEditedByUserName: user?.name,

      propertyId,
      incidentId,
      monitorId,

      propertyName: selectedProperty?.name || "",
      incidentLabel:
        selectedIncident?.translate || selectedIncident?.incident || "",
      monitorName: selectedMonitor?.name || user?.name || "",

      startTime,
      endTime,
      description,
      images,
      pcCaptures,
      incidentLocations,
      followings,
      isHighPriority,
      policeFirstResponderNotified,
      policeFirstResponderScene,

      status: "draft",
    };

    pendingSaves.current += 1;
    setDraftSaving(true);
    try {
      const saved = await DraftService.save(draft);
      setDraftSaveError(null);
      return saved;
    } finally {
      pendingSaves.current -= 1;
      setDraftSaving(pendingSaves.current > 0);
    }
  }, [
    isEditMode, loading, resumedDraft,
    propertyId,
    incidentId,
    startTime,
    endTime,
    description,
    images,
    pcCaptures,
    incidentLocations,
    followings,
    isHighPriority,
    policeFirstResponderNotified,
    policeFirstResponderScene,
    currentDraftId,
    hasMeaningfulChanges,
    incidents,
    monitorId,
    availableMonitors,
    properties,
    user?.id,
    user?.name,
  ]);

  useEffect(() => {
    if (submitting) return;
    void persistCurrentDraft().catch(() => setDraftSaveError("No se pudo guardar el borrador o sus evidencias. Revisa el espacio del celular e intenta nuevamente."));
  }, [persistCurrentDraft, submitting]);

  const saveBeforeExit = useRef(persistCurrentDraft);
  saveBeforeExit.current = persistCurrentDraft;
  useEffect(() => registerBeforeSignOut(async () => {
    await saveBeforeExit.current();
    await DraftService.flushPendingWrites();
  }), [registerBeforeSignOut]);
  useEffect(() => {
    const listener = AppState.addEventListener("change", state => {
      if (state !== "active") {
        void saveBeforeExit.current().catch(() => setDraftSaveError("No se pudo guardar el borrador antes de salir. Revisa el almacenamiento."));
      }
    });
    return () => listener.remove();
  }, []);

  /* =========================
     CARGA INICIAL (3 MODOS)
  ========================== */
  useFocusEffect(
    useCallback(() => {
      const init = async () => {
        try {
          setLoading(true);

          // 🔵 EDICIÓN DESDE BACKEND
          if (id) {
            setIsEditMode(true);
            setIsDraftMode(false);
            setCurrentDraftId(null);

            await loadBackendReport(id);
            return;
          }

          // 🟡 CONTINUAR DRAFT EXISTENTE
          if (draftId) {
            if (!authenticatedMonitorId) return;

            const mayClaimLegacyDraft = true;
            const draft = await DraftService.getByIdForUser(
              draftId,
              authenticatedMonitorId,
              mayClaimLegacyDraft,
            );

            if (draft) {
              setIsEditMode(false);
              setIsDraftMode(true);
              setCurrentDraftId(draft.localId);
              draftIdentity.current = draft.localId;
              submittedSuccessfully.current = false;
              setResumedDraft(draft);

              hydrateFromDraft(draft);
            } else {
              Alert.alert(
                "Borrador no disponible",
                "Este borrador ya no está disponible en el celular.",
              );
              router.replace("/my-reports");
            }

            return;
          }

          draftIdentity.current = null;
          submittedSuccessfully.current = false;
          setResumedDraft(null);
          // 🟢 NUEVO REPORTE (VACÍO, SIN DRAFT AÚN)
          setIsEditMode(false);
          setIsDraftMode(false);
          setCurrentDraftId(null);

          resetForm();
        } catch (error) {
          console.error("Error inicializando formulario:", error);
        } finally {
          setLoading(false);
        }
      };

      init();
    }, [draftId, hydrateFromDraft, id, resetForm, router, authenticatedMonitorId]),
  );

  /* =========================
     AUTOGUARDADO DRAFT
===================
     CATÁLOGOS
  ========================== */
  useFocusEffect(
    useCallback(() => {
      const loadCatalogs = async () => {
        const results = await Promise.allSettled([
          ApiService.getProperties(),
          ApiService.getMonitors(),
          ApiService.getIncidents(),
        ]);

        const [propsResult, monitorsResult, incidentsResult] = results;
        const failedCatalogs: string[] = [];

        if (propsResult.status === "fulfilled") {
          setProperties(propsResult.value || []);
        } else {
          setProperties([]);
          failedCatalogs.push("propiedades");
          recordDiagnostic({
            source: "newReport.loadCatalogs.properties",
            message: "No se pudo cargar el catalogo de propiedades.",
            error: propsResult.reason,
          });
        }

        if (monitorsResult.status === "fulfilled") {
          setMonitors(monitorsResult.value || []);
        } else {
          setMonitors([]);
          failedCatalogs.push("monitores");
          recordDiagnostic({
            source: "newReport.loadCatalogs.monitors",
            message: "No se pudo cargar el catalogo de monitores.",
            error: monitorsResult.reason,
          });
        }

        if (incidentsResult.status === "fulfilled") {
          setIncidents(incidentsResult.value || []);
        } else {
          setIncidents([]);
          failedCatalogs.push("tipos de incidente");
          recordDiagnostic({
            source: "newReport.loadCatalogs.incidents",
            message: "No se pudo cargar el catalogo de incidentes.",
            error: incidentsResult.reason,
          });
        }

        if (failedCatalogs.length > 0) {
          Alert.alert(
            "Conexion inestable",
            `No se pudieron cargar: ${failedCatalogs.join(", ")}. Puedes intentar de nuevo entrando otra vez a esta pantalla.`,
          );
        }
      };
      void loadCatalogs();
    }, []),
  );

  useEffect(() => {
    let active = true;

    const loadBuildings = async () => {
      if (!propertyId) {
        setBuildings([]);
        return;
      }

      try {
        const data = await ApiService.getBuildings(propertyId);
        if (!active) {
          return;
        }

        setBuildings(Array.isArray(data) ? data : []);
      } catch (error) {
        if (!active) {
          return;
        }

        setBuildings([]);
        recordDiagnostic({
          source: "newReport.loadBuildings",
          message: "No se pudo cargar el listado de edificios para la propiedad.",
          error,
          extra: `propertyId=${propertyId}`,
        });
      }
    };

    void loadBuildings();

    return () => {
      active = false;
    };
  }, [propertyId]);

  /* =========================
     LOADERS
  ========================== */
  const loadBackendReport = async (reportId: string) => {
    const report = await ApiService.getReportById(reportId);

    setPropertyId(report.property?.id || "");
    setIncidentId(report.caseType?.id || "");
    setMonitorId(report.contributedBy?.id || "");
    setStartTime(report.incidentStartTime || "");
    setEndTime(report.incidentEndTime || "");
    setDescription(report.reportDetails || "");
    setIsHighPriority(report.priority === "ALTA");
    setPoliceFirstResponderNotified(
      report.policeFirstResponderNotified === true,
    );
    setPoliceFirstResponderScene(report.policeFirstResponderScene || "");
    setImages(
      report.evidences
        ?.filter((e: any) => e.path || e.url)
        .map((e: any) => {
          const path = e.url || e.path;
          return {
            id: e.id,
            path,
            uri: path.startsWith("http") ? path : `${BUCKET_URL}${path}`,
            isRemote: true,
          };
        }) || [],
    );
    setIncidentLocations(report.incidentLocations || []);
    setFollowings(report.followings || []);
  };

  /* =========================
     SUBMIT
  ========================== */
  const performSubmit = useCallback(
    async (confirmedPropertyId: string) => {
      if (!monitorId) {
        setFormFeedback({
          title: "Falta el responsable",
          message: "Selecciona la persona responsable del reporte antes de enviarlo.",
          actionLabel: "Seleccionar responsable",
          icon: "account-alert-outline",
        });
        return;
      }

      if (!description.trim()) {
        setFormFeedback({
          title: "Falta la descripción",
          message:
            "Escribe un resumen breve del incidente. Puede ser corto, pero necesitamos ese detalle para guardar el reporte correctamente.",
          actionLabel: "Completar descripción",
          icon: "note-text-outline",
        });
        return;
      }

      if (policeFirstResponderNotified && !policeFirstResponderScene) {
        Alert.alert(
          "Información requerida",
          "Selecciona si la policía llegó al lugar o si no llegó antes de enviar el reporte.",
        );
        return;
      }

      if (submissionLock.current) return;
      if (session && new Date(session.expiresAt).getTime() <= Date.now()) {
        setFormFeedback({ title: "El turno terminó", message: "El reporte quedará como borrador para continuar al iniciar sesión.", actionLabel: "Entendido", icon: "clock-outline" });
        return;
      }
      if (images.some(image => image.missing)) {
        setFormFeedback({ title: "Falta una evidencia", message: "Vuelve a adjuntar las evidencias que no están disponibles antes de enviar.", actionLabel: "Revisar evidencias", icon: "alert-circle-outline" });
        return;
      }
      submissionLock.current = true;
      const releaseSession = holdSessionForUpload();
      let submissionStage = "draft";
      try {
        setSubmitting(true);
        const savedDraft = await persistCurrentDraft();
        await DraftService.flushPendingWrites();
        submissionStage = "prepare";

        // Submit the durable draft copies, not gallery/cache URIs that may expire.
        const durableDraft = savedDraft
          ? await DraftService.getById(savedDraft.localId)
          : null;
        if (savedDraft && !durableDraft) {
          throw new Error("No se pudo recuperar el borrador guardado. Vuelve a abrirlo antes de enviar.");
        }
        const newImages = (durableDraft?.images || images).filter((img) => !img.isRemote);
        if (newImages.some((image) => image.missing)) {
          throw new Error("Falta una evidencia del borrador. Vuelve a adjuntarla antes de enviar.");
        }
        const selectedProperty = properties.find(
          (p) => String(p.id) === String(confirmedPropertyId),
        );
        const selectedIncident = incidents.find(
          (i) => String(i.id) === String(incidentId),
        );
        const selectedMonitor = availableMonitors.find(
          (m) => String(m.id) === String(monitorId),
        );
        const safePriority = isHighPriority ? "ALTA" : null;

        // ==========================
        // 🟢 CREAR REPORTE NUEVO
        // ==========================
        if (!isEditMode) {
          const payload = {
            clientSubmissionId: savedDraft?.localId || draftIdentity.current,
            draftCreatedByUserId: savedDraft?.ownerUserId || user?.id,
            submittedByUserId: user?.id,
            property: selectedProperty,
            contributedBy: selectedMonitor
              ? { ...selectedMonitor, id: normalizeId(selectedMonitor.id) }
              : { id: normalizeId(monitorId) },
            caseType: selectedIncident,
            incidentStartTime: startTime,
            incidentEndTime: endTime,
            reportDetails: description,
            followings,
            priority: safePriority,
            policeFirstResponderNotified,
            policeFirstResponderScene: policeFirstResponderNotified
              ? policeFirstResponderScene
              : null,
            incidentLocations,

            // 🔥 AQUÍ ESTABA EL PROBLEMA
            evidences: newImages.map((img, i) => ({
              uri: img.uri,
              type: img.type || "image/jpeg",
              name: img.name || `evidence_${i}.jpg`,
              file: img.file,
            })),

            // 🖥️ Evidencias capturadas desde el PC de monitoreo. Van en la
            // misma peticion que el reporte, solo los IDs: el archivo ya esta
            // en el servidor y conserva su calidad original.
            linkedCaptureIds: pcCaptures.map((capture) => capture.id),
            pcCaptures,
          };

          submissionStage = "send";
          const result = await ApiService.createReport(payload, session);
          if (result?.reportId && (savedDraft?.localId || draftIdentity.current)) {
            await DraftService.markSubmitted(savedDraft?.localId || draftIdentity.current!, result.reportId);
            if (savedDraft) setResumedDraft({ ...savedDraft, submittedReportId: result.reportId });
          }
          if (result?.status === "partial" || result?.failedCaptureCount > 0 || result?.failedEvidenceCount > 0) {
            const failure = Object.assign(new Error(result.failedCaptureDetails || "No se confirmó la vinculación de todas las capturas del PC."), { stage: "link" });
            const context = { reportId: result.reportId, submissionId: savedDraft?.localId || draftIdentity.current };
            const entry = recordDiagnostic({ source: "reports.link-captures", message: "Reporte creado con evidencias pendientes.", error: failure, extra: context });
            setFeedbackCopied(false);
            setFormFeedback({ title: `Reporte #${result.reportId} guardado; faltan evidencias`, message: `${failure.message} El borrador se conserva. Vuelve a enviar para completar este mismo reporte.`, actionLabel: "Revisar evidencias", icon: "alert-circle-outline", reference: entry.id, supportDetails: submissionSupportDetails(entry, failure, context) });
            return;
          }

        }

        // ==========================
        // ✏️ EDITAR REPORTE EXISTENTE
        // ==========================
        if (isEditMode && id) {
          submissionStage = "update";
          let failedEvidenceCount = 0;
          let failedCaptureCount = 0;
          const failedNames: string[] = [];
          const failureReasons: string[] = [];
          // 1️⃣ Actualizar datos del reporte
          await ApiService.updateReport(
            id,
            {
              property: selectedProperty,
              contributedBy: selectedMonitor
                ? { ...selectedMonitor, id: normalizeId(selectedMonitor.id) }
                : { id: normalizeId(monitorId) },
              caseType: selectedIncident,
              incidentStartTime: startTime,
              incidentEndTime: endTime,
              reportDetails: description,
              followings,
              priority: safePriority,
              policeFirstResponderNotified,
              policeFirstResponderScene: policeFirstResponderNotified
                ? policeFirstResponderScene
                : null,
              incidentLocations,
            },
            normalizeId(user?.id ?? monitorId),
          );

          // 2️⃣ Subir SOLO imágenes nuevas
          if (newImages.length > 0) {
            failedEvidenceCount = await ApiService.uploadPendingEvidencesSafely(
              id,
              newImages.map((img, index) => ({
                uri: img.uri,
                type: img.type || "image/jpeg",
                name: img.name || `evidence_${index}.jpg`,
                file: img.file,
              })),
              user?.id ?? monitorId,
              (uploaded: { uri: string }) => {
                // Confirmed uploads belong to the server; only retry pending files.
                setImages((previous) => previous.filter((image) => image.isRemote || image.uri !== uploaded.uri));
              },
              (file: { name?: string }, error: Error) => {
                failedNames.push(file.name || "Archivo sin nombre");
                failureReasons.push(`${file.name || "Archivo sin nombre"}: ${error.message}`);
              },
            );
          }

          // 3️⃣ Vincular las evidencias del PC (no se suben bytes, solo IDs)
          if (pcCaptures.length > 0) {
            try {
              await linkCapturesToReport(
                id,
                pcCaptures.map((capture) => capture.id),
                normalizeId(user?.id ?? monitorId),
              );
            } catch (error: any) {
              failedCaptureCount = pcCaptures.length;
              failureReasons.push(error?.message || "No se confirmaron las capturas del PC.");
            }
          }
          if (failedEvidenceCount > 0 || failedCaptureCount > 0) {
            const failure = Object.assign(new Error(failureReasons.join("\n")), { stage: failedEvidenceCount > 0 ? "upload" : "link" });
            const context = { isEditMode: true, reportId: id, submissionId: draftIdentity.current };
            const entry = recordDiagnostic({ source: "reports.attachments", message: "Reporte actualizado con evidencias pendientes.", error: failure, extra: context });
            const files = failedNames.length ? `Archivos pendientes: ${failedNames.slice(0, 3).join(", ")}${failedNames.length > 3 ? ` y ${failedNames.length - 3} más` : ""}. ` : "";
            const captureNames = pcCaptures.slice(0, 3).map((capture) => `#${capture.id} (${capture.stationName || capture.stationCode})`).join(", ");
            setFeedbackCopied(false);
            setFormFeedback({
              title: `Reporte #${id} actualizado; faltan evidencias`,
              message: `${files}${failedCaptureCount ? `Capturas del PC pendientes: ${captureNames}${pcCaptures.length > 3 ? ` y ${pcCaptures.length - 3} más` : ""}. ` : ""}Los datos del reporte quedaron guardados. Conservamos las evidencias pendientes en este formulario para que puedas volver a enviarlas. Los archivos ya confirmados no se subirán otra vez.`,
              actionLabel: "Revisar evidencias",
              icon: "alert-circle-outline",
              reference: entry.id,
              supportDetails: submissionSupportDetails(entry, failure, context),
            });
            return;
          }
        }

        submittedSuccessfully.current = true;
        const completedId = currentDraftId || draftIdentity.current;
        if (completedId) await DraftService.delete(completedId);

        resetForm();
        router.replace("/(drawer)");
      } catch (e: any) {
        const failure = Object.assign(e instanceof Error ? e : new Error(String(e)), { stage: e?.stage || submissionStage });
        const context = { isEditMode, reportId: id, submissionId: draftIdentity.current };
        const feedback = submissionFailureFeedback(failure, context);
        const entry = recordDiagnostic({ source: "reports.submit", message: feedback.message, error: failure, extra: context });
        setFeedbackCopied(false);
        setFormFeedback({
          ...feedback,
          reference: entry.id,
          supportDetails: submissionSupportDetails(entry, failure, context),
        });
      } finally {
        submissionLock.current = false;
        releaseSession();
        setSubmitting(false);
      }
    },
    [
      currentDraftId, session, holdSessionForUpload, persistCurrentDraft,
      description,
      endTime,
      followings,
      id,
      images,
      incidentId,
      incidentLocations,
      incidents,
      isEditMode,
      pcCaptures,
      isHighPriority,
      monitorId,
      availableMonitors,
      policeFirstResponderNotified,
      policeFirstResponderScene,
      properties,
      resetForm,
      router,
      startTime,
      user?.id,
    ],
  );

  const handleSubmitPress = useCallback(async () => {
    if (submitting || ruleCheckLock.current) return;
    if (isEditMode) { openPropertyConfirmation(); return; }
    ruleCheckLock.current = true;
    setCheckingRule(true);
    setRuleError(null);
    try {
      const rule = await ReportEvidenceRulesService.getEffective(session);
      setEvidenceRule(rule);
      if (!resumedDraft?.submittedReportId && !countReportEvidence(images, pcCaptures, rule).meetsMinimum) {
        setEvidenceRequirementVisible(true);
        return;
      }
      openPropertyConfirmation();
    } catch (error) {
      const failure = Object.assign(error instanceof Error ? error : new Error(String(error)), { stage: "rules" });
      const context = { submissionId: draftIdentity.current };
      const feedback = submissionFailureFeedback(failure, context);
      const entry = recordDiagnostic({ source: "reports.rules", message: feedback.message, error: failure, extra: context });
      setRuleError(feedback.message);
      setFeedbackCopied(false);
      setFormFeedback({ ...feedback, reference: entry.id, supportDetails: submissionSupportDetails(entry, failure, context) });
    } finally { ruleCheckLock.current = false; setCheckingRule(false); }
  }, [submitting, isEditMode, openPropertyConfirmation, session, images, pcCaptures, resumedDraft?.submittedReportId]);

  const handleConfirmPropertyAndSubmit = useCallback(() => {
    const confirmedPropertyId = propertyConfirmSelection;

    if (!confirmedPropertyId) {
      Alert.alert(
        "Verificación requerida",
        "Busca y selecciona manualmente la propiedad antes de confirmar el envío.",
      );
      return;
    }

    if (String(confirmedPropertyId) !== String(propertyId)) {
      closePropertyConfirmation();
      Alert.alert(
        "Propiedades no coinciden",
        "La propiedad verificada no coincide con la propiedad seleccionada en el formulario. Revisa la propiedad antes de enviar el reporte.",
      );
      return;
    }

    closePropertyConfirmation();
    void performSubmit(confirmedPropertyId);
  }, [
    closePropertyConfirmation,
    performSubmit,
    propertyConfirmSelection,
    propertyId,
  ]);

  const filteredConfirmationProperties = properties.filter((property) =>
    getPropertyLabel(property)
      .toLowerCase()
      .includes(propertyConfirmSearch.toLowerCase()),
  );
  /* =========================
     UI
  ========================== */
  if (loading) {
    return (
      <View className="flex-1 items-center justify-center">
        <ActivityIndicator size="large" color={themeColor("#C9A13B")} />
      </View>
    );
  }
  return (
    <ScrollView
      ref={scrollRef}
      contentContainerStyle={{ paddingBottom: 0 }}
      className="px-3"
    >
      <View className="flex-1 bg-gray-50 dark:bg-[#152238]">
        <ImageBackground
          source={require("../../assets/images/gray-background.png")}
          style={{
            width: "100%",
            height: "100%",
            flex: 1,
            backgroundColor: dark ? "#0C1422" : "#F9F7F1",
          }}
          imageStyle={{
            position: "absolute",
            top: 0,
            right: -120,
            width: 1200,
            height: "120%",
            resizeMode: "cover",
            opacity: dark ? 0 : 1,
          }}
        >
          <Header
            title={
              isEditMode
                ? "Editar Reporte"
                : isDraftMode
                  ? "Continuar Reporte"
                  : "Crear Reporte"
            }
            onBack={() => router.replace("/(drawer)")}
          />

          <ScrollView
            showsVerticalScrollIndicator={false}
            className="px-4 py-6"
            contentContainerStyle={{ paddingBottom: 60 }}
          >
            {/* ========================
              PROPERTY
          ======================== */}
            <PropertyPicker
              label="Propiedad"
              properties={properties}
              selectedId={propertyId}
              onSelect={setPropertyId}
            />

            {!isEditMode && currentDraftId && !draftSaveError ? <Text accessibilityLiveRegion="polite" style={themeStyle({ color: "#514A3B", marginBottom: 12 })}>{draftSaving ? "Guardando borrador y evidencias…" : "Borrador guardado en este celular"}</Text> : null}
            {draftSaveError ? <Text accessibilityRole="alert" style={themeStyle({ color: "#8A1C13", marginBottom: 16 })}>{draftSaveError}</Text> : null}
            {resumedDraft?.ownerUserName ? <Text style={themeStyle({ color: "#514A3B", marginBottom: 12 })}>Borrador iniciado por {resumedDraft.ownerUserName}. Puedes continuarlo y ajustar el responsable.</Text> : null}
            {/* ========================
              MONITOR
          ======================== */}
            <MonitorPicker
              label="Responsable"
              monitors={availableMonitors}
              selectedId={monitorId}
              onSelect={setMonitorId}
              disabled={isEditMode && user?.roleName?.toLowerCase() === "monitor"}
              helperText={
                isEditMode
                  ? user?.roleName?.toLowerCase() === "monitor"
                    ? "Al editar, el responsable se conserva. Un supervisor puede reasignarlo."
                    : "Como supervisor, puedes corregir el responsable del reporte."
                  : "Se preselecciona tu usuario. Cámbialo si envías el reporte por otra persona."
              }
            />

            {/* ========================
              INCIDENT
          ======================== */}
            <IncidentPicker
              label="Tipo de incidente"
              incidents={incidents}
              selectedId={incidentId}
              onSelect={(value) => setIncidentId(String(value))}
            />

            {/* ========================
              PRIORIDAD
          ======================== */}
            <View className="mt-2 items-start">
              <TouchableOpacity
                onPress={() => setIsHighPriority(!isHighPriority)}
                className={`px-4 py-2 rounded-full border flex-row items-center ${
                  isHighPriority
                    ? "bg-[#ac2b2b] border-[#C9A13B] dark:border-[#A78A46]"
                    : "bg-white dark:bg-[#152238] border-[#C9A13B]/40 dark:border-[#A78A46]/40"
                }`}
              >
                <Ionicons
                  name={
                    isHighPriority ? "alert-circle" : "alert-circle-outline"
                  }
                  size={18}
                  color={themeColor(isHighPriority ? "#fff" : "#C9A13B")}
                  style={{ marginRight: 6 }}
                />
                <Text
                  className={`text-sm font-semibold ${
                    isHighPriority ? "text-white" : "text-[#C9A13B] dark:text-[#E0B035]"
                  }`}
                >
                  {isHighPriority ? "Prioridad Alta" : "Marcar como Prioridad"}
                </Text>
              </TouchableOpacity>
            </View>

            {/* ========================
              POLICIA
          ======================== */}
            <View className="mt-5">
              <Text className="font-semibold text-[#A67C00] dark:text-[#E0B035] mb-1">
                ¿Se llamó a la policía?
              </Text>

              <View
                className="border border-[#F2DEA2] dark:border-[#637A95] rounded-xl bg-[#fffbe6] dark:bg-[#0C1422] px-4 py-3 mb-4"
                style={themeStyle({
                  shadowColor: "#000",
                  shadowOpacity: 0.04,
                  shadowRadius: 3,
                })}
              >
                <View className="flex-row items-center justify-between">
                  <View className="flex-row items-center">
                    <MaterialCommunityIcons
                      name="shield-check-outline"
                      size={20}
                      color={themeColor("#A67C00")}
                    />

                    <Text className="ml-2 text-base text-gray-800 dark:text-[#E8EDF5] font-medium">
                      Notificación policial
                    </Text>
                  </View>

                  <View className="flex-row items-center">
                    <Text
                      className={`mr-2 font-medium ${
                        policeFirstResponderNotified
                          ? "text-[#A67C00] dark:text-[#E0B035]"
                          : "text-gray-500 dark:text-[#AAB9CD]"
                      }`}
                    >
                      {policeFirstResponderNotified ? "Sí" : "No"}
                    </Text>

                    <Switch
                      value={policeFirstResponderNotified}
                      onValueChange={(value) => {
                        setPoliceFirstResponderNotified(value);

                        if (!value) {
                          setPoliceFirstResponderScene("");
                        }
                      }}
                      trackColor={{
                        false: "#D9D9D9",
                        true: "#D9C27A",
                      }}
                      thumbColor={
                        policeFirstResponderNotified ? "#A67C00" : "#FFFFFF"
                      }
                    />
                  </View>
                </View>

                {policeFirstResponderNotified && (
                  <View className="mt-4 pt-3 border-t border-[#F2DEA2] dark:border-[#637A95]">
                    <Text className="text-sm font-medium text-[#6A5F3B] dark:text-[#AAB9CD] mb-3">
                      ¿La policía llegó al lugar?
                    </Text>

                    <View className="flex-row gap-2">
                      {[
                        { value: "Yes", label: "Llegaron" },
                        { value: "No", label: "No llegaron" },
                      ].map((option) => {
                        const selected =
                          policeFirstResponderScene === option.value;

                        return (
                          <TouchableOpacity
                            key={option.value}
                            onPress={() =>
                              setPoliceFirstResponderScene(option.value)
                            }
                            className={`flex-1 py-3 rounded-xl border flex-row justify-center items-center ${
                              selected
                                ? "bg-[#EFF6FF] dark:bg-[#0C1422] border-[#0A6BB8] dark:border-[#5486B3]"
                                : "bg-white dark:bg-[#152238] border-[#F2DEA2] dark:border-[#637A95]"
                            }`}
                          >
                            <Text
                              className={`font-medium ${
                                selected ? "text-[#0A6BB8] dark:text-[#7CC4FF]" : "text-gray-700 dark:text-[#E8EDF5]"
                              }`}
                            >
                              {option.label}
                            </Text>

                            {selected && (
                              <Ionicons
                                name="checkmark-circle"
                                size={18}
                                color={themeColor("#0A6BB8")}
                                style={{ marginLeft: 6 }}
                              />
                            )}
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </View>
                )}
              </View>
            </View>
            {/* ========================
              HORAS
          ======================== */}
            <View className="mt-1 flex-row gap-3">
              <View className="flex-1">
                <TimePickerInput
                  label="Hora de inicio"
                  value={startTime}
                  onChange={setStartTime}
                  placeholder="Ej: 14:30"
                  icon={
                    <MaterialCommunityIcons
                      name="clock-outline"
                      size={20}
                      color={themeColor("#A67C00")}
                    />
                  }
                />
              </View>

              <View className="flex-1">
                <TimePickerInput
                  label="Hora de fin"
                  value={endTime}
                  onChange={setEndTime}
                  placeholder="Ej: 16:00"
                  icon={
                    <MaterialCommunityIcons
                      name="clock-end"
                      size={20}
                      color={themeColor("#A67C00")}
                    />
                  }
                />
              </View>
            </View>

            {/* ========================
              FOLLOWINGS
          ======================== */}
            <CameraFollowingsForm
              followings={followings}
              setFollowings={setFollowings}
            />

            {/* ========================
              DESCRIPCIÓN
          ======================== */}
            <TextAreaInput
              label="Descripción"
              value={description}
              onChange={setDescription}
              placeholder="Describe brevemente el incidente..."
              icon={
                <MaterialCommunityIcons
                  name="note-text-outline"
                  size={22}
                  color={themeColor("#A67C00")}
                />
              }
            />

            {/* ========================
              IMÁGENES
          ======================== */}

            {!isEditMode ? <View style={{ marginBottom: 16 }}>
              <Text accessibilityLiveRegion="polite" style={themeStyle({ color: "#514A3B", lineHeight: 22 })}>{requirementText} Cuentan las evidencias del celular y del PC.</Text>
              {evidenceRule ? <Text style={themeStyle({ color: "#514A3B", marginTop: 6 })}>Fotos: {evidenceCounts.photos} · Videos: {evidenceCounts.videos} · Total: {evidenceCounts.total}</Text> : null}
              {ruleError ? <Text accessibilityRole="alert" style={themeStyle({ color: "#8A1C13", marginTop: 8, lineHeight: 22 })}>{ruleError}</Text> : null}
            </View> : null}
            <ImageUploader
              key={images.map((i) => i.uri).join("|")}
              label="Evidencias"
              images={images}
              setImages={setImages}
              pcCaptures={pcCaptures}
              setPcCaptures={setPcCaptures}
              maxImages={Math.max(10, evidenceRule?.minTotal || 0)}
              onRemoveRemoteImage={async (image) => {
                await ApiService.deletePendingEvidence(
                  id!,
                  {
                    id: image.id,
                    path: image.path || image.uri.replace(BUCKET_URL || "", ""),
                  },
                  normalizeId(user?.id ?? monitorId),
                );
              }}
            />
            {/* ========================
              UBICACIONES
          ======================== */}
            {!isEditMode && (
              <IncidentLocationsSelector
                property={properties.find((p) => String(p.id) === String(propertyId))}
                buildings={buildings}
                onLocationsChange={setIncidentLocations}
              />
            )}

            {/* ========================
              SUBMIT
          ======================== */}
            <TouchableOpacity
              disabled={submitting || checkingRule}
              onPress={handleSubmitPress}
              activeOpacity={0.9}
              className={`flex-row rounded-2xl py-4 justify-center items-center shadow-lg ${
                submitting || checkingRule ? "bg-[#006bb3]/60" : "bg-[#006bb3]"
              }`}
            >
              {submitting || checkingRule ? (
                <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}><ActivityIndicator color={themeColor("#fff")} /><Text style={themeStyle({ color: "white" })}>{checkingRule ? "Verificando requisitos…" : "Enviando…"}</Text></View>
              ) : (
                <>
                  <Ionicons
                    name={isEditMode ? "save-outline" : "send"}
                    size={20}
                    color={themeColor("white")}
                    style={{ marginRight: 8 }}
                  />
                  <Text className="text-white font-semibold text-base">
                    {isEditMode ? "Guardar Cambios" : "Enviar Reporte"}
                  </Text>
                </>
              )}
            </TouchableOpacity>
          </ScrollView>
        </ImageBackground>
      </View>

      <Modal
        visible={evidenceRequirementVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setEvidenceRequirementVisible(false)}
      >
        <View className="flex-1 justify-center bg-black/60 px-5">
          <View className="overflow-hidden rounded-[30px] border border-[#E8D9A3] dark:border-[#637A95] bg-white dark:bg-[#152238] shadow-2xl">
            <View className="bg-[#FFF8E6] dark:bg-[#0C1422] px-6 py-6">
              <View className="h-16 w-16 items-center justify-center rounded-3xl bg-white dark:bg-[#152238] border border-[#F2DEA2] dark:border-[#637A95] shadow-sm">
                <MaterialCommunityIcons
                  name="camera-plus-outline"
                  size={34}
                  color={themeColor("#A67C00")}
                />
              </View>

              <Text className="mt-5 text-[11px] font-bold uppercase tracking-[0.28em] text-[#A67C00] dark:text-[#E0B035]">
                Evidencias requeridas
              </Text>
              <Text className="mt-2 text-[26px] font-extrabold leading-8 text-[#0F172A] dark:text-[#E8EDF5]">
                {requirementText}
              </Text>
              <Text className="mt-3 text-base leading-6 text-[#475569] dark:text-[#7CC4FF]">
                Cuentan las evidencias del celular y del PC. Tu formulario sigue guardado tal como lo tienes.
              </Text>
            </View>

            <View className="px-6 py-5">
              <View className="rounded-2xl border border-[#E2E8F0] dark:border-[#637A95] bg-[#F8FAFC] dark:bg-[#152238] px-4 py-3">
                <Text className="text-sm font-semibold text-[#0F172A] dark:text-[#E8EDF5]">
                  Evidencias actuales
                </Text>
                <Text className="mt-1 text-sm text-[#64748B] dark:text-[#AAB9CD]">
                  Fotos: {evidenceCounts.photos}/{evidenceRule?.minPhotos ?? 0} · Videos: {evidenceCounts.videos}/{evidenceRule?.minVideos ?? 0} · Total: {evidenceCounts.total}/{evidenceRule?.minTotal ?? 0}
                </Text>
              </View>

              <TouchableOpacity
                onPress={() => setEvidenceRequirementVisible(false)}
                activeOpacity={0.9}
                className="mt-5 rounded-2xl bg-[#006bb3] py-4"
              >
                <Text className="text-center text-base font-bold text-white">
                  Agregar evidencias
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={Boolean(formFeedback)}
        transparent
        animationType="fade"
        onRequestClose={() => setFormFeedback(null)}
      >
        <View className="flex-1 justify-center bg-black/60 px-5">
          <View style={{ maxHeight: "85%" }} className="overflow-hidden rounded-[30px] border border-[#E8D9A3] dark:border-[#637A95] bg-white dark:bg-[#152238] shadow-2xl">
            <ScrollView style={{ flexGrow: 0 }} contentContainerStyle={{ paddingHorizontal: 24, paddingVertical: 24 }} className="bg-[#FFF8E6] dark:bg-[#0C1422]">
              <View className="h-16 w-16 items-center justify-center rounded-3xl border border-[#F2DEA2] dark:border-[#637A95] bg-white dark:bg-[#152238] shadow-sm">
                <MaterialCommunityIcons
                  name={formFeedback?.icon || "alert-circle-outline"}
                  size={34}
                  color={themeColor("#A67C00")}
                />
              </View>

              <Text accessibilityRole="header" className="mt-5 text-[25px] font-extrabold leading-8 text-[#0F172A] dark:text-[#E8EDF5]">
                {formFeedback?.title}
              </Text>
              <Text className="mt-3 text-base leading-6 text-[#475569] dark:text-[#7CC4FF]">
                {formFeedback?.message}
              </Text>
              {formFeedback?.reference ? <Text selectable className="mt-3 text-sm text-[#475569] dark:text-[#AAB9CD]">Referencia para soporte: {formFeedback.reference}</Text> : null}
            </ScrollView>

            <View className="px-6 py-5">
              {formFeedback?.supportDetails ? <TouchableOpacity
                accessibilityRole="button"
                onPress={() => {
                  void Clipboard.setStringAsync(formFeedback?.supportDetails || "").then(() => setFeedbackCopied(true)).catch(() => Alert.alert("No se pudo copiar", "Envía una captura de este mensaje con la referencia para soporte."));
                }}
                style={{ minHeight: 48, justifyContent: "center", marginBottom: 8 }}
              ><Text className="text-center text-base font-semibold text-[#006BB3] dark:text-[#7CC4FF]">{feedbackCopied ? "Información copiada" : "Copiar para soporte"}</Text></TouchableOpacity> : null}
              <TouchableOpacity
                onPress={() => {
                  if (!formFeedback?.reauthenticate) { setFormFeedback(null); return; }
                  void signOut().catch(() => setFormFeedback({ title: "No se pudo cerrar la sesión", message: "No se pudo guardar el borrador antes de cerrar. Revisa el espacio del celular e intenta nuevamente.", actionLabel: "Reintentar", icon: "alert-circle-outline", reauthenticate: true }));
                }}
                activeOpacity={0.9}
                className="rounded-2xl bg-[#006bb3] py-4"
              >
                <Text className="text-center text-base font-bold text-white">
                  {formFeedback?.actionLabel || "Revisar reporte"}
                </Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        visible={propertyConfirmVisible}
        transparent
        animationType="fade"
        onRequestClose={closePropertyConfirmation}
      >
        <TouchableWithoutFeedback onPress={closePropertyConfirmation}>
          <View className="flex-1 bg-black/60 justify-center px-4">
            <TouchableWithoutFeedback>
              <View className="overflow-hidden rounded-[28px] border border-[#E2E8F0] dark:border-[#637A95] bg-white dark:bg-[#152238]">
                <View className="border-b border-[#E8D9A3] dark:border-[#637A95] bg-[#FFF9E8] dark:bg-[#0C1422] px-5 py-4">
                  <Text className="text-[11px] font-semibold uppercase tracking-[0.28em] text-[#A67C00] dark:text-[#E0B035]">
                    Verificar propiedad
                  </Text>
                  <Text className="mt-2 text-[22px] font-bold leading-7 text-[#0F172A] dark:text-[#E8EDF5]">
                    Confirma antes de enviar
                  </Text>
                  <Text className="mt-2 text-sm leading-5 text-[#475569] dark:text-[#7CC4FF]">
                    ¿Estas seguro de que vas a subir este reporte a esta
                    propiedad? Debes confirmar exactamente la misma del
                    formulario.
                  </Text>
                </View>

                <View className="px-5 pt-4">
                  <View className="mt-4 flex-row items-center border border-[#F2DEA2] dark:border-[#637A95] rounded-lg px-3 py-2 bg-[#FFFBE6] dark:bg-[#0C1422]">
                    <MaterialCommunityIcons
                      name="magnify"
                      size={20}
                      color={themeColor("#A67C00")}
                    />
                    <TextInput
                      value={propertyConfirmSearch}
                      onChangeText={setPropertyConfirmSearch}
                      placeholder="Buscar propiedad..."
                      placeholderTextColor={themeColor("#B8A896")}
                      className="ml-3 flex-1 text-sm text-[#0F172A] dark:text-[#E8EDF5]"
                    />
                  </View>
                </View>

                <View className="max-h-[44%] px-5 pt-3">
                  <FlatList
                    data={filteredConfirmationProperties}
                    keyExtractor={(item) => String(item.id)}
                    keyboardShouldPersistTaps="handled"
                    showsVerticalScrollIndicator={false}
                    renderItem={({ item }) => {
                      const isSelected =
                        String(item.id) === String(propertyConfirmSelection);

                      return (
                        <TouchableOpacity
                          onPress={() =>
                            setPropertyConfirmSelection(String(item.id))
                          }
                          className={`mb-1 rounded-lg border px-3 py-3 ${
                            isSelected
                              ? "border-[#F2DEA2] dark:border-[#637A95] bg-[#F8F3DA] dark:bg-[#1C2D43]"
                              : "border-[#EFEFEF] dark:border-[#637A95] bg-white dark:bg-[#152238]"
                          }`}
                        >
                          <Text
                            className={`text-base font-semibold ${
                              isSelected ? "text-[#A67C00] dark:text-[#E0B035]" : "text-[#0F172A] dark:text-[#E8EDF5]"
                            }`}
                            numberOfLines={1}
                          >
                            {getPropertyLabel(item)}
                          </Text>
                        </TouchableOpacity>
                      );
                    }}
                    ListEmptyComponent={
                      <View className="rounded-lg border border-dashed border-[#F2DEA2] dark:border-[#637A95] bg-[#FFFBE6] dark:bg-[#0C1422] px-4 py-6">
                        <Text className="text-center text-sm text-[#7A7464] dark:text-[#AAB9CD]">
                          No se encontraron propiedades.
                        </Text>
                      </View>
                    }
                  />
                </View>

                <View className="flex-row gap-3 border-t border-[#E5E7EB] dark:border-[#637A95] px-4 py-4">
                  <TouchableOpacity
                    onPress={closePropertyConfirmation}
                    className="flex-1 rounded-2xl border border-[#E5E7EB] dark:border-[#637A95] bg-white dark:bg-[#152238] px-4 py-4"
                  >
                    <Text className="text-center font-semibold text-[#475569] dark:text-[#7CC4FF]">
                      Cancelar
                    </Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={handleConfirmPropertyAndSubmit}
                    disabled={submitting || !propertyConfirmSelection}
                    className={`flex-1 rounded-2xl px-4 py-4 ${
                      submitting || !propertyConfirmSelection
                        ? "bg-[#D1D5DB] dark:bg-[#1C2D43]"
                        : "bg-[#006bb3]"
                    }`}
                  >
                    <Text
                      className={`text-center font-semibold ${
                        submitting || !propertyConfirmSelection
                          ? "text-[#94A3B8] dark:text-[#7CC4FF]"
                          : "text-white"
                      }`}
                    >
                      {submitting ? "Enviando..." : "Verificar y enviar"}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>
            </TouchableWithoutFeedback>
          </View>
        </TouchableWithoutFeedback>
      </Modal>
    </ScrollView>
  );
}
