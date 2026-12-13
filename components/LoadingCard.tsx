import React, { useEffect, useRef } from 'react';
import { View, StyleSheet, Animated, Dimensions } from 'react-native';
import { Colors } from '../constants/colors';

const { width: W, height: H } = Dimensions.get('window');

export default function LoadingCard() {
  const anim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    Animated.loop(
      Animated.sequence([
        Animated.timing(anim, { toValue: 1, duration: 900, useNativeDriver: true }),
        Animated.timing(anim, { toValue: 0, duration: 900, useNativeDriver: true }),
      ])
    ).start();
  }, []);

  const opacity = anim.interpolate({ inputRange: [0, 1], outputRange: [0.45, 1] });

  return (
    <View style={styles.card}>
      {/* Image skeleton */}
      <Animated.View style={[styles.imageSkeleton, { opacity }]} />

      {/* Content skeleton */}
      <View style={styles.content}>
        <Animated.View style={[styles.categoryPill, { opacity }]} />
        <Animated.View style={[styles.titleLine, { width: '90%', opacity }]} />
        <Animated.View style={[styles.titleLine, { width: '70%', opacity }]} />
        <View style={{ height: 16 }} />
        <Animated.View style={[styles.bodyLine, { width: '100%', opacity }]} />
        <Animated.View style={[styles.bodyLine, { width: '100%', opacity }]} />
        <Animated.View style={[styles.bodyLine, { width: '100%', opacity }]} />
        <Animated.View style={[styles.bodyLine, { width: '80%', opacity }]} />
        <Animated.View style={[styles.bodyLine, { width: '100%', opacity }]} />
        <Animated.View style={[styles.bodyLine, { width: '65%', opacity }]} />
      </View>

      <View style={styles.actionBar}>
        <Animated.View style={[styles.actionItem, { opacity }]} />
        <Animated.View style={[styles.actionItem, { opacity }]} />
        <Animated.View style={[styles.actionItem, { opacity }]} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: W,
    height: H,
    backgroundColor: Colors.card,
  },
  imageSkeleton: {
    width: W,
    height: H * 0.22,
    backgroundColor: Colors.pressed,
  },
  content: {
    flex: 1,
    paddingHorizontal: 18,
    paddingTop: 16,
  },
  categoryPill: {
    width: 70,
    height: 22,
    borderRadius: 11,
    backgroundColor: Colors.pressed,
    marginBottom: 14,
  },
  titleLine: {
    height: 22,
    borderRadius: 4,
    backgroundColor: Colors.pressed,
    marginBottom: 8,
  },
  bodyLine: {
    height: 14,
    borderRadius: 3,
    backgroundColor: Colors.pressed,
    marginBottom: 7,
  },
  actionBar: {
    height: 60,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    paddingHorizontal: 24,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    backgroundColor: Colors.surface,
  },
  actionItem: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: Colors.pressed,
  },
});
