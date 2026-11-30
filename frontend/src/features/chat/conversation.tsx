import { LoaderCircle } from "lucide-react";
import { useRef } from "react";

import { Button } from "@/components/ui/button";
import type { SqlApiError } from "@/services/sql-api";

import type { ChatTurn } from "./conversation-state";
import { QueryDetails } from "./query-details";
import { ResultView } from "./result-view";

interface ConversationProps {
  title: string;
  turns: ChatTurn[];
  pending: boolean;
  onRetry: (turn: ChatTurn) => void;
}

function errorMessage(error: SqlApiError) {
  if (error.kind === "network") {
    return "The connection to the server failed. Try again.";
  }

  if (error.kind === "invalid_response") {
    return "The server returned an unexpected response. Try again.";
  }

  if (error.status === 502 || error.status === 503 || error.status === 504) {
    return "The database service is unavailable. Try again in a moment.";
  }

  if (error.status === 422) {
    return "The server rejected the question. Check that it contains 1 to 2,000 characters.";
  }

  return `The server could not process the request (HTTP ${error.status}). Try again.`;
}

function ConversationTurn({
  turn,
  pending,
  onRetry,
}: Omit<ConversationProps, "turns" | "title"> & { turn: ChatTurn }) {
  const responseRef = useRef<HTMLDivElement>(null);
  const canRetry = turn.state === "interrupted" || turn.state === "error" || (turn.state === "response" && turn.response.status === "failed");

  return (
    <li className="flex min-w-0 flex-col gap-4">
      <div className="max-w-[min(100%,36rem)] self-end rounded-xl border bg-muted px-4 py-3">
        <p className="mb-1 text-xs font-medium text-muted-foreground">You</p>
        <p className="text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere">{turn.question}</p>
      </div>
      <div className="w-full min-w-0 rounded-xl border bg-card px-4 py-3">
        <p className="mb-1 text-xs font-medium text-muted-foreground">Ask Your Database</p>
        <div
          ref={responseRef}
          tabIndex={-1}
          role="status"
          className="rounded-sm text-sm leading-relaxed whitespace-pre-wrap wrap-anywhere focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          {turn.state === "pending" && (
            <span className="flex items-center gap-2 text-muted-foreground">
              <LoaderCircle className="size-4 shrink-0 motion-safe:animate-spin" aria-hidden="true" />
              Running your query…
            </span>
          )}
          {turn.state === "response" && turn.response.summary}
          {turn.state === "error" && errorMessage(turn.error)}
          {turn.state === "interrupted" && "This query was interrupted. Retry to run it again."}
        </div>
        {canRetry && (
          <Button
            type="button"
            variant="outline"
            className="mt-3 h-11 px-3"
            disabled={pending}
            onClick={() => {
              responseRef.current?.focus({ preventScroll: true });
              onRetry(turn);
            }}
          >
            Retry
          </Button>
        )}
        {turn.state === "response" && (
          <>
            {turn.response.status === "success" && <ResultView result={turn.response.result} />}
            <QueryDetails response={turn.response} />
          </>
        )}
      </div>
    </li>
  );
}

export function Conversation({ title, turns, pending, onRetry }: ConversationProps) {
  return (
    <section aria-labelledby="conversation-title" className="min-w-0 flex-1 py-8">
      <h1 id="conversation-title" className="text-xl font-semibold tracking-tight wrap-anywhere">{title}</h1>
      <p className="mt-1 text-sm text-muted-foreground">Each question runs independently.</p>

      <ol className="mt-6 flex flex-col gap-6" aria-label="Questions and responses" role="list">
        {turns.map((turn) => <ConversationTurn key={turn.id} turn={turn} pending={pending} onRetry={onRetry} />)}
      </ol>
    </section>
  );
}
