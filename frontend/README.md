# Ask Your Database frontend

A React and TypeScript interface for asking questions about a database. The welcome screen offers four examples from the Classic Models sample schema. Selecting an example fills the composer so you can edit it before sending.

Each question runs independently through FastAPI. The sidebar lists saved conversations and lets you search, rename, or delete them. Conversation history, including full query results, is stored in IndexedDB in this browser on this device. Reloading restores the last selected conversation. Unsent drafts stay in memory during the current visit. Retry resends a failed or interrupted question when selected. Light, Dark, and System preferences are saved in the browser.

Successful answers open with a metric or chart when the returned data supports one. Switch to **Table** to sort or inspect the complete results. **Query details** shows the generated SQL and total backend response time.

Chart selection runs in the browser. Bar charts support up to 30 labels, line charts up to 120 time points, and scatter charts up to 200 complete pairs. Donuts require up to five categories and a complete, explicitly named share of total. The table preserves all returned values and remains available for results outside these rules.

**Export CSV** downloads all returned rows in the active sort order. Empty fields represent database NULLs. An apostrophe prefixes formula-like text in the downloaded file. Spreadsheet apps may coerce numeric values or change that escaping when saving a CSV again.

## Local development

Start the PostgreSQL database and FastAPI server using the [project setup instructions](../README.md). Then run these commands from `frontend/`.

```sh
npm ci
npm run dev
```

Open the local URL printed by Vite. Vite forwards `/agent/sql` to FastAPI at `http://127.0.0.1:8000` in development and preview. If FastAPI uses a different port, set the server-side variable `API_PROXY_TARGET`, for example `API_PROXY_TARGET=http://127.0.0.1:8001 npm run dev`. Keep database credentials and the Anthropic key in the backend environment.

For a static build served outside Vite, configure the same local origin to forward `/agent/sql` to FastAPI. The application is intended for local use.

## Verification

Use Node.js 22.12 or later to run the client tests.

```sh
npm test
npm run lint
npx tsc -b
npm run build
```
