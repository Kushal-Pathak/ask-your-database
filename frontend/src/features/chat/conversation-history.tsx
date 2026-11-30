import { Ellipsis, Pencil, Search, Trash2 } from "lucide-react";
import { AlertDialog, Dialog, DropdownMenu } from "radix-ui";
import { useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

import { conversationHistory, validConversationTitle, type ConversationMetadata } from "./conversation-state";

const overlayClass = "fixed inset-0 z-[60] bg-black/45";
const dialogClass = "fixed top-1/2 left-1/2 z-[70] max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-sm -translate-x-1/2 -translate-y-1/2 overflow-y-auto rounded-xl border bg-background p-5 text-foreground shadow-lg";
const inputClass = "h-10 w-full min-w-0 rounded-md border bg-background px-2.5 text-sm text-foreground placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-ring";
const menuItemClass = "flex cursor-default items-center gap-2 rounded-md px-2.5 py-2 text-sm outline-none data-highlighted:bg-accent data-highlighted:text-accent-foreground";

type HistoryProps = {
  entries: ConversationMetadata[];
  activeId: string | null;
  deletingId: string | null;
  ready: boolean;
  onOpen: (id: string) => void;
  onRename: (id: string, title: string) => void;
  onDelete: (id: string) => Promise<boolean>;
};

type ActionDialog = { kind: "rename" | "delete"; entry: ConversationMetadata };

export default function ConversationHistory({ entries, activeId, deletingId, ready, onOpen, onRename, onDelete }: HistoryProps) {
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<ActionDialog | null>(null);
  const [title, setTitle] = useState("");
  const [deleteError, setDeleteError] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const openingDialog = useRef(false);
  const id = useId();
  const visible = conversationHistory(entries, search);
  const deleting = dialog?.entry.id === deletingId;

  function showDialog(kind: ActionDialog["kind"], entry: ConversationMetadata) {
    openingDialog.current = true;
    setTitle(entry.title);
    setDeleteError(false);
    setDialog({ kind, entry });
  }

  function restoreFocus(event: Event, entryId: string) {
    event.preventDefault();
    (document.getElementById(`${id}-${entryId}`) ?? headingRef.current)?.focus();
  }

  async function deleteSelected(entryId: string) {
    setDeleteError(false);
    if (await onDelete(entryId)) setDialog(null);
    else setDeleteError(true);
  }

  return (
    <section aria-labelledby={`${id}-heading`} className="flex min-h-0 min-w-0 flex-1 flex-col gap-2 px-1">
      <h2 ref={headingRef} tabIndex={-1} id={`${id}-heading`} className="text-xs font-medium text-muted-foreground">History</h2>
      {entries.length > 0 && (
        <div className="relative">
          <label htmlFor={`${id}-search`} className="sr-only">Search conversations</label>
          <Search className="pointer-events-none absolute top-3 left-2.5 size-4 text-muted-foreground" aria-hidden="true" />
          <input id={`${id}-search`} type="search" className={`${inputClass} pl-8`} placeholder="Search conversations"
            value={search} onChange={(event) => setSearch(event.target.value)} />
        </div>
      )}

      {!ready && <p role="status" className="text-xs text-muted-foreground">Loading history…</p>}
      {ready && entries.length === 0 && <p className="text-xs text-muted-foreground">No conversations yet.</p>}
      {entries.length > 0 && visible.length === 0 && <p role="status" className="text-xs text-muted-foreground">No matching conversations.</p>}
      {visible.length > 0 && (
        <ul aria-label="Saved conversations" role="list" className="min-h-0 flex-1 space-y-1 overflow-y-auto px-0.5">
          {visible.map((entry) => (
            <li key={entry.id} className={cn("flex min-w-0 items-center gap-1 rounded-lg", entry.id === activeId && "bg-sidebar-accent")}>
              <Button
                type="button" variant="ghost" title={entry.title} aria-current={entry.id === activeId ? "true" : undefined}
                className={cn("h-10 min-w-0 flex-1 justify-start px-2 text-left font-normal", entry.id === activeId && "font-semibold")}
                onClick={() => onOpen(entry.id)}
              >
                <span className="truncate">{entry.title}</span>
              </Button>
              <DropdownMenu.Root>
                <DropdownMenu.Trigger asChild>
                  <Button type="button" variant="ghost" size="icon" className="mr-0.5 size-9" id={`${id}-${entry.id}`} aria-label={`Actions for ${entry.title}`}>
                    <Ellipsis aria-hidden="true" />
                  </Button>
                </DropdownMenu.Trigger>
                <DropdownMenu.Portal>
                  <DropdownMenu.Content
                    align="end" sideOffset={4}
                    className="z-[55] min-w-36 rounded-lg border bg-popover p-1 text-popover-foreground shadow-md"
                    onCloseAutoFocus={(event) => {
                      if (openingDialog.current) event.preventDefault();
                      openingDialog.current = false;
                    }}
                  >
                    <DropdownMenu.Item className={menuItemClass} onSelect={() => showDialog("rename", entry)}>
                      <Pencil className="size-4" aria-hidden="true" /> Rename
                    </DropdownMenu.Item>
                    <DropdownMenu.Item className={`${menuItemClass} text-destructive`} onSelect={() => showDialog("delete", entry)}>
                      <Trash2 className="size-4" aria-hidden="true" /> Delete
                    </DropdownMenu.Item>
                  </DropdownMenu.Content>
                </DropdownMenu.Portal>
              </DropdownMenu.Root>
            </li>
          ))}
        </ul>
      )}

      {dialog?.kind === "rename" && (
        <Dialog.Root open onOpenChange={(open) => { if (!open) setDialog(null); }}>
          <Dialog.Portal>
            <Dialog.Overlay className={overlayClass} />
            <Dialog.Content className={dialogClass} onCloseAutoFocus={(event) => restoreFocus(event, dialog.entry.id)}>
              <Dialog.Title className="font-semibold">Rename conversation</Dialog.Title>
              <Dialog.Description className="sr-only">Enter a title for this conversation.</Dialog.Description>
              <form className="mt-4 space-y-2" onSubmit={(event) => {
                event.preventDefault();
                const nextTitle = validConversationTitle(title);
                if (!nextTitle) return;
                onRename(dialog.entry.id, nextTitle);
                setDialog(null);
              }}>
                <label htmlFor={`${id}-title`} className="text-sm">Conversation title</label>
                <input className={inputClass} id={`${id}-title`} value={title} onChange={(event) => setTitle(event.target.value)} />
                {Array.from(title.trim()).length > 80 && <p role="status" className="text-xs text-muted-foreground">Use 80 characters or fewer.</p>}
                <div className="flex justify-end gap-2 pt-3">
                  <Dialog.Close asChild><Button type="button" variant="outline" className="h-10">Cancel</Button></Dialog.Close>
                  <Button type="submit" disabled={!validConversationTitle(title)} className="h-10">Save title</Button>
                </div>
              </form>
            </Dialog.Content>
          </Dialog.Portal>
        </Dialog.Root>
      )}

      {dialog?.kind === "delete" && (
        <AlertDialog.Root open onOpenChange={(open) => { if (!open && !deleting) setDialog(null); }}>
          <AlertDialog.Portal>
            <AlertDialog.Overlay className={overlayClass} />
            <AlertDialog.Content className={dialogClass} onCloseAutoFocus={(event) => restoreFocus(event, dialog.entry.id)}>
              <AlertDialog.Title className="font-semibold">Delete conversation?</AlertDialog.Title>
              <AlertDialog.Description className="mt-2 text-sm text-muted-foreground wrap-anywhere">
                Delete “{dialog.entry.title}” and its saved results from this browser?
              </AlertDialog.Description>
              {deleteError && <p role="alert" className="mt-3 text-sm text-destructive">This conversation could not be deleted. Try again.</p>}
              <div className="mt-5 flex justify-end gap-2">
                <AlertDialog.Cancel asChild><Button type="button" variant="outline" disabled={deleting} className="h-10">Cancel</Button></AlertDialog.Cancel>
                <Button type="button" variant="destructive" disabled={deleting} className="h-10" onClick={() => void deleteSelected(dialog.entry.id)}>
                  {deleting ? "Deleting…" : "Delete conversation"}
                </Button>
              </div>
            </AlertDialog.Content>
          </AlertDialog.Portal>
        </AlertDialog.Root>
      )}
    </section>
  );
}
