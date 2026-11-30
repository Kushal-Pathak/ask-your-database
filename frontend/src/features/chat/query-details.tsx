import { ChevronDown } from "lucide-react";
import { useState } from "react";

import type { SqlResponse } from "@/services/sql-api";

import { SqlInspector } from "./sql-inspector";

const statusLabels: Record<SqlResponse["status"], string> = {
  success: "Success",
  unsupported: "Unsupported",
  needs_clarification: "Needs clarification",
  failed: "Failed",
};

export function QueryDetails({ response }: { response: SqlResponse }) {
  const [expanded, setExpanded] = useState(false);

  return (
    <details className="group mt-3 min-w-0 rounded-lg border" onToggle={(event) => setExpanded(event.currentTarget.open)}>
      <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-2 rounded-lg px-3 text-sm font-medium hover:bg-muted focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring [&::-webkit-details-marker]:hidden">
        Query details
        <ChevronDown aria-hidden="true" className="size-4 text-muted-foreground group-open:rotate-180" />
      </summary>
      <div className="space-y-4 border-t px-3 py-3">
        <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
          <div>
            <dt className="text-xs text-muted-foreground">Status</dt>
            <dd>{statusLabels[response.status]}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Execution attempts</dt>
            <dd className="tabular-nums">{response.attempts}</dd>
          </div>
          <div>
            <dt className="text-xs text-muted-foreground">Total response time</dt>
            <dd className="tabular-nums">{response.latency_ms} ms</dd>
          </div>
        </dl>
        {expanded && response.sql && <SqlInspector sql={response.sql} />}
      </div>
    </details>
  );
}
