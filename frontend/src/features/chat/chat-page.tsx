import { CalendarDays, Database, ListChecks, Package, UsersRound } from "lucide-react";
import { useEffect, useRef } from "react";

import { AppLayout } from "@/components/layout/app-layout";
import { Button } from "@/components/ui/button";
import { useTheme } from "@/hooks/use-theme";
import { maxQuestionLength, normalizeQuestion } from "@/services/sql-api";

import { Conversation } from "./conversation";
import { QuestionComposer } from "./question-composer";
import { useConversations } from "./use-conversations";

const suggestedQuestions = [
  { question: "How many customers are in each country?", Icon: UsersRound },
  { question: "How many orders are in each status?", Icon: ListChecks },
  { question: "Which five products have the lowest stock?", Icon: Package },
  { question: "What were total customer payments by month?", Icon: CalendarDays },
];

export function ChatPage() {
  const { theme, selectTheme } = useTheme();
  const { state, active, draft, setDraft, open, runQuestion, rename, remove } = useConversations();
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const transcriptEnd = useRef<HTMLDivElement>(null);
  const turnCount = active?.turns?.length ?? 0;
  const { length } = normalizeQuestion(draft);
  const tooLong = length > maxQuestionLength;
  const loading = !state.ready || active?.turns === null;
  const canSend = !loading && length > 0 && !tooLong && !state.pending && (!active || state.deletingId !== active.id);
  const pendingElsewhere = state.pending && state.pending.conversationId !== state.activeId;

  useEffect(() => {
    if (turnCount > 0) transcriptEnd.current?.scrollIntoView({ block: "nearest" });
  }, [state.activeId, turnCount]);

  function focusDraft(value: string) {
    setDraft(value);
    inputRef.current?.focus();
  }

  function openConversation(id: string | null) {
    open(id);
    inputRef.current?.focus({ preventScroll: true });
  }

  return (
    <AppLayout
      theme={theme} onThemeChange={selectTheme} onNewChat={() => openConversation(null)} newChatDisabled={!state.ready}
      history={{ entries: state.entries, activeId: state.activeId, deletingId: state.deletingId, ready: state.ready,
        onOpen: openConversation, onRename: rename, onDelete: remove }}
    >
      <div key={state.activeId ?? "blank"} className="flex min-h-0 min-w-0 flex-1 lg:overflow-y-auto lg:overscroll-contain">
        <div className="mx-auto flex w-full max-w-3xl min-w-0 flex-col px-4 sm:px-8">
          {active?.loadFailed ? (
            <div className="space-y-3 py-8">
              <h1 className="text-xl font-semibold wrap-anywhere">{active.title}</h1>
              <p role="alert" className="text-sm text-muted-foreground">This conversation could not be loaded.</p>
              <Button type="button" variant="outline" onClick={() => open(active.id)}>Retry loading</Button>
            </div>
          ) : loading ? (
            <p role="status" className="py-8 text-sm text-muted-foreground">Loading conversation…</p>
          ) : active?.turns?.length ? (
            <Conversation title={active.title} turns={active.turns} pending={Boolean(state.pending) || state.deletingId === active.id}
              onRetry={(turn) => runQuestion(turn.question, turn)} />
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
          <div ref={transcriptEnd} />
        </div>
      </div>

      <div className="mx-auto w-full max-w-3xl shrink-0 px-4 pb-[max(1.5rem,env(safe-area-inset-bottom))] sm:px-8 sm:pb-8 lg:pt-2">
        {(pendingElsewhere || state.notices.length > 0) && (
          <div role="status" className="mb-2 space-y-1 text-xs text-muted-foreground">
            {state.notices.map((notice) => <p key={notice}>{notice}</p>)}
            {pendingElsewhere && <p>A query is still running. You can send another question when it finishes.</p>}
          </div>
        )}
        <QuestionComposer
          draft={draft}
          canSend={canSend}
          validationMessage={tooLong ? "Use 2,000 characters or fewer." : ""}
          inputRef={inputRef}
          onDraftChange={setDraft}
          onSend={() => { if (runQuestion(draft)) inputRef.current?.focus({ preventScroll: true }); }}
        />
      </div>
    </AppLayout>
  );
}
