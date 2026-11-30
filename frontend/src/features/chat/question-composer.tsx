import { ArrowUp } from "lucide-react";
import { useId, type Ref } from "react";

import { Button } from "@/components/ui/button";

interface QuestionComposerProps {
  draft: string;
  feedback: string;
  inputRef: Ref<HTMLTextAreaElement>;
  onDraftChange: (draft: string) => void;
  onSend: () => void;
}

export function QuestionComposer({
  draft,
  feedback,
  inputRef,
  onDraftChange,
  onSend,
}: QuestionComposerProps) {
  const inputId = useId();
  const canSend = draft.trim().length > 0;

  return (
    <form
      aria-label="Question composer"
      className="rounded-xl border bg-card p-2 shadow-xs outline-offset-2 outline-ring has-[textarea:focus-visible]:outline-2"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSend) onSend();
      }}
    >
      <label htmlFor={inputId} className="sr-only">Ask a database question</label>
      <textarea
        id={inputId}
        ref={inputRef}
        rows={2}
        value={draft}
        placeholder="Ask a question about your database…"
        className="block w-full resize-none rounded-md bg-transparent px-3 py-2 text-base leading-relaxed outline-none placeholder:text-muted-foreground sm:text-sm"
        onChange={(event) => onDraftChange(event.target.value)}
      />
      <div className="mt-1 flex items-center justify-between gap-3 pl-3">
        <p role="status" className="min-w-0 text-xs text-muted-foreground">{feedback}</p>
        <Button type="submit" className="h-11 gap-2 px-3" disabled={!canSend}>
          Send
          <ArrowUp aria-hidden="true" />
        </Button>
      </div>
    </form>
  );
}
