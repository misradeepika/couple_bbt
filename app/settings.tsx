import { Link } from "expo-router";
import { useEffect, useState } from "react";
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  TextInput,
  TouchableWithoutFeedback,
  View
} from "react-native";
import { File, Paths } from "expo-file-system";
import * as Sharing from "expo-sharing";

import { getSettings, saveSettings } from "@src/state/settings";
import { PrimaryButton } from "@src/ui/PrimaryButton";
import { Segmented } from "@src/ui/Segmented";
import { CyclingPartner, PartnerGender, PartnerProfile } from "@src/types";
import { listDailyEntries, deleteAllDailyEntries } from "@src/db/dailyEntries";
import { dailyEntriesToCsv } from "@src/utils/csv";

export default function SettingsScreen() {
  const [units, setUnits] = useState<"F" | "C">("F");
  const [cyclingPartner, setCyclingPartner] =
    useState<CyclingPartner>("A");
  const [baselineWindowDays, setBaselineWindowDays] = useState<number>(12);
  const [partnerA, setPartnerA] = useState<PartnerProfile | null>(null);
  const [partnerB, setPartnerB] = useState<PartnerProfile | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const s = await getSettings();
      if (!mounted) return;
      setUnits(s.units);
      setCyclingPartner(s.cyclingPartner);
      setBaselineWindowDays(s.baselineWindowDays);
      setPartnerA(s.partnerA);
      setPartnerB(s.partnerB);
    })();
    return () => {
      mounted = false;
    };
  }, []);

  const persist = async (next: Partial<{
    units: "F" | "C";
    cyclingPartner: CyclingPartner;
    baselineWindowDays: number;
    partnerA: PartnerProfile;
    partnerB: PartnerProfile;
  }>) => {
    await saveSettings(next);
    const s = await getSettings();
    setUnits(s.units);
    setCyclingPartner(s.cyclingPartner);
    setBaselineWindowDays(s.baselineWindowDays);
    setPartnerA(s.partnerA);
    setPartnerB(s.partnerB);
  };

  const onSave = async () => {
    const defaults = await getSettings();
    await saveSettings({
      units,
      cyclingPartner,
      baselineWindowDays,
      partnerA: partnerA ?? defaults.partnerA,
      partnerB: partnerB ?? defaults.partnerB
    });
    Keyboard.dismiss();
    Alert.alert("Saved", "Settings updated.");
  };

  const onExportCsv = async () => {
    const entries = await listDailyEntries();
    const csv = dailyEntriesToCsv(entries);
    const filename = `couple-bbt-${new Date().toISOString().slice(0, 10)}.csv`;
    const file = new File(Paths.cache, filename);
    // New expo-file-system API (SDK 54): write is synchronous.
    file.write(csv, { encoding: "utf8" });
    const uri = file.uri;

    if (await Sharing.isAvailableAsync()) {
      await Sharing.shareAsync(uri, {
        mimeType: "text/csv",
        dialogTitle: "Export Couple BBT CSV"
      });
    } else {
      Alert.alert("Export created", `Saved to: ${uri}`);
    }
  };

  const onDeleteAllData = async () => {
    Alert.alert(
      "Delete all data?",
      "This removes all entries from this device. This cannot be undone.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            await deleteAllDailyEntries();
            Alert.alert("Deleted", "All entries have been removed.");
          }
        }
      ]
    );
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        keyboardVerticalOffset={Platform.OS === "ios" ? 64 : 0}
      >
        <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
          <ScrollView
            style={{ flex: 1 }}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ flexGrow: 1 }}
          >
            <View style={{ padding: 16, gap: 12 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <Text style={{ fontSize: 22, fontWeight: "700" }}>Settings</Text>
          <Link href="/" asChild>
            <Pressable>
              <Text style={{ color: "#2b6cb0" }}>Today</Text>
            </Pressable>
          </Link>
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontWeight: "600" }}>Units</Text>
          <Segmented
            options={[
              { label: "°F", value: "F" },
              { label: "°C", value: "C" }
            ]}
            value={units}
            onChange={(v) => persist({ units: v as "F" | "C" })}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontWeight: "600" }}>Cycling partner</Text>
          <Segmented
            options={[
              { label: partnerA?.name ?? "Partner A", value: "A" },
              { label: partnerB?.name ?? "Partner B", value: "B" }
            ]}
            value={cyclingPartner}
            onChange={(v) => persist({ cyclingPartner: v as CyclingPartner })}
          />
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontWeight: "600" }}>Baseline window</Text>
          <Segmented
            options={[
              { label: "10 days", value: "10" },
              { label: "12 days", value: "12" },
              { label: "14 days", value: "14" }
            ]}
            value={String(baselineWindowDays)}
            onChange={(v) => persist({ baselineWindowDays: Number(v) })}
          />
          <Text style={{ color: "#666", fontSize: 12 }}>
            Controls how many prior days define your “recent baseline gap”.
          </Text>
        </View>

        <Pressable
          onPress={() =>
            Alert.alert(
              "Data",
              "Data is stored only on this device for the MVP."
            )
          }
          style={{
            padding: 12,
            borderWidth: 1,
            borderColor: "#eee",
            borderRadius: 10
          }}
        >
          <Text style={{ fontWeight: "600" }}>Data storage</Text>
          <Text style={{ color: "#666" }}>Local-only (no accounts)</Text>
        </Pressable>

        <View
          style={{
            padding: 12,
            borderWidth: 1,
            borderColor: "#eee",
            borderRadius: 10,
            backgroundColor: "#fff",
            gap: 10
          }}
        >
          <Text style={{ fontWeight: "700" }}>Partner profiles</Text>

          <PartnerEditor
            title="Partner A"
            partner={partnerA}
            onChange={(p) => persist({ partnerA: p })}
          />
          <PartnerEditor
            title="Partner B"
            partner={partnerB}
            onChange={(p) => persist({ partnerB: p })}
          />
        </View>

        <Pressable
          onPress={onExportCsv}
          style={{
            padding: 12,
            borderWidth: 1,
            borderColor: "#eee",
            borderRadius: 10
          }}
        >
          <Text style={{ fontWeight: "600" }}>Export CSV</Text>
          <Text style={{ color: "#666" }}>
            Share a CSV of all entries (for debugging/backups).
          </Text>
        </Pressable>

        <PrimaryButton title="Save settings" onPress={onSave} />

        <Pressable
          onPress={onDeleteAllData}
          style={{
            padding: 12,
            borderWidth: 1,
            borderColor: "#f3c5c5",
            borderRadius: 10,
            backgroundColor: "#fff7f7"
          }}
        >
          <Text style={{ fontWeight: "700", color: "#9b2c2c" }}>
            Delete all data
          </Text>
          <Text style={{ color: "#9b2c2c" }}>
            Clears all entries from this device.
          </Text>
        </Pressable>
            </View>
          </ScrollView>
        </TouchableWithoutFeedback>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function PartnerEditor(props: {
  title: string;
  partner: PartnerProfile | null;
  onChange: (next: PartnerProfile) => void;
}) {
  const p =
    props.partner ??
    ({
      name: props.title,
      gender: "prefer_not_to_say",
      age: null
    } as PartnerProfile);

  const setName = (name: string) => props.onChange({ ...p, name });
  const setAge = (ageText: string) => {
    const digits = ageText.replace(/[^\d]/g, "").slice(0, 3);
    const age = digits === "" ? null : Number(digits);
    props.onChange({ ...p, age: age != null && Number.isFinite(age) ? age : null });
  };
  const setGender = (g: string) => props.onChange({ ...p, gender: g as PartnerGender });

  return (
    <View style={{ gap: 8 }}>
      <Text style={{ fontWeight: "700" }}>{props.title}</Text>

      <View style={{ gap: 6 }}>
        <Text style={{ color: "#555" }}>Name</Text>
        <TextInput
          value={p.name}
          onChangeText={setName}
          placeholder={props.title}
          returnKeyType="done"
          onSubmitEditing={Keyboard.dismiss}
          style={{
            borderWidth: 1,
            borderColor: "#ddd",
            padding: 10,
            borderRadius: 8
          }}
        />
      </View>

      <View style={{ gap: 6 }}>
        <Text style={{ color: "#555" }}>Gender</Text>
        <Segmented
          options={[
            { label: "Female", value: "female" },
            { label: "Male", value: "male" },
            { label: "Nonbinary", value: "nonbinary" },
            { label: "Other", value: "other" },
            { label: "N/A", value: "prefer_not_to_say" }
          ]}
          value={p.gender}
          onChange={setGender}
        />
      </View>

      <View style={{ gap: 6 }}>
        <Text style={{ color: "#555" }}>Age (optional)</Text>
        <TextInput
          value={p.age == null ? "" : String(p.age)}
          onChangeText={setAge}
          placeholder="e.g. 34"
          keyboardType="number-pad"
          returnKeyType="done"
          onSubmitEditing={Keyboard.dismiss}
          style={{
            borderWidth: 1,
            borderColor: "#ddd",
            padding: 10,
            borderRadius: 8
          }}
        />
      </View>
    </View>
  );
}


