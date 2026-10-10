import { useAppTheme } from "@/providers/ThemeProvider";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import { useEffect, useRef, useState } from "react";
import {
  FlatList,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import LocationSelectionModal from "@/app/components/ui/LocationSelectionModal";

type Props = {
  property: any;
  buildings?: any[];
  onLocationsChange?: (locations: any[]) => void;
};

function normalizeNumber(value: any) {
  const numeric = typeof value === "string" ? Number(value) : value;
  return Number.isFinite(numeric) ? numeric : null;
}

function getBuildingName(building: any) {
  return building?.name || building?.label || `Edificio ${building?.id ?? ""}`.trim();
}

function getBuildingLatitude(building: any) {
  return normalizeNumber(building?.lat ?? building?.latitude);
}

function getBuildingLongitude(building: any) {
  return normalizeNumber(building?.lon ?? building?.longitude);
}

export default function IncidentLocationsSelector({
  property,
  buildings = [],
  onLocationsChange,
}: Props) {
  const { themeStyle, themeColor } = useAppTheme();
  const mapRef = useRef<any>(null);

  const [incidentLocations, setIncidentLocations] = useState<any[]>([]);
  const [currentRegion, setCurrentRegion] = useState<any>(null);
  const [selectedCoords, setSelectedCoords] = useState<any>(null);
  const [modalVisible, setModalVisible] = useState(false);

  const [selectedBuilding, setSelectedBuilding] = useState<any>(null);
  const [selectedFloor, setSelectedFloor] = useState<any>(null);

  const [openBuilding, setOpenBuilding] = useState(false);
  const [openFloor, setOpenFloor] = useState(false);
  const [buildingItems, setBuildingItems] = useState<any[]>([]);
  const [searchText, setSearchText] = useState("");

  useEffect(() => {
    if (property == null) {
      setIncidentLocations([]);
    }
  }, [property]);

  useEffect(() => {
    const items = [
      { label: "Zona exterior", value: null },
      ...buildings.map((b) => ({
        label: `🏢 ${getBuildingName(b)}`,
        value: b.id,
      })),
    ];
    setBuildingItems(items);
  }, [buildings]);

  const filteredBuildings = buildingItems.filter((b) =>
    b.label.toLowerCase().includes(searchText.toLowerCase()),
  );

  useEffect(() => {
    if (!property?.latitude || !property?.longitude) {
      setCurrentRegion(null);
      return;
    }

    const region = {
      latitude: property.latitude,
      longitude: property.longitude,
      latitudeDelta: 0.003,
      longitudeDelta: 0.003,
    };

    setCurrentRegion(region);

    setTimeout(() => {
      mapRef.current?.animateToRegion(region, 400);
    }, 300);
  }, [property]);

  useEffect(() => {
    onLocationsChange?.(incidentLocations);
  }, [incidentLocations, onLocationsChange]);

  const handleMapPress = (e: any) => {
    const { latitude, longitude } = e.nativeEvent.coordinate;
    setSelectedCoords({ latitude, longitude });
    setOpenBuilding(false);
    setOpenFloor(false);

    setTimeout(() => {
      setModalVisible(true);
    }, 0);
  };

  const confirmLocation = () => {
    if (!selectedCoords) return;

    const newLoc = {
      id: Date.now(),
      latitude: selectedCoords.latitude,
      longitude: selectedCoords.longitude,
      building: selectedBuilding === null ? null : { id: selectedBuilding },
      floor: selectedFloor,
    };

    setIncidentLocations((prev) => [...prev, newLoc]);
    setModalVisible(false);
  };

  const removeLocation = (id: number) => {
    setIncidentLocations((prev) => prev.filter((l) => l.id !== id));
  };

  const handleCenterMap = () => {
    if (currentRegion) {
      mapRef.current?.animateToRegion(currentRegion, 400);
    }
  };

  const mapsModule = require("react-native-maps");
  const MapView = mapsModule.default;
  const Marker = mapsModule.Marker;
  const PROVIDER_GOOGLE = mapsModule.PROVIDER_GOOGLE;

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : undefined}
      style={{ flex: 1 }}
    >
      <View style={{ flex: 1 }}>
        <Text style={themeStyle(styles.title)}>Ubicaciones del incidente</Text>

        <View style={{ marginBottom: 20 }}>
          {currentRegion ? (
            <MapView
              ref={mapRef}
              provider={PROVIDER_GOOGLE}
              style={{ width: "100%", height: 320, flex: 1 }}
              initialRegion={currentRegion}
              onPress={handleMapPress}
              showsPointsOfInterest={false}
              toolbarEnabled={false}
              mapType="satellite"
              zoomEnabled={true}
              minZoomLevel={16}
              maxZoomLevel={20}
            >
              {incidentLocations.map((loc) => {
                const matchedBuilding = buildings.find((b) => String(b.id) === String(loc.building?.id));
                const buildingName = getBuildingName(matchedBuilding || loc.building);

                return (
                  <Marker
                    key={loc.id}
                    coordinate={{
                      latitude: loc.latitude,
                      longitude: loc.longitude,
                    }}
                    tracksViewChanges
                    title="Ubicación"
                    description={
                      loc.building
                        ? `Edificio: ${buildingName}${loc.floor ? ` — Piso ${loc.floor}` : ""}`
                        : "Zona exterior"
                    }
                  />
                );
              })}

              {buildings.map(
                (b) => {
                  const latitude = getBuildingLatitude(b);
                  const longitude = getBuildingLongitude(b);
                  const buildingName = getBuildingName(b);

                  return latitude != null && longitude != null ? (
                  <Marker
                    key={`building-${b.id}`}
                    coordinate={{ latitude, longitude }}
                    anchor={{ x: 0.5, y: 0.5 }}
                    tracksViewChanges
                  >
                    <View style={themeStyle(styles.buildingMarkerWrap)}>
                      <View style={themeStyle(styles.buildingLabel)}>
                        <Text
                          numberOfLines={1}
                          style={themeStyle(styles.buildingLabelText)}
                        >
                          {buildingName}
                        </Text>
                      </View>
                    </View>
                  </Marker>
                  ) : null;
                },
              )}
            </MapView>
          ) : (
            <View style={themeStyle(styles.noMap)}>
              <MaterialCommunityIcons
                name="map-marker-off"
                size={48}
                color={themeColor("#999")}
              />
              <Text style={themeStyle(styles.noMapTitle)}>Sin coordenadas</Text>
              <Text style={themeStyle(styles.noMapSubtitle)}>
                Esta propiedad aún no tiene ubicación configurada.
              </Text>
            </View>
          )}

          {currentRegion && (
            <TouchableOpacity
              onPress={handleCenterMap}
              style={themeStyle(styles.centerButton)}
            >
              <Ionicons name="locate" size={24} color={themeColor("#fff")} />
            </TouchableOpacity>
          )}
        </View>

        <FlatList
          scrollEnabled={false}
          style={{ maxHeight: 250, marginBottom: 20 }}
          data={incidentLocations}
          keyExtractor={(item) => item.id.toString()}
          renderItem={({ item, index }) => (
            <View style={themeStyle(styles.card)}>
              <Text style={themeStyle(styles.cardText)}>
                📍 Zona #{index + 1} —{" "}
                {item.building
                  ? `${buildings.find((b) => b.id === item.building.id)?.name}${
                      item.floor ? ` — Piso ${item.floor}` : ""
                    }`
                  : "Zona exterior"}
              </Text>

              <TouchableOpacity onPress={() => removeLocation(item.id)}>
                <MaterialCommunityIcons
                  name="trash-can-outline"
                  size={20}
                  color={themeColor("#E53E3E")}
                />
              </TouchableOpacity>
            </View>
          )}
        />

        <LocationSelectionModal
          visible={modalVisible}
          onClose={() => setModalVisible(false)}
          searchText={searchText}
          setSearchText={setSearchText}
          openBuilding={openBuilding}
          setOpenBuilding={setOpenBuilding}
          selectedBuilding={selectedBuilding}
          setSelectedBuilding={setSelectedBuilding}
          filteredBuildings={filteredBuildings}
          openFloor={openFloor}
          setOpenFloor={setOpenFloor}
          selectedFloor={selectedFloor}
          setSelectedFloor={setSelectedFloor}
          confirmLocation={confirmLocation}
        />
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  title: {
    color: "#A67C00",
    fontWeight: "bold",
    fontSize: 18,
    marginBottom: 10,
  },
  card: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    backgroundColor: "#FFF9E6",
    borderWidth: 1,
    borderColor: "#F2DEA2",
    borderRadius: 16,
    padding: 10,
    marginTop: 6,
  },
  cardText: {
    color: "#333",
    fontWeight: "500",
    flex: 1,
  },
  buildingLabel: {
    backgroundColor: "rgba(0,0,0,0.62)",
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    maxWidth: 160,
  },
  buildingMarkerWrap: {
    alignItems: "center",
    justifyContent: "center",
  },
  buildingLabelText: {
    color: "#fff",
    fontWeight: "700",
    fontSize: 12,
    textAlign: "center",
  },
  centerButton: {
    position: "absolute",
    top: 10,
    left: 10,
    backgroundColor: "#A67C00",
    padding: 10,
    borderRadius: 25,
  },
  noMap: {
    width: "100%",
    height: 160,
    backgroundColor: "#f5f5f5",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 16,
    paddingHorizontal: 20,
    borderWidth: 1,
    borderColor: "#e0e0e0",
  },
  noMapTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: "#444",
    marginBottom: 4,
  },
  noMapSubtitle: {
    fontSize: 14,
    color: "#777",
    textAlign: "center",
    lineHeight: 20,
  },
});
