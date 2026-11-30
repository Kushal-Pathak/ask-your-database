import {
  Bar, BarChart, CartesianGrid, Line, LineChart, Pie, PieChart, Scatter, ScatterChart, XAxis, YAxis,
  type TooltipContentProps,
} from "recharts";

import { ChartContainer, ChartTooltip, ChartTooltipContent } from "@/components/ui/chart";

import type { ChartPlot, ScatterPoint, SeriesPoint } from "./chart-data";

type SeriesPlot = Exclude<ChartPlot, { kind: "scatter" }>;
type ScatterPlot = Extract<ChartPlot, { kind: "scatter" }>;

const compactNumber = new Intl.NumberFormat(undefined, { notation: "compact", maximumSignificantDigits: 4 });
const chartColor = "var(--chart-1)";
const chartGrid = "var(--border)";

function formatNumber(value: number) {
  const magnitude = Math.abs(value);
  if (magnitude > 0 && magnitude < 0.001) return value.toExponential(1);
  return magnitude >= 10_000 ? compactNumber.format(value) : String(value);
}

function shortLabel(value: string) {
  const characters = Array.from(value);
  return characters.length > 14 ? `${characters.slice(0, 13).join("")}…` : value;
}

function seriesTooltip(plot: SeriesPlot, { active, payload }: TooltipContentProps) {
  const point = payload[0]?.payload as SeriesPoint | undefined;
  if (!active || !point) return null;

  return (
    <ChartTooltipContent label={point.label}>
      <p><span className="text-muted-foreground">{plot.measureName}</span> {point.value === null ? "No value" : point.valueText}</p>
    </ChartTooltipContent>
  );
}

function scatterTooltip(plot: ScatterPlot, { active, payload }: TooltipContentProps) {
  const point = payload[0]?.payload as ScatterPoint | undefined;
  if (!active || !point) return null;

  return (
    <ChartTooltipContent label={`Row ${point.row}`}>
      <p><span className="text-muted-foreground">{plot.xName}</span> {point.xText}</p>
      <p><span className="text-muted-foreground">{plot.yName}</span> {point.yText}</p>
    </ChartTooltipContent>
  );
}

function CategoryBars({ plot, label }: { plot: SeriesPlot; label: string }) {
  const height = Math.max(170, plot.points.length * 30 + 44);

  return (
    <div
      role={height > 384 ? "region" : undefined}
      aria-label={height > 384 ? "Scrollable bar chart" : undefined}
      tabIndex={height > 384 ? 0 : undefined}
      className="max-h-96 min-w-0 overflow-y-auto rounded-md focus-visible:outline-2 focus-visible:outline-ring"
    >
      <ChartContainer style={{ height }}>
        <BarChart accessibilityLayer aria-label={label} data={plot.points} layout="vertical" margin={{ right: 24 }}>
          <CartesianGrid horizontal={false} stroke={chartGrid} />
          <XAxis type="number" tickFormatter={formatNumber} tickCount={4} minTickGap={12}
            domain={[(min: number) => Math.min(min, 0), (max: number) => Math.max(max, 0)]} />
          <YAxis type="category" dataKey="label" width={108} tickFormatter={shortLabel} interval={0} tickLine={false} />
          <ChartTooltip filterNull={false} isAnimationActive={false} content={(props) => seriesTooltip(plot, props)} />
          <Bar dataKey="value" fill={chartColor} maxBarSize={19} isAnimationActive={false} />
        </BarChart>
      </ChartContainer>
    </div>
  );
}

