"use client";

import { useTranslations } from "next-intl";
import { CSSProperties, ReactNode } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Line,
  LineChart,
  XAxis,
  YAxis,
} from "recharts";
import {
  ChartConfig,
  ChartContainer,
  ChartLegend,
  ChartLegendContent,
  ChartTooltip,
  ChartTooltipContent,
} from "@/components/ui/chart";
import { cn } from "@/lib/utilities";

type ValueFormatter = (value: number) => string;

const defaultValueFormatter: ValueFormatter = (value) => value.toString();

/**
 * Builds a chart config that assigns a colour to each category, cycling
 * through the colours if there are more categories than colours.
 */
const buildChartConfig = (
  categories: string[],
  colors: string[],
): ChartConfig =>
  Object.fromEntries(
    categories.map((category, index) => [
      category,
      { label: category, color: colors[index % colors.length] },
    ]),
  );

/**
 * Shown instead of a chart when there is no data to plot.
 */
const EmptyChart = ({ className }: { className?: string }): ReactNode => {
  const t = useTranslations();

  return (
    <div
      className={cn(
        "flex h-40 w-full items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground",
        className,
      )}
    >
      {t("error.noData")}
    </div>
  );
};

/**
 * Bar chart with one bar (or bar segment, if stacked) per category.
 *
 * @param props.data - The chart data, one entry per index value.
 * @param props.index - The data key used for the category axis.
 * @param props.categories - The data keys to draw as bars.
 * @param props.colors - The colours for the categories.
 * @param props.layout - "horizontal" for vertical bars, "vertical" for horizontal bars.
 * @param props.stacked - Whether to stack the categories.
 * @param props.relative - Whether to stack the categories to 100%.
 * @param props.tooltipValueFormatter - Formats values in the tooltip, if it
 *   should differ from the axis (e.g. "5 labels" instead of "5").
 */
const CategoryBarChart = ({
  data,
  index,
  categories,
  colors,
  valueFormatter = defaultValueFormatter,
  tooltipValueFormatter,
  layout = "horizontal",
  stacked = false,
  relative = false,
  yAxisWidth = 56,
  showLegend = true,
  className,
  style,
}: {
  data: object[];
  index: string;
  categories: string[];
  colors: string[];
  valueFormatter?: ValueFormatter;
  tooltipValueFormatter?: ValueFormatter;
  layout?: "horizontal" | "vertical";
  stacked?: boolean;
  relative?: boolean;
  yAxisWidth?: number;
  showLegend?: boolean;
  className?: string;
  style?: CSSProperties;
}): ReactNode => {
  if (data.length === 0) return <EmptyChart className={className} />;

  const chartConfig = buildChartConfig(categories, colors);
  const isVertical = layout === "vertical";
  const valueAxisFormatter = relative
    ? (value: number) => `${Math.round(value * 100)}%`
    : valueFormatter;

  // recharts only finds axes that are direct children, so no fragments here
  const valueAxisProps = {
    tickLine: false,
    axisLine: false,
    tickFormatter: valueAxisFormatter,
  };
  const categoryAxisProps = {
    dataKey: index,
    tickLine: false,
    axisLine: false,
  };

  return (
    <ChartContainer
      config={chartConfig}
      className={cn("aspect-auto h-80 w-full", className)}
      style={style}
    >
      <BarChart
        data={data}
        layout={layout}
        stackOffset={relative ? "expand" : undefined}
        margin={{ left: 0, right: 8 }}
      >
        <CartesianGrid vertical={isVertical} horizontal={!isVertical} />
        {isVertical ? (
          <XAxis type="number" {...valueAxisProps} />
        ) : (
          <XAxis {...categoryAxisProps} />
        )}
        {isVertical ? (
          <YAxis type="category" width={yAxisWidth} {...categoryAxisProps} />
        ) : (
          <YAxis width={yAxisWidth} {...valueAxisProps} />
        )}
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value) =>
                (tooltipValueFormatter ?? valueFormatter)(Number(value))
              }
            />
          }
        />
        {showLegend && (
          <ChartLegend content={<ChartLegendContent className="flex-wrap" />} />
        )}
        {categories.map((category) => (
          <Bar
            key={category}
            dataKey={category}
            fill={chartConfig[category].color}
            stackId={stacked || relative ? "stack" : undefined}
            radius={stacked || relative ? 0 : 4}
          />
        ))}
      </BarChart>
    </ChartContainer>
  );
};

