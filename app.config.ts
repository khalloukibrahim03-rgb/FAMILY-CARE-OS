import type { ExpoConfig } from "expo/config";

const config: ExpoConfig = {
  owner: "family-care-os",
  name: "FAMILY CARE OS",
  slug: "family-care-os",
  version: "0.1.0",
  orientation: "portrait",
  userInterfaceStyle: "automatic",
  scheme: "familycareos",
  icon: "./assets/icon.png",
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
    buildNumber: "1",
    supportsTablet: true,
  },
  android: {
    package: "com.familycareos.app",
    versionCode: 1,
    adaptiveIcon: {
      foregroundImage: "./assets/android-icon-foreground.png",
      backgroundImage: "./assets/android-icon-background.png",
      monochromeImage: "./assets/android-icon-monochrome.png",
      backgroundColor: "#111827",
    },
  },
  web: {
    bundler: "metro",
    favicon: "./assets/favicon.png",
  },
  extra: {
    eas: {
      projectId: "ec995f32-d244-458f-ad75-efd796c8a317",
    },
  },
};

export default config;
