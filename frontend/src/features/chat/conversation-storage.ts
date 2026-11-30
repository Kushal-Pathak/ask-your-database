import { isSqlResponse, type SqlApiError } from "../../services/sql-api.ts";

import { conversationHistory, type ChatTurn, type CompletedTurn, type ConversationMetadata, type PendingTurn } from "./conversation-state.ts";

const databaseName = "ask-your-database.conversations";
const databaseVersion = 1;
const activeKey = "activeConversation";

function requestValue<T>(request: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transact<T>(db: IDBDatabase, stores: string[], mode: IDBTransactionMode, work: (transaction: IDBTransaction) => Promise<T>) {
  const transaction = db.transaction(stores, mode);
  const finished = new Promise<void>((resolve, reject) => {
    transaction.oncomplete = () => resolve();
    transaction.onabort = () => reject(transaction.error ?? new Error("Storage transaction aborted"));
  });

  try {
    const value = await work(transaction);
    await finished;
    return value;
  } catch (error) {
    try { transaction.abort(); } catch { /* Already finished. */ }
    await finished.catch(() => undefined);
    throw error;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value) &&
    (Object.getPrototypeOf(value) === Object.prototype || Object.getPrototypeOf(value) === null);
}

function isMetadata(value: unknown): value is ConversationMetadata {
  return isRecord(value) && typeof value.id === "string" && value.id !== "" &&
    typeof value.title === "string" && value.title.trim() !== "" &&
    Number.isFinite(value.createdAt) && Number.isFinite(value.updatedAt);
}

function isApiError(value: unknown): value is SqlApiError {
  return isRecord(value) && (value.kind === "network" || value.kind === "invalid_response" ||
    (value.kind === "http" && Number.isInteger(value.status)));
}

function isJsonTree(value: unknown) {
  const remaining = [value];
  const seen = new Set<object>();
  while (remaining.length) {
    const item = remaining.pop();
    if (item === null || typeof item === "string" || typeof item === "boolean" || (typeof item === "number" && Number.isFinite(item))) continue;
    if ((!Array.isArray(item) && !isRecord(item)) || seen.has(item)) return false;
    seen.add(item);
    for (const child of Array.isArray(item) ? item : Object.values(item)) remaining.push(child);
  }
  return true;
}

function isTurn(value: unknown): value is ChatTurn {
  if (!isRecord(value) || typeof value.conversationId !== "string" || typeof value.id !== "string" ||
    typeof value.question !== "string" || typeof value.requestId !== "string" || !Number.isFinite(value.createdAt)) return false;

  switch (value.state) {
    case "interrupted":
    case "pending": return true;
    case "error": return isApiError(value.error);
    case "response": return isSqlResponse(value.response) && (value.response.status !== "success" || isJsonTree(value.response.result.rows));
    default: return false;
  }
}

function conversationStorage(db: IDBDatabase) {
  let writeQueue: Promise<unknown> = Promise.resolve();

  function write<T>(stores: string[], work: (transaction: IDBTransaction) => Promise<T>) {
    const operation = writeQueue.then(() => transact(db, stores, "readwrite", work));
    writeQueue = operation.catch(() => undefined);
    return operation;
  }

  return {
    close: () => db.close(),
    async readHistory() {
      return transact(db, ["conversations", "workspace"], "readonly", async (transaction) => {
        const saved: unknown[] = await requestValue(transaction.objectStore("conversations").getAll());
        const active: unknown = await requestValue(transaction.objectStore("workspace").get(activeKey));
        const metadata = saved.filter(isMetadata);
        const activeId = typeof active === "string" ? active : null;
        return { metadata, activeId, corrupted: metadata.length !== saved.length || (activeId === null && active != null) };
      });
    },
    async readTurns(id: string) {
      return transact(db, ["turns"], "readonly", async (transaction) => {
        const saved: unknown[] = await requestValue(transaction.objectStore("turns").index("conversationId").getAll(id));
        const valid = saved.filter(isTurn);
        const turns = valid.map((turn): ChatTurn => turn.state === "pending" ? { ...turn, state: "interrupted" } : turn)
          .sort((a, b) => a.createdAt - b.createdAt || a.id.localeCompare(b.id));
        return { turns, corrupted: valid.length !== saved.length };
      });
    },
    select(id: string | null) {
      return write(["conversations", "workspace"], async (transaction) => {
        const exists = id !== null && await requestValue(transaction.objectStore("conversations").getKey(id));
        transaction.objectStore("workspace").put(exists ? id : null, activeKey);
      });
    },
    start(metadata: ConversationMetadata, turn: PendingTurn, create: boolean, previousRequestId?: string) {
      return write(["conversations", "turns", "workspace"], async (transaction) => {
        const conversations = transaction.objectStore("conversations");
        const turns = transaction.objectStore("turns");

        if (create) {
          conversations.add(metadata);
          turns.add(turn);
          transaction.objectStore("workspace").put(metadata.id, activeKey);
          return;
        }

        const saved = await requestValue(conversations.get(metadata.id));
        if (!isMetadata(saved)) return;
        if (previousRequestId) {
          const previous = await requestValue(turns.get([metadata.id, turn.id]));
          if (!isRecord(previous) || previous.requestId !== previousRequestId) return;
          turns.put(turn);
        } else {
          turns.add(turn);
        }
        conversations.put({ ...saved, updatedAt: Math.max(saved.updatedAt, metadata.updatedAt) });
      });
    },
    complete(turn: CompletedTurn, updatedAt: number) {
      return write(["conversations", "turns"], async (transaction) => {
        const conversations = transaction.objectStore("conversations");
        const saved = await requestValue(conversations.get(turn.conversationId));
        if (!isMetadata(saved)) return;

        const turns = transaction.objectStore("turns");
        const waiting = await requestValue(turns.get([turn.conversationId, turn.id]));
        if (!isRecord(waiting) || waiting.state !== "pending" || waiting.requestId !== turn.requestId) return;
        turns.put(turn);
        conversations.put({ ...saved, updatedAt: Math.max(saved.updatedAt, updatedAt) });
      });
    },
    rename(id: string, title: string) {
      return write(["conversations"], async (transaction) => {
        const conversations = transaction.objectStore("conversations");
        const saved = await requestValue(conversations.get(id));
        if (isMetadata(saved)) conversations.put({ ...saved, title });
      });
    },
    remove(id: string) {
      return write(["conversations", "turns", "workspace"], async (transaction) => {
        const conversations = transaction.objectStore("conversations");
        const turns = transaction.objectStore("turns");
        const workspace = transaction.objectStore("workspace");
        const keys = await requestValue(turns.index("conversationId").getAllKeys(id));
        for (const key of keys) turns.delete(key);
        conversations.delete(id);

        if (await requestValue(workspace.get(activeKey)) === id) {
          const remaining: unknown[] = await requestValue(conversations.getAll());
          workspace.put(conversationHistory(remaining.filter(isMetadata))[0]?.id ?? null, activeKey);
        }
      });
    },
  };
}

export type ConversationStorage = ReturnType<typeof conversationStorage>;

export async function openConversationStorage(factory: IDBFactory = globalThis.indexedDB): Promise<ConversationStorage> {
  const request = factory.open(databaseName, databaseVersion);
  let blocked = false;
  return new Promise((resolve, reject) => {
    request.onupgradeneeded = (event) => {
      if (event.oldVersion < 1) {
        const db = request.result;
        db.createObjectStore("conversations", { keyPath: "id" });
        db.createObjectStore("turns", { keyPath: ["conversationId", "id"] }).createIndex("conversationId", "conversationId");
        db.createObjectStore("workspace");
      }
    };
    request.onblocked = () => {
      blocked = true;
      reject(new Error("Conversation storage is blocked"));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      if (blocked) {
        db.close();
        return;
      }
      db.onversionchange = () => db.close();
      resolve(conversationStorage(db));
    };
  });
}
