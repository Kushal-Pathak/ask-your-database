import { CalendarDays, Database, ListChecks, Package, UsersRound } from "lucide-react";
import { useRef, useState } from "react";

import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";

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
  const [feedback, setFeedback] = useState("");
  const inputRef = useRef<HTMLTextAreaElement>(null);

  function updateDraft(value: string) {
    setDraft(value);
    setFeedback("");
  }

  function focusDraft(value: string) {
    updateDraft(value);
    inputRef.current?.focus();
  }

  return (
    <AppLayout theme={theme} onThemeChange={selectTheme} onNewChat={() => focusDraft("")}>
      <div className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 sm:px-8">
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

        <div className="pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:pb-8">
          <QuestionComposer
            draft={draft}
            feedback={feedback}
            inputRef={inputRef}
            onDraftChange={updateDraft}
            onSend={() => setFeedback("Sending is unavailable in this preview.")}
          />
        </div>
      </div>
    </AppLayout>
  );
}
