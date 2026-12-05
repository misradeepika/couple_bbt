import { Link, useFocusEffect, useLocalSearchParams } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Alert,
  Keyboard,
  Pressable,
  SafeAreaView,
  TouchableWithoutFeedback,
  Text,
  TextInput,
  View
} from "react-native";

import { upsertDailyEntry, getDailyEntry } from "@src/db/dailyEntries";
import { computeLikelihoodForDate } from "@src/algorithm/likelihood";
import { getSettings } from "@src/state/settings";
import { addDaysISODate, formatISODate, todayISODate } from "@src/utils/date";
import { PrimaryButton } from "@src/ui/PrimaryButton";
import { Segmented } from "@src/ui/Segmented";
import { DailyEntry, CyclingPartner, PartnerProfile } from "@src/types";
import { markPeriodStart } from "@src/db/dailyEntries";

export default function TodayScreen() {
  const params = useLocalSearchParams<{ date?: string }>();
  const [date, setDate] = useState<string>(todayISODate());
  const [dateDraft, setDateDraft] = useState<string>(todayISODate());
  const [tempA, setTempA] = useState<string>("");
  const [tempB, setTempB] = useState<string>("");
  const [periodStarted, setPeriodStarted] = useState<boolean>(false);
  const [periodStartDateDraft, setPeriodStartDateDraft] =
    useState<string>(todayISODate());
  const [notes, setNotes] = useState<string>("");
  const [units, setUnits] = useState<"F" | "C">("F");
  const [cyclingPartner, setCyclingPartner] =
    useState<CyclingPartner>("A");
  const [baselineWindowDays, setBaselineWindowDays] = useState(12);
  const [partnerA, setPartnerA] = useState<PartnerProfile | null>(null);
  const [partnerB, setPartnerB] = useState<PartnerProfile | null>(null);

  const refreshSettings = async () => {
    const s = await getSettings();
    setUnits(s.units);
    setCyclingPartner(s.cyclingPartner);
    setBaselineWindowDays(s.baselineWindowDays);
    setPartnerA(s.partnerA);
    setPartnerB(s.partnerB);
  };

  useEffect(() => {
    if (params?.date && typeof params.date === "string") {
      const canon = formatISODate(params.date);
      setDate(canon);
      setDateDraft(canon);
    }
  }, [params?.date]);

  useEffect(() => {
    let mounted = true;
    (async () => {
      await refreshSettings();
    })();
    return () => {
      mounted = false;
    };
  }, []);

  useFocusEffect(() => {
    refreshSettings();
  });

  useEffect(() => {
    let mounted = true;
    (async () => {
      const existing = await getDailyEntry(date);
      if (!mounted) return;
      setTempA(existing?.tempA?.toString() ?? "");
      setTempB(existing?.tempB?.toString() ?? "");
      const isPeriodStartThisDay = Boolean(existing?.bleeding ?? 0);
      setPeriodStarted(isPeriodStartThisDay);
      setPeriodStartDateDraft(date);
      setNotes(existing?.notes ?? "");
    })();
    return () => {
      mounted = false;
    };
  }, [date]);

  const entry: DailyEntry = useMemo(
    () => ({
      date,
      tempA: tempA.trim() === "" ? null : Number(tempA),
      tempB: tempB.trim() === "" ? null : Number(tempB),
      // Keep the per-day flag for backward compatibility with the algorithm.
      // If the user selects a different period start date, we'll persist that date separately.
      bleeding:
        periodStarted && formatISODate(periodStartDateDraft) === date ? 1 : 0,
      notes: notes.trim() === "" ? null : notes.trim()
    }),
    [date, tempA, tempB, periodStarted, periodStartDateDraft, notes]
  );

  const [result, setResult] = useState<{
    label: string;
    likelihoodPct: number | null;
    explanation: string;
  } | null>(null);

  useEffect(() => {
    let mounted = true;
    (async () => {
      const r = await computeLikelihoodForDate(date, {
        units,
        cyclingPartner,
        baselineWindowDays
      });
      if (!mounted) return;
      setResult(r);
    })();
    return () => {
      mounted = false;
    };
  }, [date, units, cyclingPartner, baselineWindowDays]);

  const onSave = async () => {
    // Validation: require both temps
    if (entry.tempA == null || entry.tempB == null) {
      Alert.alert(
        "Missing temperatures",
        `Please enter both ${(partnerA?.name ?? "Partner A")} and ${(partnerB?.name ?? "Partner B")} temperatures before saving.`
      );
      return;
    }

    // Validation: numeric + plausible human range (unit-aware)
    const range =
      units === "F"
        ? { min: 95.0, max: 102.5, unitLabel: "°F" }
        : { min: 35.0, max: 39.5, unitLabel: "°C" };

    if (
      Number.isFinite(entry.tempA) === false ||
      entry.tempA < range.min ||
      entry.tempA > range.max
    ) {
      Alert.alert(
        "Invalid temperature",
        `${partnerA?.name ?? "Partner A"} temperature must be between ${range.min} and ${range.max} ${range.unitLabel}.`
      );
      return;
    }
    if (
      Number.isFinite(entry.tempB) === false ||
      entry.tempB < range.min ||
      entry.tempB > range.max
    ) {
      Alert.alert(
        "Invalid temperature",
        `${partnerB?.name ?? "Partner B"} temperature must be between ${range.min} and ${range.max} ${range.unitLabel}.`
      );
      return;
    }

    await upsertDailyEntry(entry);

    // If the user marked a period start date (possibly different from the temp entry date),
    // ensure that date is recorded as a period start day in the DB.
    if (periodStarted) {
      const canon = formatISODate(periodStartDateDraft);
      if (canon.length === 10) {
        await markPeriodStart(canon);
      }
    }

    const r = await computeLikelihoodForDate(date, {
      units,
      cyclingPartner,
      baselineWindowDays
    });
    setResult(r);
    Alert.alert("Saved", "Entry saved.");
  };

  const commitDateDraft = () => {
    const canon = formatISODate(dateDraft);
    setDateDraft(canon);
    if (canon.length === 10) {
      setDate(canon);
    }
  };

  const commitPeriodStartDraft = () => {
    const canon = formatISODate(periodStartDateDraft);
    setPeriodStartDateDraft(canon);
  };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <TouchableWithoutFeedback onPress={Keyboard.dismiss} accessible={false}>
        <View style={{ padding: 16, gap: 12 }}>
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center"
            }}
          >
            <Text style={{ fontSize: 22, fontWeight: "700" }}>Today</Text>
            <View style={{ flexDirection: "row", gap: 12 }}>
              <Link href="/history" asChild>
                <Pressable>
                  <Text style={{ color: "#2b6cb0" }}>History</Text>
                </Pressable>
              </Link>
              <Link href="/settings" asChild>
                <Pressable>
                  <Text style={{ color: "#2b6cb0" }}>Settings</Text>
                </Pressable>
              </Link>
            </View>
          </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontWeight: "600" }}>Date (YYYY-MM-DD)</Text>
          <TextInput
            value={dateDraft}
            onChangeText={setDateDraft}
            autoCapitalize="none"
            autoCorrect={false}
            placeholder="2026-01-19"
            keyboardType="number-pad"
            returnKeyType="done"
            onSubmitEditing={() => {
              commitDateDraft();
              Keyboard.dismiss();
            }}
            onBlur={commitDateDraft}
            style={{
              borderWidth: 1,
              borderColor: "#ddd",
              padding: 10,
              borderRadius: 8
            }}
          />
          <Text style={{ color: "#666", fontSize: 12 }}>
            Tip: type 8 digits (YYYYMMDD) — we’ll format it, then load the day.
          </Text>
        </View>

        <View style={{ gap: 8 }}>
          <Text style={{ fontWeight: "600" }}>
            {(partnerA?.name ?? "Partner A")} temperature (°{units})
          </Text>
          <TextInput
            value={tempA}
            onChangeText={setTempA}
            keyboardType="decimal-pad"
            placeholder={units === "F" ? "97.6" : "36.5"}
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

        <View style={{ gap: 8 }}>
          <Text style={{ fontWeight: "600" }}>
            {(partnerB?.name ?? "Partner B")} temperature (°{units})
          </Text>
          <TextInput
            value={tempB}
            onChangeText={setTempB}
            keyboardType="decimal-pad"
            placeholder={units === "F" ? "97.4" : "36.3"}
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
          <Text style={{ fontWeight: "600" }}>Period started?</Text>
          <Segmented
            options={[
              { label: "No", value: "no" },
              { label: "Yes", value: "yes" }
            ]}
            value={periodStarted ? "yes" : "no"}
            onChange={(v) => {
              const yes = v === "yes";
              setPeriodStarted(yes);
              if (yes) setPeriodStartDateDraft(date);
            }}
          />

          {periodStarted ? (
            <View style={{ gap: 6 }}>
              <Text style={{ color: "#555" }}>Period start date (YYYY-MM-DD)</Text>
              <View style={{ flexDirection: "row", gap: 8 }}>
                <Pressable
                  onPress={() => setPeriodStartDateDraft(date)}
                  style={{
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    borderWidth: 1,
                    borderColor: "#ddd",
                    borderRadius: 8,
                    backgroundColor: "white"
                  }}
                >
                  <Text style={{ fontWeight: "700" }}>Today</Text>
                </Pressable>
                <Pressable
                  onPress={() => setPeriodStartDateDraft(addDaysISODate(date, -1))}
                  style={{
                    paddingVertical: 8,
                    paddingHorizontal: 10,
                    borderWidth: 1,
                    borderColor: "#ddd",
                    borderRadius: 8,
                    backgroundColor: "white"
                  }}
                >
                  <Text style={{ fontWeight: "700" }}>Yesterday</Text>
                </Pressable>
              </View>

              <TextInput
                value={periodStartDateDraft}
                onChangeText={setPeriodStartDateDraft}
                autoCapitalize="none"
                autoCorrect={false}
                placeholder="2026-01-17"
                keyboardType="number-pad"
                returnKeyType="done"
                onSubmitEditing={() => {
                  commitPeriodStartDraft();
                  Keyboard.dismiss();
                }}
                onBlur={commitPeriodStartDraft}
                style={{
                  borderWidth: 1,
                  borderColor: "#ddd",
                  padding: 10,
                  borderRadius: 8
                }}
              />
              <Text style={{ color: "#666", fontSize: 12 }}>
                You can enter a different date than today (e.g., last night).
              </Text>
            </View>
          ) : null}
        </View>

        <View style={{ gap: 6 }}>
          <Text style={{ fontWeight: "600" }}>Notes (optional)</Text>
          <TextInput
            value={notes}
            onChangeText={setNotes}
            placeholder="Sleep, illness, travel…"
            multiline
            style={{
              borderWidth: 1,
              borderColor: "#ddd",
              padding: 10,
              borderRadius: 8,
              minHeight: 72
            }}
          />
        </View>

        <PrimaryButton title="Save" onPress={onSave} />

        <View
          style={{
            marginTop: 8,
            padding: 12,
            borderWidth: 1,
            borderColor: "#eee",
            borderRadius: 10,
            backgroundColor: "#fafafa",
            gap: 4
          }}
        >
          <Text style={{ fontWeight: "700" }}>Today’s estimate</Text>
          <Text style={{ fontSize: 18, fontWeight: "700" }}>
            {result?.label ?? "—"}
          </Text>
          <Text style={{ color: "#333" }}>
            {result?.likelihoodPct == null
              ? "Enter both temperatures to compute likelihood."
              : `${result.likelihoodPct}% likelihood`}
          </Text>
          <Text style={{ color: "#666" }}>{result?.explanation ?? ""}</Text>
        </View>
        </View>
      </TouchableWithoutFeedback>
    </SafeAreaView>
  );
}


