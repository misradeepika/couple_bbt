import { router } from "expo-router";
import { useState } from "react";
import {
  Alert,
  Pressable,
  SafeAreaView,
  Text,
  View
} from "react-native";

import { PrimaryButton } from "@src/ui/PrimaryButton";
import { Segmented } from "@src/ui/Segmented";
import { saveSettings } from "@src/state/settings";
import { CyclingPartner } from "@src/types";

export default function OnboardingScreen() {
  const [units, setUnits] = useState<"F" | "C">("F");
  const [cyclingPartner, setCyclingPartner] =
    useState<CyclingPartner>("A");

  const onContinue = async () => {
    await saveSettings({
      onboardingComplete: true,
      units,
      cyclingPartner,
      baselineWindowDays: 12
    });
    router.replace("/");
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ padding: 16, gap: 12 }}>
        <Text style={{ fontSize: 22, fontWeight: "700" }}>
          Couple BBT
        </Text>
        <Text style={{ color: "#555" }}>
          Enter both temperatures daily. We compare the temperature
          gap over time to estimate when ovulation is likely. This is
          informational, not medical advice.
        </Text>

        <View style={{ gap: 6 }}>
          <Text style={{ fontWeight: "600" }}>Units</Text>
          <Segmented
            options={[
              { label: "°F", value: "F" },
              { label: "°C", value: "C" }
            ]}
            value={units}
            onChange={setUnits}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontWeight: "600" }}>
            Cycling partner (who ovulates)
          </Text>
          <Segmented
            options={[
              { label: "Partner A", value: "A" },
              { label: "Partner B", value: "B" }
            ]}
            value={cyclingPartner}
            onChange={(v) => setCyclingPartner(v as CyclingPartner)}
          />
          <Text style={{ color: "#666", fontSize: 12 }}>
            You can change this later in Settings.
          </Text>
        </View>

        <PrimaryButton title="Continue" onPress={onContinue} />

        <Pressable
          onPress={() =>
            Alert.alert(
              "How this works",
              "Based on Frank & White (1996), using a non-cycling partner’s temperature can help account for shared environmental effects. A widening temperature gap can indicate a shift consistent with ovulation/luteal phase."
            )
          }
        >
          <Text style={{ color: "#2b6cb0" }}>
            What’s the science behind this?
          </Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}