function TimeSeries({ plot, label }: { plot: SeriesPlot; label: string }) {
  const allSameDay = plot.points.every((point) => point.label.slice(0, 10) === plot.points[0].label.slice(0, 10));
  const ticks = new Map<number, string>();
  const last = plot.points.length - 1;
  const tickSteps = Math.min(4, last);
  for (let position = 0; position <= tickSteps; position++) {
    const point = plot.points[Math.round((position * last) / tickSteps)];
    const [day, time] = point.label.split("T");
    ticks.set(point.timestamp!, shortLabel(allSameDay && time ? time : day));
  }

  return (
    <ChartContainer>
      <LineChart accessibilityLayer aria-label={label} data={plot.points} margin={{ right: 24 }}>
        <CartesianGrid vertical={false} stroke={chartGrid} />
        <XAxis type="number" scale="linear" dataKey="timestamp" domain={["dataMin", "dataMax"]} ticks={[...ticks.keys()]}
          tickFormatter={(value: number) => ticks.get(value) ?? ""} minTickGap={16} padding={{ left: 8, right: 8 }} />
        <YAxis width={54} tickFormatter={formatNumber} tickCount={5} />
        <ChartTooltip filterNull={false} isAnimationActive={false} content={(props) => seriesTooltip(plot, props)} />
        <Line type="linear" dataKey="value" stroke={chartColor} strokeWidth={2} dot={{ r: 2 }} connectNulls={false} isAnimationActive={false} />
      </LineChart>
    </ChartContainer>
  );
}

function ShareDonut({ plot, label }: { plot: SeriesPlot; label: string }) {
  const points = plot.points.map((point, index) => ({ ...point, fill: `var(--chart-${index + 1})` }));

  return (
    <>
      <ChartContainer className="h-56">
        <PieChart accessibilityLayer aria-label={label}>
          <ChartTooltip isAnimationActive={false} content={(props) => seriesTooltip(plot, props)} />
          <Pie data={points} dataKey="value" nameKey="label" innerRadius="54%" outerRadius="83%"
            stroke="var(--card)" strokeWidth={2} isAnimationActive={false} />
        </PieChart>
      </ChartContainer>
      <ul className="flex flex-wrap justify-center gap-x-4 gap-y-2 pb-1 text-xs" aria-label="Chart categories">
        {points.map(({ label, fill }) => (
          <li key={label} className="flex min-w-0 items-start gap-1.5 wrap-anywhere">
            <span aria-hidden="true" className="mt-0.5 size-2.5 shrink-0 rounded-sm" style={{ backgroundColor: fill }} />
            {label}
          </li>
        ))}
      </ul>
    </>
  );
}

function MeasureScatter({ plot, label }: { plot: ScatterPlot; label: string }) {
  return (
    <ChartContainer>
      <ScatterChart accessibilityLayer aria-label={label} margin={{ right: 24 }}>
        <CartesianGrid stroke={chartGrid} />
        <XAxis type="number" dataKey="x" name={plot.xName} tickFormatter={formatNumber} tickCount={4} minTickGap={12} domain={["auto", "auto"]} />
        <YAxis type="number" dataKey="y" name={plot.yName} width={54} tickFormatter={formatNumber} tickCount={5} domain={["auto", "auto"]} />
        <ChartTooltip isAnimationActive={false} content={(props) => scatterTooltip(plot, props)} />
        <Scatter data={plot.points} fill={chartColor} isAnimationActive={false} />
      </ScatterChart>
    </ChartContainer>
  );
}

export default function ResultChart({ plot }: { plot: ChartPlot }) {
  const description = plot.kind === "scatter"
    ? <>X <span className="font-medium">{plot.xName}</span> · Y <span className="font-medium">{plot.yName}</span></>
    : <>{plot.measureName} by {plot.dimensionName}</>;
  const accessibleLabel = plot.kind === "scatter" ? `${plot.yName} by ${plot.xName}` : `${plot.measureName} by ${plot.dimensionName}`;

  return (
    <figure className="min-w-0 rounded-lg border p-3">
      <figcaption className="mb-3 text-sm text-muted-foreground wrap-anywhere">{description}</figcaption>
      {plot.kind === "bar" && <CategoryBars plot={plot} label={accessibleLabel} />}
      {plot.kind === "line" && <TimeSeries plot={plot} label={accessibleLabel} />}
      {plot.kind === "donut" && <ShareDonut plot={plot} label={accessibleLabel} />}
      {plot.kind === "scatter" && <MeasureScatter plot={plot} label={accessibleLabel} />}
    </figure>
  );
}
