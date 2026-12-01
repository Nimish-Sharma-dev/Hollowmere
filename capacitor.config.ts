import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "dev.hollowmere.game",
  appName: "Hollowmere",
  webDir: "apps/game/dist",
  android: {
    backgroundColor: "#142d32",
  },
  server: {
    androidScheme: "https",
  },
};

export default config;
