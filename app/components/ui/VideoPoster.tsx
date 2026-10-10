import { useAppTheme } from "@/providers/ThemeProvider";
import { getVideoPoster } from "@/utils/videoPosters";
import { Image } from "expo-image";
import type { VideoThumbnail } from "expo-video";
import React, { useEffect, useState } from "react";
import { ActivityIndicator, Platform, Text, View } from "react-native";

export default function VideoPoster({ uri }: { uri: string }) {
  const { themeStyle, themeColor } = useAppTheme();
  const [result, setResult] = useState<{ uri: string; poster: VideoThumbnail | null } | null>(null);
  useEffect(() => {
    let active = true;
    if (Platform.OS === "web") {
      setResult({ uri, poster: null });
    } else {
      void getVideoPoster(uri).then((poster) => {
        if (active) setResult({ uri, poster });
      });
    }
    return () => { active = false; };
  }, [uri]);
  const current = result?.uri === uri ? result : null;
  return (
    <View style={themeStyle({ position: "absolute", inset: 0, backgroundColor: "#20242B", alignItems: "center", justifyContent: "flex-end", paddingBottom: 12 })}>
      {current?.poster ? (
        <Image source={current.poster} contentFit="cover" style={{ position: "absolute", inset: 0 }} />
      ) : current ? (
        <Text style={themeStyle({ color: "#fff", fontSize: 11 })}>Toca para ver el video</Text>
      ) : <ActivityIndicator color={themeColor("#fff")} size="small" />}
    </View>
  );
}
