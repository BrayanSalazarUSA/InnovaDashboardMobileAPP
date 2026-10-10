import { useState } from "react";
import { Image, StyleSheet, Text, View, type StyleProp, type ViewStyle } from "react-native";
import { OPERATIONAL_COLORS as colors } from "@/constants/operationalTheme";
import { profileInitials, resolveProfileImageUrl } from "@/utils/profileImage";

type Props = {
  name?: string | null;
  image?: string | null;
  size?: number;
  style?: StyleProp<ViewStyle>;
};

export default function UserAvatar({ name, image, size = 44, style }: Props) {
  const uri = resolveProfileImageUrl(image);
  const [failedUri, setFailedUri] = useState<string | undefined>();
  return (
    <View accessible={false} style={[styles.avatar, { width: size, height: size, borderRadius: size / 2 }, style]}>
      <Text accessible={false} style={[styles.initials, { fontSize: Math.max(11, Math.round(size * 0.32)) }]} numberOfLines={1} allowFontScaling={false}>
        {profileInitials(name)}
      </Text>
      {uri && failedUri !== uri ? <Image key={uri} accessible={false} source={{ uri }} resizeMode="cover"
        onError={() => setFailedUri(uri)} style={StyleSheet.absoluteFillObject} /> : null}
    </View>
  );
}
const styles = StyleSheet.create({
  avatar: { flexShrink: 0, overflow: "hidden", alignItems: "center", justifyContent: "center", backgroundColor: colors.gold },
  initials: { color: "#302400", fontWeight: "800" },
});