/**
 * Line chart with one line per category.
 *
 * @param props.data - The chart data, one entry per index value.
 * @param props.index - The data key used for the x axis.
 * @param props.categories - The data keys to draw as lines.
 * @param props.colors - The colours for the categories.
 * @param props.emphasize - A category to draw thicker, e.g. a total.
 */
const CategoryLineChart = ({
  data,
  index,
  categories,
  colors,
  emphasize,
  valueFormatter = defaultValueFormatter,
  yAxisWidth = 56,
  showLegend = true,
  className,
}: {
  data: object[];
  index: string;
  categories: string[];
  colors: string[];
  emphasize?: string;
  valueFormatter?: ValueFormatter;
  yAxisWidth?: number;
  showLegend?: boolean;
  className?: string;
}): ReactNode => {
  if (data.length === 0) return <EmptyChart className={className} />;

  const chartConfig = buildChartConfig(categories, colors);

  return (
    <ChartContainer
      config={chartConfig}
      className={cn("aspect-auto h-80 w-full", className)}
    >
      <LineChart data={data} margin={{ left: 0, right: 8 }}>
        <CartesianGrid vertical={false} />
        <XAxis
          dataKey={index}
          tickLine={false}
          axisLine={false}
          interval="preserveStartEnd"
        />
        <YAxis
          tickLine={false}
          axisLine={false}
          width={yAxisWidth}
          tickFormatter={valueFormatter}
        />
        <ChartTooltip
          content={
            <ChartTooltipContent
              formatter={(value) => valueFormatter(Number(value))}
            />
          }
        />
        {showLegend && (
          <ChartLegend content={<ChartLegendContent className="flex-wrap" />} />
        )}
        {categories.map((category) => (
          <Line
            key={category}
            type="linear"
            dataKey={category}
            stroke={chartConfig[category].color}
            strokeWidth={category === emphasize ? 3 : 1.5}
            connectNulls
            // Show dots when there is a single point, which has no line
            dot={data.length === 1}
          />
        ))}
      </LineChart>
    </ChartContainer>
  );
};

/**
 * Horizontal list of labelled bars, sized relative to the largest value.
 * Negative values (e.g. solar power credits) get no bar.
 *
 * @param props.data - The entries to show, each with a name, value and optional colour.
 * @param props.sorted - Whether to sort by value, largest first. Pass false
 *   to keep the given order.
 */
const BarList = ({
  data,
  valueFormatter = defaultValueFormatter,
  sorted = true,
  className,
}: {
  data: { key?: string; name: string; value: number; color?: string }[];
  valueFormatter?: ValueFormatter;
  sorted?: boolean;
  className?: string;
}): ReactNode => {
  if (data.length === 0) return <EmptyChart className={className} />;

  const sortedData = sorted
    ? [...data].sort((a, b) => b.value - a.value)
    : data;
  const maxValue = Math.max(...sortedData.map((entry) => entry.value), 0);

  return (
    <div className={cn("flex flex-col gap-1.5", className)}>
      {sortedData.map((entry) => {
        const width =
          maxValue > 0 && entry.value > 0
            ? Math.max((entry.value / maxValue) * 100, 2)
            : 0;

        return (
          <div
            key={entry.key ?? entry.name}
            className="flex items-center justify-between gap-6 text-sm"
          >
            <div className="relative flex h-8 flex-1 items-center">
              <div
                className="absolute inset-y-0 left-0 rounded opacity-40 transition-all"
                style={{
                  width: `${width}%`,
                  backgroundColor: entry.color ?? "hsl(var(--primary))",
                }}
              />
              <span className="relative truncate px-2">{entry.name}</span>
            </div>
            <span className="whitespace-nowrap tabular-nums">
              {valueFormatter(entry.value)}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export { BarList, CategoryBarChart, CategoryLineChart };
