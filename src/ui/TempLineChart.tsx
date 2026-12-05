import { Text, View } from "react-native";
import Svg, { Circle, Line, Polyline, Text as SvgText } from "react-native-svg";

type Point = { x: number; y: number };

export function TempLineChart(props: {
  width: number;
  height: number;
  seriesA: Array<number | null>;
  seriesB: Array<number | null>;
  xLabels?: string[];
  onPointPress?: (index: number, series: "A" | "B") => void;
  colorA?: string;
  colorB?: string;
  labelA?: string;
  labelB?: string;
  unitsLabel?: string;
  yDomain?: { min: number; max: number };
  showPoints?: boolean;
  pointRadius?: number;
  showPointLabels?: boolean;
}) {
  const {
    width,
    height,
    seriesA,
    seriesB,
    xLabels,
    onPointPress,
    colorA = "#2b6cb0",
    colorB = "#e53e3e",
    labelA = "A",
    labelB = "B",
    unitsLabel = "",
    yDomain
    ,
    showPoints = true,
    pointRadius = 3,
    showPointLabels = true
  } = props;

  const padding = 12;
  const plotW = Math.max(1, width - padding * 2);
  const xLabelArea = xLabels && xLabels.length ? 18 : 0;
  const plotH = Math.max(1, height - padding * 2 - xLabelArea); // legend rendered outside SVG
  const n = Math.max(seriesA.length, seriesB.length, xLabels?.length ?? 0, 1);

  const inDomain = (v: number) =>
    yDomain ? v >= yDomain.min && v <= yDomain.max : true;

  const allVals = [...seriesA, ...seriesB].filter((v): v is number => {
    return v != null && Number.isFinite(v) && inDomain(v);
  });

  const domainMin = yDomain?.min ?? (allVals.length ? Math.min(...allVals) : 0);
  const domainMax = yDomain?.max ?? (allVals.length ? Math.max(...allVals) : 1);
  const padY = (domainMax - domainMin) * 0.08 || 0.5;
  const yMin = domainMin - padY;
  const yMax = domainMax + padY;

  const xFor = (i: number) => padding + (n === 1 ? plotW / 2 : (i * plotW) / (n - 1));
  const yFor = (v: number) =>
    padding + (1 - (v - yMin) / (yMax - yMin || 1)) * plotH;

  const segments = (series: Array<number | null>): Point[][] => {
    const segs: Point[][] = [];
    let cur: Point[] = [];
    for (let i = 0; i < n; i++) {
      const v = series[i] ?? null;
      if (v == null || !Number.isFinite(v) || (yDomain && !inDomain(v))) {
        if (cur.length >= 2) segs.push(cur);
        cur = [];
        continue;
      }
      cur.push({ x: xFor(i), y: yFor(v) });
    }
    if (cur.length >= 2) segs.push(cur);
    return segs;
  };

  const segA = segments(seriesA);
  const segB = segments(seriesB);

  const ptsToString = (pts: Point[]) => pts.map((p) => `${p.x},${p.y}`).join(" ");

  const xTickIndices = (() => {
    if (!xLabels || xLabels.length === 0) return [];
    if (n <= 1) return [0];
    const maxTicks = 5;
    const step = Math.max(1, Math.ceil((n - 1) / (maxTicks - 1)));
    const idxs = new Set<number>();
    idxs.add(0);
    for (let i = step; i < n - 1; i += step) idxs.add(i);
    idxs.add(n - 1);
    return [...idxs].sort((a, b) => a - b);
  })();

  const pointLabelIndices = (() => {
    if (!showPointLabels) return [];
    // Avoid unreadable clutter on long series.
    // Show all labels for short series; otherwise label ~every 3rd point plus endpoints.
    if (n <= 14) return [...Array(n)].map((_, i) => i);
    const step = 3;
    const idxs = new Set<number>();
    idxs.add(0);
    for (let i = step; i < n - 1; i += step) idxs.add(i);
    idxs.add(n - 1);
    return [...idxs].sort((a, b) => a - b);
  })();

  const fmt = (v: number) => {
    // Trim trailing .0 for nicer labels while keeping 1 decimal for .5 etc.
    const s = v.toFixed(1);
    return s.endsWith(".0") ? s.slice(0, -2) : s;
  };

  return (
    <View style={{ width, gap: 8 }}>
      <Svg width={width} height={height}>
        {/* Axes */}
        <Line
          x1={padding}
          y1={padding}
          x2={padding}
          y2={padding + plotH}
          stroke="#ddd"
          strokeWidth={1}
        />
        <Line
          x1={padding}
          y1={padding + plotH}
          x2={padding + plotW}
          y2={padding + plotH}
          stroke="#ddd"
          strokeWidth={1}
        />

        {/* Y labels */}
        <SvgText
          x={padding}
          y={padding + 12}
          fill="#666"
          fontSize={10}
        >
          {`${yMax.toFixed(1)}${unitsLabel}`}
        </SvgText>
        <SvgText
          x={padding}
          y={padding + plotH - 4}
          fill="#666"
          fontSize={10}
        >
          {`${yMin.toFixed(1)}${unitsLabel}`}
        </SvgText>

        {/* Lines */}
        {segA.map((pts, idx) => (
          <Polyline
            key={`a-${idx}`}
            points={ptsToString(pts)}
            stroke={colorA}
            strokeWidth={2}
            fill="none"
          />
        ))}
        {segB.map((pts, idx) => (
          <Polyline
            key={`b-${idx}`}
            points={ptsToString(pts)}
            stroke={colorB}
            strokeWidth={2}
            fill="none"
          />
        ))}

        {/* Points (nodes) */}
        {showPoints &&
          seriesA.map((v, i) => {
            if (v == null || !Number.isFinite(v) || (yDomain && !inDomain(v))) return null;
            return (
              <>
                {/* hit target */}
                {onPointPress ? (
                  <Circle
                    key={`pa-hit-${i}`}
                    cx={xFor(i)}
                    cy={yFor(v)}
                    r={Math.max(10, pointRadius + 7)}
                    fill="transparent"
                    onPress={() => onPointPress(i, "A")}
                  />
                ) : null}
                <Circle
                  key={`pa-${i}`}
                  cx={xFor(i)}
                  cy={yFor(v)}
                  r={pointRadius}
                  fill={colorA}
                />
                {showPointLabels && pointLabelIndices.includes(i) ? (
                  <SvgText
                    x={xFor(i)}
                    y={yFor(v) - (pointRadius + 6)}
                    fill={colorA}
                    fontSize={10}
                    textAnchor="middle"
                  >
                    {fmt(v)}
                  </SvgText>
                ) : null}
              </>
            );
          })}
        {showPoints &&
          seriesB.map((v, i) => {
            if (v == null || !Number.isFinite(v) || (yDomain && !inDomain(v))) return null;
            return (
              <>
                {/* hit target */}
                {onPointPress ? (
                  <Circle
                    key={`pb-hit-${i}`}
                    cx={xFor(i)}
                    cy={yFor(v)}
                    r={Math.max(10, pointRadius + 7)}
                    fill="transparent"
                    onPress={() => onPointPress(i, "B")}
                  />
                ) : null}
                <Circle
                  key={`pb-${i}`}
                  cx={xFor(i)}
                  cy={yFor(v)}
                  r={pointRadius}
                  fill={colorB}
                />
                {showPointLabels && pointLabelIndices.includes(i) ? (
                  <SvgText
                    x={xFor(i)}
                    y={yFor(v) + (pointRadius + 12)}
                    fill={colorB}
                    fontSize={10}
                    textAnchor="middle"
                  >
                    {fmt(v)}
                  </SvgText>
                ) : null}
              </>
            );
          })}

        {/* X labels */}
        {xLabels &&
          xTickIndices.map((i) => {
            const label = xLabels[i] ?? "";
            if (!label) return null;
            return (
              <SvgText
                key={`x-${i}`}
                x={xFor(i)}
                y={padding + plotH + 14}
                fill="#666"
                fontSize={10}
                textAnchor="middle"
              >
                {label}
              </SvgText>
            );
          })}
      </Svg>

      {/* Legend outside SVG so it doesn't get clipped and can truncate nicely */}
      <View style={{ flexDirection: "row", gap: 14, alignItems: "center" }}>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colorA }} />
        <Text numberOfLines={1} ellipsizeMode="tail" style={{ flex: 1, color: "#222" }}>
          {labelA}
        </Text>
        <View style={{ width: 10, height: 10, borderRadius: 5, backgroundColor: colorB }} />
        <Text numberOfLines={1} ellipsizeMode="tail" style={{ flex: 1, color: "#222" }}>
          {labelB}
        </Text>
      </View>
    </View>
  );
}


