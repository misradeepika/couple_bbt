import { Link, router, useFocusEffect } from "expo-router";
import { useEffect, useMemo, useState } from "react";
import {
  Dimensions,
  Pressable,
  SafeAreaView,
  ScrollView,
  Text,
  View
} from "react-native";

import { listDailyEntries } from "@src/db/dailyEntries";
import { computeLikelihoodSeries } from "@src/algorithm/likelihood";
import { getSettings } from "@src/state/settings";
import { DailyEntry, CyclingPartner, PartnerProfile } from "@src/types";
import { TempLineChart } from "@src/ui/TempLineChart";

export default function HistoryScreen() {
  const [entries, setEntries] = useState<DailyEntry[]>([]);
  const [units, setUnits] = useState<"F" | "C">("F");
  const [cyclingPartner, setCyclingPartner] =
    useState<CyclingPartner>("A");
  const [baselineWindowDays, setBaselineWindowDays] = useState(12);
  const [partnerA, setPartnerA] = useState<PartnerProfile | null>(null);
  const [partnerB, setPartnerB] = useState<PartnerProfile | null>(null);

  const refresh = async () => {
    const [s, e] = await Promise.all([getSettings(), listDailyEntries()]);
    setUnits(s.units);
    setCyclingPartner(s.cyclingPartner);
    setBaselineWindowDays(s.baselineWindowDays);
    setPartnerA(s.partnerA);
    setPartnerB(s.partnerB);
    setEntries(e);
  };

  useEffect(() => {
    refresh();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useFocusEffect(() => {
    refresh();
  });

  const series = useMemo(() => {
    return computeLikelihoodSeries(entries, {
      units,
      cyclingPartner,
      baselineWindowDays
    });
  }, [entries, units, cyclingPartner, baselineWindowDays]);

  const sortedEntries = useMemo(
    () => [...entries].sort((a, b) => a.date.localeCompare(b.date)),
    [entries]
  );

  const chartWidth = Dimensions.get("window").width - 32;
  const seriesA = sortedEntries.map((e) => e.tempA);
  const seriesB = sortedEntries.map((e) => e.tempB);
  const xLabels = sortedEntries.map((e) => e.date.slice(5)); // MM-DD
  const labelA = partnerA?.name ?? "Partner A";
  const labelB = partnerB?.name ?? "Partner B";
  const tempDomain = units === "F" ? { min: 95.0, max: 102.5 } : { min: 35.0, max: 39.5 };

  return (
    <SafeAreaView style={{ flex: 1 }}>
      <View style={{ padding: 16, gap: 12 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center"
          }}
        >
          <Text style={{ fontSize: 22, fontWeight: "700" }}>History</Text>
          <Link href="/" asChild>
            <Pressable>
              <Text style={{ color: "#2b6cb0" }}>Today</Text>
            </Pressable>
          </Link>
        </View>

        <Text style={{ color: "#666" }}>
          Tap a row or a point on the chart to edit that day.
        </Text>

        <View
          style={{
            borderWidth: 1,
            borderColor: "#eee",
            borderRadius: 10,
            padding: 12,
            backgroundColor: "white"
          }}
        >
          <Text style={{ fontWeight: "700", marginBottom: 8 }}>
            Temperatures
          </Text>
          {sortedEntries.length < 2 ? (
            <Text style={{ color: "#666" }}>
              Add at least 2 days to see the chart.
            </Text>
          ) : (
            <TempLineChart
              width={chartWidth}
              height={220}
              seriesA={seriesA}
              seriesB={seriesB}
              xLabels={xLabels}
              onPointPress={(i) => {
                const d = sortedEntries[i]?.date;
                if (!d) return;
                router.push({ pathname: "/", params: { date: d } });
              }}
              labelA={labelA}
              labelB={labelB}
              unitsLabel={units === "F" ? "°F" : "°C"}
              yDomain={tempDomain}
            />
          )}
        </View>

        <ScrollView style={{ flex: 1 }}>
          <View style={{ gap: 10 }}>
            {series.length === 0 ? (
              <Text style={{ color: "#666" }}>No entries yet.</Text>
            ) : (
              series.map((row) => (
                <Pressable
                  key={row.date}
                  onPress={() => router.push({ pathname: "/", params: { date: row.date } })}
                  style={{
                    padding: 12,
                    borderWidth: 1,
                    borderColor: "#eee",
                    borderRadius: 10,
                    backgroundColor: "#fff",
                    gap: 2
                  }}
                >
                  <Text style={{ fontWeight: "700" }}>{row.date}</Text>
                  <Text style={{ color: "#333" }}>
                    {row.label}{" "}
                    {row.likelihoodPct == null ? "" : `(${row.likelihoodPct}%)`}
                  </Text>
                  <Text style={{ color: "#666" }}>{row.explanation}</Text>
                </Pressable>
              ))
            )}
          </View>
        </ScrollView>
      </View>
    </SafeAreaView>
  );
}


