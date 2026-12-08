import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  name: "FAMILY CARE OS",
  slug: "family-care-os",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  scheme: "familycareos",
  // Deep links: auth callback (email verification) + password recovery
  plugins: [
    "expo-router",
    "expo-secure-store",
    [
      "expo-image-picker",
      {
        photosPermission: "Allow FAMILY CARE OS to add photos to your private family memory vault.",
        cameraPermission: false,
        microphonePermission: false,
      },
    ],
    [
      "expo-audio",
      {
        microphonePermission: "Allow FAMILY CARE OS to record private family voice memories.",
        enableBackgroundRecording: false,
        enableBackgroundPlayback: false,
      },
    ],
  ],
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
