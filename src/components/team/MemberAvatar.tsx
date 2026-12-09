import Ionicons from '@expo/vector-icons/Ionicons';
import { Image } from 'expo-image';
import { StyleSheet, View } from 'react-native';
import { useTheme } from '@/theme';

export function MemberAvatar({ uri, size }: { uri: string | null; size: number }) {
  const { colors } = useTheme();
  const shape = { width: size, height: size, borderRadius: size / 2, backgroundColor: colors.skeleton };
  if (uri) return <Image source={uri} style={shape} contentFit="cover" />;
  return (
    <View style={[shape, styles.center]}>
      <Ionicons name="person" size={size * 0.5} color={colors.textFaint} />
    </View>
  );
}

const styles = StyleSheet.create({
  center: { alignItems: 'center', justifyContent: 'center' },
});
