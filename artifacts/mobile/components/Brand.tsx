import React from 'react';
import { Image, Text, View, type ImageStyle, type StyleProp, type ViewStyle } from 'react-native';

/** Hirely mark: a lowercase "h" on a blue tile with a green "match found" dot. */
export function HirelyMark({ size = 64, style }: { size?: number; style?: StyleProp<ImageStyle> }) {
  return (
    <Image
      source={require('@/assets/images/emblem.png')}
      resizeMode="contain"
      accessibilityLabel="Hirely"
      style={[{ width: size, height: size, borderRadius: size * 0.28, flexShrink: 0 }, style]}
    />
  );
}

/** Mark + "Hirely" lettering. `width` is the overall target width. */
export function Wordmark({ width = 200, style }: { width?: number; style?: StyleProp<ViewStyle> }) {
  const mark = Math.round(width * 0.24);
  return (
    <View
      accessibilityLabel="Hirely"
      style={[{ flexDirection: 'row', alignItems: 'center', alignSelf: 'center', gap: Math.round(mark * 0.3) }, style]}
    >
      <HirelyMark size={mark} />
      <Text style={{ fontSize: Math.round(mark * 0.82), fontWeight: '700', letterSpacing: -1, color: '#0F172A' }}>Hirely</Text>
    </View>
  );
}
