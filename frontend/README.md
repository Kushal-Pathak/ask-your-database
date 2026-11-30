# Ask Your Database frontend

A React and TypeScript interface for asking questions about a database. The welcome screen offers four examples from the Classic Models sample schema. Selecting an example fills the composer so you can edit it before sending.

Each question runs independently through FastAPI. The page keeps questions and results in memory until you select New Chat or reload. Retry resends the failed question once. Light, Dark, and System preferences are saved in the browser.

Successful answers show the returned rows below the summary. Select a column header to sort the rows, or open **Query details** to inspect and copy the generated SQL. Total response time includes the agent's work and is measured by the backend.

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
