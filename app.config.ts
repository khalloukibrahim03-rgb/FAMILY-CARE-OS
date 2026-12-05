import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "FAMILY CARE OS",
  slug: "family-care-os",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  scheme: "familycareos",
  // Deep links: auth callback (email verification) + password recovery
  plugins: ["expo-router", "expo-secure-store"],
  ios: {
    bundleIdentifier: "com.familycareos.app",
    supportsTablet: true,
  },
  android: {
    package: "com.familycareos.app",
  },
  web: {
    bundler: "metro",
    // Store icons/splash assets arrive with release prep (Phase 12)
  },
};

export default config;
