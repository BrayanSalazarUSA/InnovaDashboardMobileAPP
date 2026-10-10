import { useAppTheme } from "@/providers/ThemeProvider";
import { Ionicons } from "@expo/vector-icons";
import { Buffer } from "buffer";
import { StatusBar } from "expo-status-bar";
import { SafeAreaView } from "react-native-safe-area-context";
import UserAvatar from "../components/common/UserAvatar";
import { OPERATIONAL_COLORS as colors } from "@/constants/operationalTheme";
import React, { useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  MobileAuthError,
  MobileAuthService,
} from "@/services/mobileAuth";
import type { LoginUser } from "@/types/auth";
import { useAuth } from "../_providers/AuthProvider";

function normalizeSearch(value: string) {
  return value
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

function roleLabel(user: LoginUser) {
  const role = (user.roleName || user.rol?.rolName)?.toLowerCase();
  return role === "supervisor" ? "Supervisor" : "Monitor";
}

function PasswordField({
  label,
  value,
  onChangeText,
  visible,
  onToggleVisibility,
  returnKeyType = "next",
  onSubmitEditing,
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  visible: boolean;
  onToggleVisibility: () => void;
  returnKeyType?: "next" | "done";
  onSubmitEditing?: () => void;
}) {
  const { themeStyle, themeColor } = useAppTheme();
  const [focused, setFocused] = useState(false);
  return (
    <View style={themeStyle(styles.fieldGroup)}>
      <Text style={themeStyle(styles.fieldLabel)}>{label}</Text>
      <View style={themeStyle([styles.inputShell, focused && { borderColor: colors.blue, borderWidth: 2 }])}>
        <Ionicons name="lock-closed-outline" size={20} color={themeColor("#006BB3")} />
        <TextInput
          value={value}
          onChangeText={onChangeText}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          secureTextEntry={!visible}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="password"
          textContentType="password"
          maxLength={72}
          returnKeyType={returnKeyType}
          onSubmitEditing={onSubmitEditing}
          style={themeStyle(styles.credentialInput)}
          accessibilityLabel={label}
        />
        <Pressable
          onPress={onToggleVisibility}
          accessibilityRole="button"
          accessibilityLabel={visible ? `Ocultar ${label}` : `Mostrar ${label}`}
          hitSlop={10}
          style={themeStyle(styles.visibilityButton)}
        >
          <Ionicons
            name={visible ? "eye-off-outline" : "eye-outline"}
            size={21}
            color={themeColor("#685F4A")}
          />
        </Pressable>
      </View>
    </View>
  );
}

function Requirement({ met, label }: { met: boolean; label: string }) {
  const { themeStyle, themeColor } = useAppTheme();
  return (
    <View style={themeStyle(styles.requirementRow)}>
      <Ionicons
        name={met ? "checkmark-circle" : "ellipse-outline"}
        size={18}
        color={themeColor(met ? "#18794E" : "#827A68")}
      />
      <Text style={themeStyle([styles.requirementText, met && styles.requirementMet])}>
        {label}
      </Text>
    </View>
  );
}

export default function LoginScreen() {
  const { themeStyle, themeColor, dark, toggleTheme } = useAppTheme();
  const { signIn, completeFirstAccess } = useAuth();
  const [users, setUsers] = useState<LoginUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<LoginUser | null>(null);
  const [search, setSearch] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [passwordVisible, setPasswordVisible] = useState(false);
  const [confirmationVisible, setConfirmationVisible] = useState(false);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [failedAttempts, setFailedAttempts] = useState(0);
  const [lockedUntil, setLockedUntil] = useState<number | null>(null);
  const [now, setNow] = useState(Date.now());

  const loadUsers = async () => {
    setLoadingUsers(true);
    setErrorMessage(null);
    try {
      setUsers(await MobileAuthService.listUsers());
    } catch (error) {
      setUsers([]);
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "No se pudo cargar el personal disponible.",
      );
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    void loadUsers();
  }, []);

  useEffect(() => {
    if (!lockedUntil) return;
    const interval = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(interval);
  }, [lockedUntil]);

  const lockSeconds = lockedUntil
    ? Math.max(Math.ceil((lockedUntil - now) / 1000), 0)
    : 0;
  const isLocked = lockSeconds > 0;

  useEffect(() => {
    if (lockedUntil && lockSeconds === 0) {
      setLockedUntil(null);
      setFailedAttempts(0);
      setErrorMessage(null);
    }
  }, [lockSeconds, lockedUntil]);

  const visibleUsers = useMemo(() => {
    const needle = normalizeSearch(search);
    if (!needle) return users;
    return users.filter((user) =>
      normalizeSearch(`${user.name} ${roleLabel(user)}`).includes(needle),
    );
  }, [search, users]);

  const isFirstAccess = selectedUser?.passwordConfigured !== true;
  const hasMinimumLength = password.length >= 8;
  const hasLetter = /[A-Za-zÀ-ÖØ-öø-ÿ]/.test(password);
  const hasNumber = /\d/.test(password);
  const fitsBackendLimit =
    password.length > 0 && Buffer.byteLength(password, "utf8") <= 72;
  const passwordsMatch = password.length > 0 && password === confirmation;
  const validNewPassword =
    hasMinimumLength && hasLetter && hasNumber && fitsBackendLimit;
  const canSubmit = selectedUser
    ? isFirstAccess
      ? validNewPassword && passwordsMatch
      : Boolean(password)
    : false;

  const resetCredentials = () => {
    setPassword("");
    setConfirmation("");
    setPasswordVisible(false);
    setConfirmationVisible(false);
    setErrorMessage(null);
  };

  const selectUser = (user: LoginUser) => {
    setSelectedUser(user);
    resetCredentials();
  };

  const changeUser = () => {
    setSelectedUser(null);
    resetCredentials();
    setFailedAttempts(0);
    setLockedUntil(null);
  };

  const registerLocalFailure = () => {
    const nextAttempts = failedAttempts + 1;
    setFailedAttempts(nextAttempts);
    if (nextAttempts >= 3) {
      setLockedUntil(Date.now() + 30_000);
      setNow(Date.now());
    }
  };

  const submit = async () => {
    if (!selectedUser || !canSubmit || submitting || isLocked) return;

    setSubmitting(true);
    setErrorMessage(null);
    try {
      if (isFirstAccess) {
        await completeFirstAccess(
          selectedUser,
          password,
          confirmation,
        );
      } else {
        await signIn(selectedUser, password);
      }
    } catch (error) {
      const authError = error instanceof MobileAuthError ? error : null;

      if (authError?.code === "PASSWORD_SETUP_REQUIRED") {
        setSelectedUser({ ...selectedUser, passwordConfigured: false });
        resetCredentials();
        return;
      }
      if (authError?.code === "PASSWORD_ALREADY_CONFIGURED") {
        setSelectedUser({ ...selectedUser, passwordConfigured: true });
        resetCredentials();
        setErrorMessage("La contraseña ya fue creada. Ingresa con ella.");
        return;
      }

      registerLocalFailure();
      setPassword("");
      setConfirmation("");
      setErrorMessage(
        error instanceof Error
          ? error.message
          : "No se pudo iniciar sesión. Intenta nuevamente.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const renderUser = ({ item }: { item: LoginUser }) => (
    <Pressable
      onPress={() => selectUser(item)}
      accessibilityRole="button"
      accessibilityLabel={`Ingresar como ${item.name}, ${roleLabel(item)}`}
      style={themeStyle(styles.userRow)}
      android_ripple={{ color: "#E0EAF4" }}
    >
      <UserAvatar name={item.name} image={item.image} size={48} style={{ marginRight: 14 }} />
      <View style={themeStyle(styles.userText)}>
        <Text style={themeStyle(styles.userName)} numberOfLines={2}>
          {item.name}
        </Text>
        <View style={themeStyle(styles.userMetaRow)}>
          <Text style={themeStyle(styles.userRole)}>{roleLabel(item)}</Text>
          {!item.passwordConfigured ? (
            <Text style={themeStyle(styles.firstAccessLabel)}>Primer acceso</Text>
          ) : null}
        </View>
      </View>
      <Ionicons name="chevron-forward" size={22} color={themeColor(colors.blue)} />
    </Pressable>
  );

  if (!selectedUser) {
    return (
      <SafeAreaView style={themeStyle(styles.safeArea)} edges={["top", "bottom", "left", "right"]}>
        <StatusBar style={dark ? "light" : "dark"} />
        <View style={themeStyle(styles.screen)}>
          <View style={themeStyle(styles.identityHeader)}>
            <Image
              source={require("../../assets/images/logo.png")}
              style={themeStyle(styles.logo)}
              resizeMode="contain"
            />
            <View style={themeStyle(styles.identityCopy)}>
              <Text style={themeStyle(styles.brand)}>INNOVA MONITORING</Text>
              <Text style={themeStyle(styles.title)}>¿Quién inicia turno?</Text>
              <Text style={themeStyle(styles.subtitle)}>
                Busca tu nombre para registrar correctamente cada acción.
              </Text>
            </View>
            <Pressable
              onPress={toggleTheme}
              accessibilityRole="button"
              accessibilityLabel={dark ? "Activar modo claro" : "Activar modo oscuro"}
              style={{ width: 48, height: 48, alignItems: "center", justifyContent: "center" }}
            >
              <Ionicons name={dark ? "moon" : "sunny"} size={24} color={themeColor(colors.ink)} />
            </Pressable>
          </View>

          <View style={themeStyle(styles.searchBox)}>
            <Ionicons name="search" size={21} color={themeColor("#006BB3")} />
            <TextInput
              value={search}
              onChangeText={setSearch}
              placeholder="Buscar por nombre o rol"
              placeholderTextColor={themeColor("#746F64")}
              autoCapitalize="words"
              autoCorrect={false}
              returnKeyType="search"
              style={themeStyle(styles.searchInput)}
              accessibilityLabel="Buscar usuario"
            />
            {search ? (
              <Pressable
                onPress={() => setSearch("")}
                accessibilityRole="button"
                accessibilityLabel="Limpiar búsqueda"
                hitSlop={12}
              >
                <Ionicons name="close-circle" size={22} color={themeColor("#8A8271")} />
              </Pressable>
            ) : null}
          </View>

          {errorMessage ? (
            <View style={themeStyle(styles.errorBox)}>
              <Ionicons name="cloud-offline-outline" size={20} color={themeColor("#B42318")} />
              <View style={themeStyle(styles.errorCopy)}>
                <Text style={themeStyle(styles.errorTitle)}>No pudimos cargar el personal</Text>
                <Text style={themeStyle(styles.errorText)}>{errorMessage}</Text>
              </View>
              <Pressable
                onPress={() => void loadUsers()}
                accessibilityRole="button"
                accessibilityLabel="Reintentar carga de usuarios"
                style={themeStyle(styles.retryButton)}
              >
                <Ionicons name="refresh" size={20} color={themeColor("#7A5600")} />
              </Pressable>
            </View>
          ) : null}

          {loadingUsers ? (
            <View style={themeStyle(styles.centerState)}>
              <ActivityIndicator size="large" color={themeColor("#006BB3")} />
              <Text style={themeStyle(styles.stateText)}>Cargando personal…</Text>
            </View>
          ) : (
            <FlatList
              style={{ flex: 1 }}
              data={visibleUsers}
              renderItem={renderUser}
              keyExtractor={(item) => String(item.id)}
              keyboardShouldPersistTaps="handled"
              contentContainerStyle={themeStyle(styles.listContent)}
              showsVerticalScrollIndicator={false}
              ListHeaderComponent={
                <Text style={themeStyle(styles.listLabel)}>
                  {visibleUsers.length}{" "}
                  {visibleUsers.length === 1 ? "persona" : "personas"}
                </Text>
              }
              ListEmptyComponent={
                <View style={themeStyle(styles.centerState)}>
                  <Ionicons name="person-outline" size={36} color={themeColor("#A48B52")} />
                  <Text style={themeStyle(styles.emptyTitle)}>No encontramos ese nombre</Text>
                  <Text style={themeStyle(styles.stateText)}>
                    Revisa la búsqueda o pide que verifiquen tu usuario.
                  </Text>
                </View>
              }
            />
          )}
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={themeStyle(styles.safeArea)} edges={["top", "bottom", "left", "right"]}>
        <StatusBar style={dark ? "light" : "dark"} />
      <KeyboardAvoidingView
        style={themeStyle(styles.screen)}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <View style={themeStyle(styles.accessStage)}>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            contentContainerStyle={themeStyle(styles.accessContent)}
          >
            <Pressable
              onPress={changeUser}
              accessibilityRole="button"
              accessibilityLabel="Elegir otra persona"
              style={themeStyle(styles.backButton)}
            >
              <Ionicons name="arrow-back" size={22} color={themeColor("#4B3A11")} />
              <Text style={themeStyle(styles.backText)}>Cambiar persona</Text>
            </Pressable>

            <Text style={themeStyle(styles.accessTitle)}>
              {isFirstAccess ? "Crea tu contraseña" : "Ingresa a tu turno"}
            </Text>
            <View style={themeStyle(styles.selectedIdentity)}>
              <UserAvatar name={selectedUser.name} image={selectedUser.image} size={64} />
              <View style={themeStyle(styles.selectedCopy)}>
                <Text style={themeStyle(styles.selectedName)}>{selectedUser.name}</Text>
                <Text style={themeStyle(styles.selectedRole)}>{roleLabel(selectedUser)}</Text>
              </View>
            </View>

            {isFirstAccess ? (
              <View style={themeStyle(styles.infoBox)}>
                <Ionicons name="shield-checkmark-outline" size={21} color={themeColor("#1D5D43")} />
                <Text style={themeStyle(styles.infoText)}>
                  Es tu primer acceso. Crea una contraseña que solo tú conozcas.
                </Text>
              </View>
            ) : null}

            <View style={themeStyle(styles.formArea)}>
              <PasswordField
                label={isFirstAccess ? "Nueva contraseña" : "Contraseña"}
                value={password}
                onChangeText={(value) => {
                  setPassword(value);
                  setErrorMessage(null);
                }}
                visible={passwordVisible}
                onToggleVisibility={() => setPasswordVisible((current) => !current)}
                returnKeyType={isFirstAccess ? "next" : "done"}
                onSubmitEditing={!isFirstAccess ? () => void submit() : undefined}
              />

              {isFirstAccess ? (
                <>
                  <View style={themeStyle(styles.requirementsBox)}>
                    <Requirement met={hasMinimumLength} label="8 caracteres o más" />
                    <Requirement met={hasLetter} label="Al menos una letra" />
                    <Requirement met={hasNumber} label="Al menos un número" />
                    <Requirement
                      met={fitsBackendLimit}
                      label="Dentro del límite seguro"
                    />
                  </View>

                  <PasswordField
                    label="Repite la contraseña"
                    value={confirmation}
                    onChangeText={(value) => {
                      setConfirmation(value);
                      setErrorMessage(null);
                    }}
                    visible={confirmationVisible}
                    onToggleVisibility={() =>
                      setConfirmationVisible((current) => !current)
                    }
                    returnKeyType="done"
                    onSubmitEditing={() => void submit()}
                  />

                  {confirmation.length > 0 ? (
                    <View style={themeStyle(styles.matchRow)}>
                      <Ionicons
                        name={passwordsMatch ? "checkmark-circle" : "alert-circle"}
                        size={18}
                        color={themeColor(passwordsMatch ? "#18794E" : "#B42318")}
                      />
                      <Text
                        style={themeStyle([
                          styles.matchText,
                          !passwordsMatch && styles.mismatchText,
                        ])}
                      >
                        {passwordsMatch
                          ? "Las contraseñas coinciden"
                          : "Las contraseñas no coinciden"}
                      </Text>
                    </View>
                  ) : null}
                </>
              ) : (
                <Text style={themeStyle(styles.passwordHelp)}>
                  Usa la contraseña que creaste en tu primer acceso.
                </Text>
              )}

              {errorMessage ? (
                <View style={themeStyle(styles.formError)}>
                  <Ionicons name="alert-circle-outline" size={20} color={themeColor("#B42318")} />
                  <Text style={themeStyle(styles.formErrorText)}>
                    {isLocked
                      ? `Espera ${lockSeconds} segundos para volver a intentar.`
                      : errorMessage}
                  </Text>
                </View>
              ) : null}

              <TouchableOpacity
                cssInterop={false}
                activeOpacity={0.85}
                onPress={() => void submit()}
                disabled={!canSubmit || submitting || isLocked}
                accessibilityRole="button"
                accessibilityLabel={
                  isFirstAccess ? "Crear contraseña e iniciar turno" : "Iniciar turno"
                }
                accessibilityState={{ disabled: !canSubmit || submitting || isLocked, busy: submitting }}
                style={themeStyle({
                  ...styles.submitButton,
                  backgroundColor: !canSubmit || submitting || isLocked ? colors.disabled : colors.blue,
                })}
              >
                {submitting ? (
                  <ActivityIndicator color={themeColor("#FFFFFF")} />
                ) : (
                  <>
                    <Text style={themeStyle({ ...styles.submitText, color: !canSubmit || isLocked ? colors.disabledInk : "#FFFFFF" })}>
                      {isFirstAccess ? "Crear e iniciar turno" : "Iniciar turno"}
                    </Text>
                    <Ionicons name="arrow-forward" size={21} color={themeColor(!canSubmit || isLocked ? colors.disabledInk : "#FFFFFF")} />
                  </>
                )}
              </TouchableOpacity>

              <View style={themeStyle(styles.privacyRow)}>
                <Ionicons name="lock-closed" size={15} color={themeColor("#536476")} />
                <Text style={themeStyle(styles.privacyText)}>
                  La contraseña se protege en el servidor y no se guarda en este celular.
                </Text>
              </View>
            </View>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: "#FFFFFF" },
  screen: {
    flex: 1,
    backgroundColor: "#FFFFFF",
    alignSelf: "center",
    width: "100%",
    maxWidth: 620,
  },
  identityHeader: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 22,
    paddingTop: 14,
    paddingBottom: 18,
  },
  logo: { width: 52, height: 52, marginRight: 14 },
  identityCopy: { flex: 1, minWidth: 0 },
  brand: {
    color: "#805900",
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  title: {
    color: "#152238",
    fontSize: 26,
    lineHeight: 32,
    fontWeight: "800",
    marginTop: 3,
  },
  subtitle: { color: "#536476", fontSize: 14, lineHeight: 20, marginTop: 5 },
  searchBox: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    paddingHorizontal: 15,
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE3EB",
  },
  searchInput: {
    flex: 1,
    minHeight: 52,
    marginLeft: 10,
    color: "#152238",
    fontSize: 16,
  },
  listContent: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32 },
  listLabel: { color: "#756B55", fontSize: 12, fontWeight: "700", marginBottom: 8 },
  userRow: {
    minHeight: 84,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#FFFFFF",
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "#E5EAF0",
    paddingHorizontal: 6,
    paddingVertical: 14,
  },
  userText: { flex: 1, minWidth: 0, marginRight: 8 },
  userName: { color: "#152238", fontWeight: "700", fontSize: 16, lineHeight: 22 },
  userMetaRow: { flexDirection: "row", flexWrap: "wrap", alignItems: "center", marginTop: 5, gap: 8 },
  userRole: { color: "#536476", fontSize: 13 },
  firstAccessLabel: {
    color: "#302400",
    backgroundColor: "#E0B035",
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
    overflow: "hidden",
    fontSize: 11,
    fontWeight: "700",

  },
  centerState: {
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 30,
    paddingVertical: 44,
  },
  stateText: {
    color: "#6E6758",
    textAlign: "center",
    fontSize: 14,
    lineHeight: 20,
    marginTop: 10,
  },
  emptyTitle: { color: "#2B2519", fontSize: 17, fontWeight: "700", marginTop: 12 },
  errorBox: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 20,
    marginTop: 12,
    borderRadius: 14,
    backgroundColor: "#FFF1F0",
    padding: 13,
  },
  errorCopy: { flex: 1, marginLeft: 10 },
  errorTitle: { color: "#8A1C13", fontWeight: "700", fontSize: 14 },
  errorText: { color: "#8A1C13", fontSize: 12, lineHeight: 17, marginTop: 2 },
  retryButton: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
  accessStage: { flex: 1 },
  accessContent: {
    flexGrow: 1,
    paddingHorizontal: 22,
    paddingTop: 10,
    paddingBottom: 30,
  },
  backButton: {
    minHeight: 48,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    paddingRight: 14,
  },
  backText: { color: "#4B3A11", fontSize: 14, fontWeight: "700", marginLeft: 8 },
  selectedIdentity: { flexDirection: "row", alignItems: "center", marginTop: 20, paddingBottom: 20, borderBottomWidth: 1, borderBottomColor: "#E5EAF0" },
  selectedCopy: { flex: 1, minWidth: 0, marginLeft: 15 },
  accessTitle: { color: "#152238", fontSize: 28, lineHeight: 35, fontWeight: "800", marginTop: 16 },
  selectedName: { color: "#152238", fontSize: 19, lineHeight: 25, fontWeight: "700" },
  selectedRole: { color: "#006BB3", fontSize: 14, fontWeight: "600", marginTop: 4 },
  infoBox: {
    flexDirection: "row",
    alignItems: "flex-start",
    borderRadius: 14,
    backgroundColor: "#F2F6FA",
    padding: 14,
    marginTop: 20,
  },
  infoText: { flex: 1, color: "#152238", fontSize: 13, lineHeight: 19, marginLeft: 10 },
  formArea: { marginTop: 22 },
  fieldGroup: { marginBottom: 16 },
  fieldLabel: { color: "#152238", fontSize: 13, fontWeight: "700", marginBottom: 7 },
  inputShell: {
    minHeight: 54,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 14,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#DCE3EB",
    paddingLeft: 15,
  },
  credentialInput: {
    flex: 1,
    minHeight: 52,
    color: "#152238",
    fontSize: 16,
    marginLeft: 10,
    paddingRight: 8,
  },
  visibilityButton: {
    width: 50,
    minHeight: 52,
    alignItems: "center",
    justifyContent: "center",
  },
  requirementsBox: { marginTop: -3, marginBottom: 17, paddingHorizontal: 3 },
  requirementRow: { flexDirection: "row", alignItems: "center", marginBottom: 7 },
  requirementText: { color: "#6C6556", fontSize: 12, marginLeft: 8 },
  requirementMet: { color: "#176B49", fontWeight: "600" },
  matchRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: -7,
    marginBottom: 15,
  },
  matchText: { color: "#176B49", fontSize: 12, fontWeight: "600", marginLeft: 7 },
  mismatchText: { color: "#9B251C" },
  passwordHelp: {
    color: "#536476",
    fontSize: 12,
    lineHeight: 17,
    marginTop: -7,
    marginBottom: 16,
  },
  formError: {
    flexDirection: "row",
    alignItems: "flex-start",
    backgroundColor: "#FFF1F0",
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 11,
    marginBottom: 15,
  },
  formErrorText: {
    flex: 1,
    color: "#8A1C13",
    fontSize: 13,
    lineHeight: 18,
    marginLeft: 8,
  },
  submitButton: {
    width: "100%",
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
    backgroundColor: "#006BB3",
    gap: 9,
  },
  submitText: { color: "#FFFFFF", fontWeight: "800", fontSize: 16 },
  privacyRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "flex-start",
    paddingHorizontal: 15,
    marginTop: 14,
  },
  privacyText: {
    flexShrink: 1,
    color: "#536476",
    textAlign: "center",
    fontSize: 11,
    lineHeight: 16,
    marginLeft: 6,
  },
});
