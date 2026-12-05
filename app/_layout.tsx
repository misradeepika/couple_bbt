import { Stack, router, useSegments } from "expo-router";
import { useEffect, useState } from "react";
import { ActivityIndicator, View } from "react-native";

import { getSettings, subscribeSettings } from "@src/state/settings";

export default function RootLayout() {
  const [ready, setReady] = useState(false);
  const [onboardingComplete, setOnboardingComplete] = useState<boolean>(false);
  const segments = useSegments();
  const inOnboarding = segments[0] === "onboarding";

  // Expo Router (auth/onboarding guard): do navigation in an effect (never during render).
  // NOTE: Hooks must not be called conditionally; keep this above any early returns.
  useEffect(() => {
    if (!ready) return;
    if (!onboardingComplete && !inOnboarding) {
      router.replace("/onboarding");
    } else if (onboardingComplete && inOnboarding) {
      router.replace("/");
    }
  }, [ready, onboardingComplete, inOnboarding]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      try {
        const s = await getSettings();
        if (!mounted) return;
        setOnboardingComplete(s.onboardingComplete);
      } finally {
        if (mounted) setReady(true);
      }
    })();
    const unsub = subscribeSettings((s) => {
      if (!mounted) return;
      setOnboardingComplete(s.onboardingComplete);
    });
    return () => {
      mounted = false;
      unsub();
    };
  }, []);

  if (!ready) {
    return (
      <View
        style={{
          flex: 1,
          alignItems: "center",
          justifyContent: "center"
        }}
      >
        <ActivityIndicator />
      </View>
    );
  }

  return (
    <Stack />
  );
}


