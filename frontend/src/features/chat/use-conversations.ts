import { useEffect, useReducer, useRef } from "react";

import { maxQuestionLength, normalizeQuestion, requestSql } from "@/services/sql-api";

import {
  conversationReducer, initialConversationState, titleFromQuestion, validConversationTitle,
  type ChatTurn, type CompletedTurn, type ConversationMetadata, type PendingTurn,
} from "./conversation-state";
import { openConversationStorage, type ConversationStorage } from "./conversation-storage";

const unavailable = "Browser storage is unavailable. Conversations from this visit will be lost when you reload.";
const corruption = "Some saved conversation data could not be read. Other history is still available.";
const saveFailed = "Some changes could not be saved in this browser and may be lost when you reload.";

export function useConversations() {
  const [state, dispatch] = useReducer(conversationReducer, initialConversationState);
  const storage = useRef<ConversationStorage | null>(null);
  const requestInFlight = useRef(false);
  const deleting = useRef<string | null>(null);
  const active = state.entries.find(({ id }) => id === state.activeId);
  const activeId = active?.id;
  const needsTurns = active?.turns === null && !active.loadFailed;

  useEffect(() => {
    let disposed = false;
    let opened: ConversationStorage | undefined;

    async function restore() {
      try {
        opened = await openConversationStorage();
        if (disposed) {
          opened.close();
          return;
        }
        const { metadata, activeId, corrupted } = await opened.readHistory();
        if (disposed) return;
        storage.current = opened;
        dispatch({ type: "restore", metadata, activeId, notices: corrupted ? [corruption] : [] });
      } catch {
        opened?.close();
        if (!disposed) dispatch({ type: "restore", metadata: [], activeId: null, notices: [unavailable] });
      }
    }

    void restore();
    return () => {
      disposed = true;
      opened?.close();
      storage.current = null;
    };
  }, []);

  useEffect(() => {
    if (!activeId || !needsTurns || !storage.current) return;
    let disposed = false;

    void storage.current.readTurns(activeId).then(({ turns, corrupted }) => {
      if (disposed) return;
      dispatch({ type: "load", id: activeId, turns });
      if (corrupted) dispatch({ type: "notice", message: corruption });
    }, () => {
      if (!disposed) dispatch({ type: "loadFailed", id: activeId });
    });
    return () => { disposed = true; };
  }, [activeId, needsTurns]);

  function save(write: Promise<unknown> | undefined) {
    void write?.catch(() => dispatch({ type: "notice", message: saveFailed }));
  }

  function open(id: string | null) {
    if (!state.ready || (id !== null && !state.entries.some((entry) => entry.id === id))) return;
    dispatch({ type: "open", id });
    save(storage.current?.select(id));
  }

  function setDraft(value: string) {
    dispatch({ type: "draft", value });
  }

  function runQuestion(value: string, retry?: ChatTurn): boolean {
    if (!state.ready || requestInFlight.current || state.pending || active?.turns === null || (active && deleting.current === active.id)) return false;
    if (retry && (!active?.turns?.includes(retry) || retry.state === "pending" ||
      (retry.state === "response" && retry.response.status !== "failed"))) return false;

    const { question, length } = normalizeQuestion(value);
    if (!length || length > maxQuestionLength) return false;

    const now = Date.now();
    const metadata: ConversationMetadata = active
      ? { id: active.id, title: active.title, createdAt: active.createdAt, updatedAt: now }
      : { id: crypto.randomUUID(), title: titleFromQuestion(question), createdAt: now, updatedAt: now };
    const turn: PendingTurn = {
      id: retry?.id ?? crypto.randomUUID(), conversationId: metadata.id, question,
      createdAt: retry?.createdAt ?? now, requestId: crypto.randomUUID(), state: "pending",
    };
    requestInFlight.current = true;
    dispatch({ type: "start", metadata, turn, create: !active, retry: Boolean(retry) });
    save(storage.current?.start(metadata, turn, !active, retry?.requestId));

    void requestSql({ question }).catch(() => ({ ok: false, error: { kind: "invalid_response" } } as const)).then((outcome) => {
      const completed: CompletedTurn = outcome.ok === true
        ? { ...turn, state: "response", response: outcome.response }
        : { ...turn, state: "error", error: outcome.error };
      const updatedAt = Date.now();
      dispatch({ type: "complete", turn: completed, updatedAt });
      save(storage.current?.complete(completed, updatedAt));
    }).finally(() => { requestInFlight.current = false; });
    return true;
  }

  function rename(id: string, value: string) {
    const title = validConversationTitle(value);
    if (!title || deleting.current === id || !state.entries.some((entry) => entry.id === id)) return;
    dispatch({ type: "rename", id, title });
    save(storage.current?.rename(id, title));
  }

  async function remove(id: string) {
    if (deleting.current || !state.entries.some((entry) => entry.id === id)) return false;
    deleting.current = id;
    dispatch({ type: "deleting", id });
    try {
      await storage.current?.remove(id);
      dispatch({ type: "delete", id });
      return true;
    } catch {
      dispatch({ type: "deleting", id: null });
      return false;
    } finally {
      deleting.current = null;
    }
  }

  return {
    state, active, draft: active?.draft ?? state.blankDraft,
    setDraft, open, runQuestion, rename, remove,
  };
}
