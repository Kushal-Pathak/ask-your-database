import type { ComponentProps, ReactNode } from "react";
import { ResponsiveContainer, Tooltip } from "recharts";

import { cn } from "@/lib/utils";

function ChartContainer({ className, children, ...props }: ComponentProps<"div">) {
  return (
    <div
      data-slot="chart"
      className={cn("h-64 w-full min-w-0 text-xs [&_.recharts-cartesian-axis-tick_text]:fill-muted-foreground [&_.recharts-surface]:max-w-full", className)}
      {...props}
    >
      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
        {children}
      </ResponsiveContainer>
    </div>
  );
}

const ChartTooltip = Tooltip;

function ChartTooltipContent({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="status" className="grid max-w-56 gap-1 rounded-md border bg-popover px-3 py-2 text-xs text-popover-foreground shadow-sm wrap-anywhere">
      <p className="font-medium">{label}</p>
      {children}
    </div>
  );
}

export { ChartContainer, ChartTooltip, ChartTooltipContent };
