# Ask Your Database frontend

A React and TypeScript interface for drafting questions about a database. The welcome screen offers four examples from the Classic Models sample schema. Selecting an example fills the composer so you can edit it before sending.

The interface runs on its own during this phase. Send keeps your draft and displays an inline message. New Chat clears the draft. Light, Dark, and System preferences are saved in the browser.

## Local development

Run these commands from `frontend/`.

```sh
npm ci
npm run dev
```

## Verification

```sh
npm run lint
npx tsc -b
npm run build
```
