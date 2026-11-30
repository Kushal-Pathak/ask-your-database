import hljs from "highlight.js/lib/core";
import pgsql from "highlight.js/lib/languages/pgsql";
import { Copy } from "lucide-react";
import { useMemo, useState } from "react";
import { formatDialect, postgresql } from "sql-formatter";

import { Button } from "@/components/ui/button";

const highlighter = hljs.newInstance();
highlighter.registerLanguage("pgsql", pgsql);

export function SqlInspector({ sql }: { sql: string }) {
  const [copyStatus, setCopyStatus] = useState("");
  const highlightedSql = useMemo(() => {
    try {
      const formatted = formatDialect(sql, { dialect: postgresql, keywordCase: "upper" });
      return highlighter.highlight(formatted, { language: "pgsql", ignoreIllegals: true }).value;
    } catch {
      return null;
    }
  }, [sql]);

  async function copySql() {
    try {
      await navigator.clipboard.writeText(sql);
      setCopyStatus("SQL copied.");
    } catch {
      setCopyStatus("Could not copy SQL. You can select and copy the text manually.");
    }
  }

  return (
    <section aria-label="Generated SQL" className="min-w-0 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-medium">Generated SQL</h2>
        <Button type="button" variant="outline" size="sm" className="min-h-9" onClick={() => void copySql()}>
          <Copy aria-hidden="true" />
          Copy SQL
        </Button>
      </div>
      <pre
        role="region"
        tabIndex={0}
        aria-label="SQL statement"
        className="max-w-full overflow-x-auto rounded-md bg-muted p-3 text-xs leading-relaxed focus-visible:outline-2 focus-visible:outline-ring [&_.hljs-keyword]:text-indigo-800 [&_.hljs-string]:text-green-800 [&_.hljs-number]:text-amber-800 [&_.hljs-comment]:text-muted-foreground dark:[&_.hljs-keyword]:text-indigo-300 dark:[&_.hljs-string]:text-green-300 dark:[&_.hljs-number]:text-amber-300"
      >
        {highlightedSql === null ? <code>{sql}</code> : (
          // Highlight.js escapes the SQL text. Only its generated span markup is inserted.
          <code dangerouslySetInnerHTML={{ __html: highlightedSql }} />
        )}
      </pre>
      <p role="status" className="text-xs text-muted-foreground empty:sr-only">{copyStatus}</p>
    </section>
  );
}
