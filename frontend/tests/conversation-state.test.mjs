import assert from "node:assert/strict";
import { test } from "node:test";

import { conversationHistory, conversationReducer, initialConversationState, titleFromQuestion, validConversationTitle } from "../src/features/chat/conversation-state.ts";

const previous = { id: "previous", title: "Previous query", createdAt: 1, updatedAt: 2 };
const current = { id: "current", title: "New query", createdAt: 3, updatedAt: 3 };
const pending = { id: "turn", conversationId: current.id, question: current.title, requestId: "first", state: "pending", createdAt: 3 };
const completed = { ...pending, state: "error", error: { kind: "network" } };

function start() {
  const restored = conversationReducer(initialConversationState, { type: "restore", metadata: [previous], activeId: null, notices: [] });
  const loading = conversationReducer(restored, { type: "load", id: previous.id, turns: [] });
  return conversationReducer(loading, { type: "start", metadata: current, turn: pending, create: true, retry: false });
}

test("creates a real conversation on first send and derives a bounded title", () => {
  const empty = conversationReducer(initialConversationState, { type: "open", id: null });
  assert.equal(empty.entries.length, 0);
  assert.equal(titleFromQuestion("  Orders\n\n by\tstatus "), "Orders by status");
  assert.equal(titleFromQuestion("🚀".repeat(61)), "🚀".repeat(59) + "…");
  assert.equal(validConversationTitle("\tNamed chat "), "Named chat");
  assert.equal(validConversationTitle("🚀".repeat(81)), null);

  const state = start();
  assert.equal(state.activeId, current.id);
  assert.deepEqual(state.entries.find(({ id }) => id === current.id).turns, [pending]);
  assert.equal(conversationReducer(state, { type: "start", metadata: current, turn: pending, create: false, retry: false }), state);
});

test("keeps independent session drafts and updates the original chat after switching", () => {
  let state = conversationReducer(start(), { type: "draft", value: "draft in current" });
  state = conversationReducer(state, { type: "open", id: previous.id });
  state = conversationReducer(state, { type: "draft", value: "draft in previous" });
  state = conversationReducer(state, { type: "complete", turn: completed, updatedAt: 8 });
  assert.equal(state.activeId, previous.id);
  assert.equal(state.entries.find(({ id }) => id === previous.id).draft, "draft in previous");
  assert.equal(state.entries.find(({ id }) => id === current.id).draft, "draft in current");
  assert.deepEqual(state.entries.find(({ id }) => id === current.id).turns, [completed]);
  assert.equal(state.pending, null);

  state = conversationReducer(state, { type: "open", id: null });
  assert.equal(state.activeId, null);
  assert.equal(state.blankDraft, "");
  assert.equal(state.entries.length, 2);
});

test("filters titles case-insensitively and sorts by activity independently of rename", () => {
  const settled = conversationReducer(start(), { type: "complete", turn: completed, updatedAt: 10 });
  const renamed = conversationReducer(settled, { type: "rename", id: previous.id, title: "Monthly totals" });
  assert.deepEqual(conversationHistory(renamed.entries).map(({ id }) => id), [current.id, previous.id]);
  assert.deepEqual(conversationHistory(renamed.entries, " TOTALS ").map(({ id }) => id), [previous.id]);
});

test("keeps the most recent remaining chat active and ignores a deleted chat's late completion", () => {
  let state = conversationReducer(start(), { type: "delete", id: current.id });
  assert.equal(state.activeId, previous.id);
  assert.equal(state.pending.requestId, pending.requestId);
  state = conversationReducer(state, { type: "complete", turn: completed, updatedAt: 10 });
  assert.equal(state.activeId, previous.id);
  assert.equal(state.pending, null);
  assert.deepEqual(state.entries.map(({ id }) => id), [previous.id]);
  state = conversationReducer(state, { type: "load", id: current.id, turns: [completed] });
  assert.deepEqual(state.entries.map(({ id }) => id), [previous.id]);
  assert.equal(conversationReducer(state, { type: "delete", id: previous.id }).activeId, null);
});

test("keeps the turn and draft on retry and ignores outcomes from the earlier attempt", () => {
  let state = conversationReducer(start(), { type: "complete", turn: completed, updatedAt: 8 });
  state = conversationReducer(state, { type: "draft", value: "keep me" });
  const retry = { ...pending, requestId: "retry" };
  state = conversationReducer(state, { type: "start", metadata: current, turn: retry, create: false, retry: true });
  assert.equal(conversationReducer(state, { type: "complete", turn: completed, updatedAt: 10 }), state);
  assert.deepEqual(state.entries.find(({ id }) => id === current.id).turns, [retry]);
  assert.equal(state.entries.find(({ id }) => id === current.id).draft, "keep me");
});
