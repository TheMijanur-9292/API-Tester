# API Tester (WebPostman)

A browser-based tool for testing HTTP APIs and database connections, meant to run on your own machine. The app calls itself **WebPostman** in its header.

It has two parts, and you need both running:

| Part | Command | Address | What it does |
| --- | --- | --- | --- |
| Web app | `npm run dev` | http://localhost:3049 | The React interface you use in the browser |
| Proxy server | `npm run proxy` | http://localhost:3010 | Sends API requests without CORS limits and connects to databases |

## Getting started

You need Node.js 20.19+, 22.13+, or 24+.

```bash
git clone https://github.com/TheMijanur-9292/API-Tester.git
cd API-Tester
npm install
```

Start the proxy server in one terminal:

```bash
npm run proxy
```

Start the web app in a second terminal:

```bash
npm run dev
```

Open http://localhost:3049. The **Proxy** switch in the top bar should read **Online**.

Without the proxy server, the web app still loads, but the database tester does not work and API requests fail unless you turn the **Proxy** switch off. With it off, the browser sends requests directly, so only APIs that allow cross-origin requests will respond.

## Features

### API

- Send GET, POST, PUT, DELETE, PATCH, HEAD and OPTIONS requests with custom headers and query parameters.
- Send JSON, raw text, GraphQL or form-data bodies (POST, PUT, PATCH and DELETE only). Form-data fields can be text or files, up to 100 MB in total through the proxy.
- See the response status, time, size, headers and body. JSON can be browsed as a tree, and HTML can be previewed.
- Paste a cURL command into the URL box, or click **Import cURL**, to fill in the whole request. Commands copied from a browser's network tab work, and files have to be chosen again.
- Add a Bearer token, a username and password (Basic auth) or an API key in the **Auth** tab, without writing the header yourself.
- Copy the request as `fetch`, Axios, Python or cURL code with **Code**.
- Add tests to a request in its **Tests** tab: check the status code, a JSON value (such as `data.items[0].id`), the body text, a header or the response time. They run every time you click **Send** and are saved with the request.
- Run every saved request with **Run all** in the **Saved** tab and get a pass/fail report. Requests are sent for real, one at a time, oldest saved first. Filter first to run only the matching ones. A request without tests passes if its status is below 400.
- Define environments with variables, and use them in requests as `{{variable_name}}`.
- Reopen any of the last 50 requests from the history, or keep requests in the **Saved** tab. The save icon on the request you have open updates it in place.
- Export and import history, collections and environments as a JSON file.

### Database

Check a connection string, see basic details about the server, and run queries from a console.

| Provider | Connects with |
| --- | --- |
| MongoDB Atlas | Connection string |
| PostgreSQL, Supabase, Neon | Connection string |
| MySQL, PlanetScale | Connection string |
| Redis, Upstash | Connection string |
| Firebase Firestore | Project ID and web API key |

Queries run for real. The console asks for confirmation before a query that deletes data or changes a whole table:

- **SQL:** `DROP`, `TRUNCATE`, `DELETE`, and `UPDATE` without a `WHERE`.
- **Redis:** commands that delete data, such as `FLUSHALL`, `FLUSHDB` and `DEL`, and a few that disrupt the server, such as `SHUTDOWN`.
- **MongoDB:** **Delete many**.

Other writes, such as `INSERT`, `UPDATE ... WHERE` and Redis `SET`, run straight away. The check reads only the query text, so it cannot tell what a stored procedure or function does.

## Security

- **Keep the proxy server on your own machine.** It listens on `127.0.0.1` only and refuses requests from any origin other than the web app, but it has no login, so other programs on your machine can still use it. It blocks cloud metadata addresses by name, including in redirects, but does not check what address a domain name points to.
- History, collections and environments are stored unencrypted in the browser's local storage, including any tokens and passwords in them. Exported files contain the same data, so take care when sharing them.
- Files you choose for a form-data body are kept in the browser (IndexedDB) while a request in the history or a collection uses them, so it can be sent again. They are not part of an export.
- Connections to Supabase and Neon are encrypted, but the server's certificate is not verified.

## Configuration

- The web app's port is set in `vite.config.js`. It does not fall back to another port if 3049 is in use. If you change it, also update `ALLOWED_ORIGINS` in `server.js`, or the proxy server will refuse the app.
- The proxy server reads its port from the `PORT` environment variable and defaults to 3010. The web app always calls `http://localhost:3010`, so if you change the port, also update the addresses in `src/App.jsx`.
- Proxied API requests time out after 15 seconds, or 2 minutes for form-data.

## Scripts

| Command | What it does |
| --- | --- |
| `npm run dev` | Starts the web app with hot reload |
| `npm run proxy` | Starts the proxy server |
| `npm run build` | Builds the web app into `dist/` |
| `npm run preview` | Serves the built web app on port 3049, so stop `npm run dev` first (the proxy server is still needed) |
| `npm run lint` | Runs ESLint |
| `npm test` | Runs the unit tests |

## Project structure

```
server.js              Proxy server: /status, /proxy, /test-db and /query-db
src/App.jsx            App state, request sending and local storage
src/components/        Top bar, sidebar, API page, database page and their dialogs
src/components/ui/     Shared tabs, dialogs and buttons
src/styles/            Design tokens, base styles, controls and layout
src/utils/             Request sending, auth, cURL import, code snippets, response tests, destructive query check, and URL, GraphQL and Redis helpers
vite.config.js         Web app dev server settings
```

Built with React, Vite and Express.
