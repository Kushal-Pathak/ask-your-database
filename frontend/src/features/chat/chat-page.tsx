import { CalendarDays, Database, ListChecks, Package, UsersRound } from "lucide-react";
import { useRef, useState } from "react";

import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { maxQuestionLength, normalizeQuestion, requestSql } from "@/services/sql-api";

import { Conversation, type ChatTurn } from "./conversation";
import { QuestionComposer } from "./question-composer";

const suggestedQuestions = [
  { question: "How many customers are in each country?", Icon: UsersRound },
  { question: "How many orders are in each status?", Icon: ListChecks },
  { question: "Which five products have the lowest stock?", Icon: Package },
  { question: "What were total customer payments by month?", Icon: CalendarDays },
];

export function ChatPage() {
  const { theme, selectTheme } = useTheme();
  const [draft, setDraft] = useState("");
  const [turns, setTurns] = useState<ChatTurn[]>([]);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const nextTurnId = useRef(0);
  const requestInFlight = useRef(false);
  const pending = turns.some((turn) => turn.state === "pending");
  const { question, length } = normalizeQuestion(draft);
  const tooLong = length > maxQuestionLength;
  const canSend = length > 0 && !tooLong && !pending;

  function focusDraft(value: string) {
    setDraft(value);
    inputRef.current?.focus();
  }

  function newChat() {
    if (requestInFlight.current) return;

    setTurns([]);
    focusDraft("");
  }

  function replaceTurn(updated: ChatTurn) {
    setTurns((current) => current.map((turn) => (turn.id === updated.id ? updated : turn)));
  }

  async function runQuestion(question: string, retryId?: number) {
    if (requestInFlight.current) return;
    requestInFlight.current = true;

    const id = retryId ?? nextTurnId.current++;
    const waiting: ChatTurn = { id, question, state: "pending" };

    try {
      if (retryId === undefined) {
        setTurns((current) => [...current, waiting]);
        focusDraft("");
        requestAnimationFrame(() => inputRef.current?.scrollIntoView({ block: "nearest" }));
      } else {
        replaceTurn(waiting);
      }

      const outcome = await requestSql({ question });
      replaceTurn(outcome.ok === true
        ? { id, question, state: "response", response: outcome.response }
        : { id, question, state: "error", error: outcome.error });
    } finally {
      requestInFlight.current = false;
    }
  }

  return (
    <AppLayout theme={theme} onThemeChange={selectTheme} onNewChat={newChat} newChatDisabled={pending}>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 sm:px-8">
        {turns.length > 0 ? (
          <Conversation turns={turns} pending={pending} onRetry={(turn) => void runQuestion(turn.question, turn.id)} />
        ) : (
          <section aria-labelledby="welcome-title" className="flex flex-1 flex-col justify-center py-10 sm:py-16">
            <div className="mx-auto max-w-xl text-center">
              <span className="mx-auto mb-5 grid size-12 place-items-center rounded-xl border bg-muted">
                <Database className="size-6" aria-hidden="true" />
              </span>
              <h1 id="welcome-title" className="text-3xl font-semibold tracking-tight text-balance sm:text-4xl">
                What would you like to know?
              </h1>
              <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-pretty text-muted-foreground sm:text-base">
                Ask a question in plain language to turn it into SQL and explore your data.
              </p>
            </div>

            <div className="mt-8">
              <h2 className="mb-2.5 text-xs font-medium text-muted-foreground">Suggested questions</h2>
              <ul className="grid gap-2.5 sm:grid-cols-2">
                {suggestedQuestions.map(({ question, Icon }) => (
                  <li key={question} className="min-w-0">
                    <Button
                      type="button"
                      variant="outline"
                      className="h-full min-h-13 w-full justify-start gap-3 px-3 py-2.5 text-left leading-snug font-normal whitespace-normal"
                      onClick={() => focusDraft(question)}
                    >
                      <Icon className="text-muted-foreground" aria-hidden="true" />
                      <span>{question}</span>
                    </Button>
                  </li>
                ))}
              </ul>
            </div>
          </section>
        )}

        <div className="pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-8">
          <QuestionComposer
            draft={draft}
            canSend={canSend}
            validationMessage={tooLong ? "Use 2,000 characters or fewer." : ""}
            inputRef={inputRef}
            onDraftChange={setDraft}
            onSend={() => void runQuestion(question)}
          />
        </div>
      </div>
    </AppLayout>
  );
}
