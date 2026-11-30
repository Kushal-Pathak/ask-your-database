import type { SqlApiError, SqlResponse } from "@/services/sql-api";

export type ConversationMetadata = {
  id: string;
  title: string;
  createdAt: number;
  updatedAt: number;
};

type TurnIdentity = { id: string; conversationId: string; question: string; createdAt: number; requestId: string };

export type PendingTurn = TurnIdentity & { state: "pending" };
export type CompletedTurn = TurnIdentity & (
  | { state: "response"; response: SqlResponse }
  | { state: "error"; error: SqlApiError }
);
export type ChatTurn = PendingTurn | CompletedTurn | (TurnIdentity & { state: "interrupted" });

type ConversationEntry = ConversationMetadata & { turns: ChatTurn[] | null; draft: string; loadFailed: boolean };

export type ConversationState = {
  ready: boolean;
  entries: ConversationEntry[];
  activeId: string | null;
  blankDraft: string;
  pending: PendingTurn | null;
  deletingId: string | null;
  notices: string[];
};

type ConversationAction =
  | { type: "restore"; metadata: ConversationMetadata[]; activeId: string | null; notices: string[] }
  | { type: "open"; id: string | null }
  | { type: "load"; id: string; turns: ChatTurn[] }
  | { type: "loadFailed"; id: string }
  | { type: "draft"; value: string }
  | { type: "start"; metadata: ConversationMetadata; turn: PendingTurn; create: boolean; retry: boolean }
  | { type: "complete"; turn: CompletedTurn; updatedAt: number }
  | { type: "rename"; id: string; title: string }
  | { type: "deleting"; id: string | null }
  | { type: "delete"; id: string }
  | { type: "notice"; message: string };

export const initialConversationState: ConversationState = {
  ready: false, entries: [], activeId: null, blankDraft: "", pending: null, deletingId: null, notices: [],
};

export function titleFromQuestion(question: string) {
  const title = Array.from(question.trim().replace(/\p{White_Space}+/gu, " "));
  return title.length <= 60 ? title.join("") : `${title.slice(0, 59).join("").trimEnd()}…`;
}

export function validConversationTitle(value: string) {
  const title = value.trim();
  return title && Array.from(title).length <= 80 ? title : null;
}

export function conversationHistory<T extends ConversationMetadata>(entries: T[], query = "") {
  const match = query.trim().toLocaleLowerCase();
  return entries.filter(({ title }) => title.toLocaleLowerCase().includes(match))
    .sort((a, b) => b.updatedAt - a.updatedAt || b.createdAt - a.createdAt || a.id.localeCompare(b.id));
}

function newEntry(metadata: ConversationMetadata, turns: ChatTurn[] | null): ConversationEntry {
  return { ...metadata, turns, draft: "", loadFailed: false };
}

function patchEntry(state: ConversationState, id: string, update: (entry: ConversationEntry) => ConversationEntry) {
  return state.entries.map((entry) => entry.id === id ? update(entry) : entry);
}

export function conversationReducer(state: ConversationState, action: ConversationAction): ConversationState {
  switch (action.type) {
    case "restore": {
      if (state.ready) return state;
      const { metadata, activeId, notices } = action;
      const selection = metadata.some(({ id }) => id === activeId) ? activeId : null;
      return { ...state, ready: true, entries: metadata.map((entry) => newEntry(entry, null)), activeId: selection, notices };
    }
    case "open":
      if (action.id === null) return { ...state, activeId: null, blankDraft: "" };
      if (!state.entries.some(({ id }) => id === action.id)) return state;
      return { ...state, activeId: action.id, entries: patchEntry(state, action.id, (entry) => ({ ...entry, loadFailed: false })) };
    case "load":
      return { ...state, entries: patchEntry(state, action.id, (entry) => entry.turns === null
        ? { ...entry, turns: action.turns } : entry) };
    case "loadFailed":
      return { ...state, entries: patchEntry(state, action.id, (entry) => ({ ...entry, loadFailed: entry.turns === null })) };
    case "draft":
      if (state.activeId === null) return { ...state, blankDraft: action.value };
      return { ...state, entries: patchEntry(state, state.activeId, (entry) => ({ ...entry, draft: action.value })) };
    case "start": {
      if (state.pending) return state;
      const { metadata, turn, create, retry } = action;
      if (create) {
        return { ...state, entries: [...state.entries, newEntry(metadata, [turn])], activeId: metadata.id, blankDraft: "", pending: turn };
      }
      if (!state.entries.some(({ id, turns }) => id === metadata.id && turns !== null)) return state;
      const entries = patchEntry(state, metadata.id, (entry) => ({
        ...entry,
        draft: retry ? entry.draft : "",
        updatedAt: Math.max(entry.updatedAt, metadata.updatedAt),
        turns: retry ? entry.turns!.map((previous) => previous.id === turn.id ? turn : previous) : [...entry.turns!, turn],
      }));
      return { ...state, entries, pending: turn };
    }
    case "complete": {
      const { turn, updatedAt } = action;
      if (turn.requestId !== state.pending?.requestId) return state;
      const entries = patchEntry(state, turn.conversationId, (entry) => {
        if (!entry.turns?.some((saved) => saved.id === turn.id && saved.requestId === turn.requestId && saved.state === "pending")) return entry;
        return { ...entry, updatedAt: Math.max(entry.updatedAt, updatedAt), turns: entry.turns.map((saved) => saved.id === turn.id ? turn : saved) };
      });
      return { ...state, entries, pending: null };
    }
    case "rename":
      return { ...state, entries: patchEntry(state, action.id, (entry) => ({ ...entry, title: action.title })) };
    case "deleting":
      return { ...state, deletingId: action.id };
    case "delete": {
      const entries = state.entries.filter(({ id }) => id !== action.id);
      if (state.activeId !== action.id) return { ...state, entries, deletingId: null };
      return { ...state, entries, activeId: conversationHistory(entries)[0]?.id ?? null, blankDraft: "", deletingId: null };
    }
    case "notice":
      return state.notices.includes(action.message) ? state : { ...state, notices: [...state.notices, action.message] };
  }
}
