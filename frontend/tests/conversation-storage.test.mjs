import assert from "node:assert/strict";
import { test } from "node:test";
import { IDBFactory, IDBObjectStore } from "fake-indexeddb";

import { openConversationStorage } from "../src/features/chat/conversation-storage.ts";

const first = { id: "first", title: "First question", createdAt: 1, updatedAt: 1 };
const second = { id: "second", title: "Second question", createdAt: 2, updatedAt: 2 };

function pending(conversation) {
  return { id: "initial", conversationId: conversation.id, question: conversation.title, createdAt: conversation.createdAt, requestId: "request-a", state: "pending" };
}

function complete(turn, rows = [["9223372036854775807", "123456789123456789.01", null]]) {
  return { ...turn, state: "response", response: {
    question: turn.question, sql: "SELECT ...", summary: "Result returned.", summary_source: "deterministic",
    status: "success", attempts: 1, latency_ms: 15.35,
    result: { columns: ["integer", "amount", "missing"], rows },
  } };
}

async function rawWrite(factory, data) {
  const db = await new Promise((resolve, reject) => {
    const request = factory.open("ask-your-database.conversations", 1);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(Object.keys(data), "readwrite");
      tx.oncomplete = resolve;
      tx.onabort = () => reject(tx.error);
      for (const [name, records] of Object.entries(data)) {
        for (const record of records) tx.objectStore(name).put(record);
      }
    });
  } finally {
    db.close();
  }
}

test("restores complete results, 10,000 rows, exact numbers, nulls, titles, and last selection", async () => {
  const factory = new IDBFactory();
  const store = await openConversationStorage(factory);
  assert.deepEqual(await store.readHistory(), { metadata: [], activeId: null, corrupted: false });
  const turn = pending(first);
  const rows = Array.from({ length: 10_000 }, (_, index) => ["9223372036854775807", `${index}.00000000000000001`, null]);
  const final = complete(turn, rows);
  await Promise.all([store.start(first, turn, true), store.complete(final, 3), store.rename(first.id, "Stored question")]);
  store.close();

  const reloaded = await openConversationStorage(factory);
  assert.deepEqual(await reloaded.readHistory(), { metadata: [{ ...first, title: "Stored question", updatedAt: 3 }], activeId: first.id, corrupted: false });
  assert.deepEqual(await reloaded.readTurns(first.id), { turns: [final], corrupted: false });
  await reloaded.select(null);
  assert.equal((await reloaded.readHistory()).activeId, null);
  reloaded.close();
});

test("marks an unfinished turn as interrupted on load and protects retried turns against an older response", async () => {
  const store = await openConversationStorage(new IDBFactory());
  const original = pending(first);
  await store.start(first, original, true);
  assert.deepEqual((await store.readTurns(first.id)).turns, [{ ...original, state: "interrupted" }]);

  const retry = { ...original, requestId: "request-b" };
  await store.start(first, retry, false, original.requestId);
  await store.complete(complete(original), 3);
  assert.deepEqual((await store.readTurns(first.id)).turns, [{ ...retry, state: "interrupted" }]);
  await store.complete(complete(retry), 4);
  assert.deepEqual((await store.readTurns(first.id)).turns, [complete(retry)]);
  store.close();
});

test("deletes all turns atomically and an outstanding completion from another connection cannot recreate them", async () => {
  const factory = new IDBFactory();
  const store = await openConversationStorage(factory);
  const other = await openConversationStorage(factory);
  await store.start(first, pending(first), true);
  await store.start(second, pending(second), true);
  await store.start(second, { ...pending(second), id: "later", requestId: "request-b" }, false);
  await store.remove(second.id);
  await other.complete(complete(pending(second)), 8);
  assert.deepEqual(await store.readHistory(), { metadata: [first], activeId: first.id, corrupted: false });
  assert.deepEqual(await store.readTurns(second.id), { turns: [], corrupted: false });
  store.close();
  other.close();
});

test("skips corrupt transcripts and metadata without removing readable conversations", async () => {
  const factory = new IDBFactory();
  const store = await openConversationStorage(factory);
  const turn = pending(first);
  await store.start(first, turn, true);
  const cyclic = {};
  cyclic.self = cyclic;
  await rawWrite(factory, {
    conversations: [{ ...second, title: null }],
    turns: [{ ...complete(turn, [[cyclic, "10", null]]), id: "bad" }],
  });
  assert.deepEqual(await store.readHistory(), { metadata: [first], activeId: first.id, corrupted: true });
  assert.deepEqual(await store.readTurns(first.id), { turns: [{ ...turn, state: "interrupted" }], corrupted: true });
  store.close();
});

test("reports unavailable storage and rolls back a failed write without blocking later saves", async (t) => {
  await assert.rejects(openConversationStorage({ open() { throw new DOMException("Unavailable", "SecurityError"); } }), { name: "SecurityError" });
  const store = await openConversationStorage(new IDBFactory());
  const turn = pending(first);
  await store.start(first, turn, true);

  const original = IDBObjectStore.prototype.put;
  const mock = t.mock.method(IDBObjectStore.prototype, "put", function (value, ...args) {
    if (value?.state === "response") throw new DOMException("Storage full", "QuotaExceededError");
    return original.call(this, value, ...args);
  });
  await assert.rejects(store.complete(complete(turn), 2), { name: "QuotaExceededError" });
  assert.equal((await store.readTurns(first.id)).turns[0].state, "interrupted");
  mock.mock.restore();
  await store.complete(complete(turn), 3);
  assert.deepEqual((await store.readTurns(first.id)).turns, [complete(turn)]);
  store.close();
});
