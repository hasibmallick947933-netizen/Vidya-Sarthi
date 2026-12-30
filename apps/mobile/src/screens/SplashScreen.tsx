import React, { useEffect, useRef } from "react";
import { Animated, Image, StyleSheet, View } from "react-native";
import { BRAND_PALETTE, SPACING_TOKENS } from "@vidya-sarthi/config";

export function SplashScreen() {
  const opacity = useRef(new Animated.Value(0.2)).current;
  const scale = useRef(new Animated.Value(0.92)).current;

  useEffect(() => {
    Animated.parallel([
      Animated.timing(opacity, {
        toValue: 1,
        duration: 500,
        useNativeDriver: true,
      }),
      Animated.spring(scale, {
        toValue: 1,
        friction: 7,
        useNativeDriver: true,
      }),
    ]).start();
  }, [opacity, scale]);

  return (
    <View style={styles.container}>
      <Animated.View style={[styles.logoWrap, { opacity, transform: [{ scale }] }]}>
        <Image
          source={require("../../assets/vidya-sarthi-splash.png")}
          accessibilityLabel="Vidya Sarthi — Home Tuition Platform"
          style={styles.logo}
          resizeMode="contain"
        />
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: BRAND_PALETTE.surface.lowest,
    justifyContent: "center",
    alignItems: "center",
    padding: SPACING_TOKENS[6],
  },
  logoWrap: {
    width: "90%",
    maxWidth: 360,
    aspectRatio: 16 / 9,
    alignItems: "center",
    justifyContent: "center",
  },
  logo: {
    width: "100%",
    height: "100%",
  },
});
