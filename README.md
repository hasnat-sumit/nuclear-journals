# Nuclear Journal

An editorial publishing platform for nuclear science, nuclear engineering, nuclear energy, radiation protection and nuclear safety.

Qualified writers submit articles, reviewers evaluate and approve them in confidence, and editors publish them. Editors can also review and approve articles directly. Anyone can read published articles without an account.

This is an editorial publication, not a formal academic peer-reviewed journal.

## Project status

All seven phases are built and tested locally. It has not been deployed: see [Deploying](#deploying) for what that needs.

## How the pieces fit together

```text
Browser ──> nuclear-journal-client/ (Next.js, port 3000) ──> nuclear-journal-server/ (Express, port 4000) ──> MongoDB
```

| Folder                    | What it is                                              | Deploys to             |
| ------------------------- | ------------------------------------------------------- | ---------------------- |
| `nuclear-journal-client/` | The website: pages, components and styling              | Vercel                 |
| `nuclear-journal-server/` | The REST API: business rules, permissions and data      | A managed Node.js host |

The two apps are separate on purpose. All permission checks live in the API, so hiding something in the website is never the only protection.

The browser only ever talks to the website. Next.js forwards `/api/v1` requests to Express, which keeps login cookies first-party.

The repository uses **npm workspaces**: one `npm install` at the root sets up both apps and creates a single lockfile.

### Backend layout

```text
nuclear-journal-server/src/
├── config/       Environment variables and database connection
├── constants.ts  Roles and statuses, including the writer-status mapping
├── lib/          Auth, email, HTML sanitizing, shared request helpers
├── middleware/   Login and role checks, error handling
├── models/       Database collections
├── routes/       URLs, validation and thin request handlers
├── services/     Business rules: workflow, assignment, notifications, serializers
├── app.ts        Builds the Express app (tests use this directly)
└── server.ts     Connects to the database and starts listening
```

Handlers live with their routes rather than in separate controller files, because most are only a few lines. Real business rules are in `services/`.

### Frontend layout

Public pages are server-rendered for search engines and always show current data. Dashboards load their data in the browser, because they are private and change often.

## Getting started

You need Node.js 22.12 or newer. No external accounts are needed to run it locally.

```bash
# 1. Install dependencies for both apps
npm install

# 2. Create your local environment files
cp nuclear-journal-server/.env.example nuclear-journal-server/.env
cp nuclear-journal-client/.env.example nuclear-journal-client/.env.local

# 3. In one terminal, start a local database (keep it running)
npm run dev:db

# 4. In a second terminal, add sample data once, then start both apps
npm run seed
npm run dev
```

Open <http://localhost:3000>. The seed command prints four demo accounts, one for each role.

Locally, emails such as verification links are printed in the terminal running the API.

### Google sign-in (optional)

The sign-in and sign-up pages show a "Continue with Google" button. It works once the API has Google credentials:

1. In the [Google Cloud console](https://console.cloud.google.com/apis/credentials), set up the OAuth consent screen, then create an **OAuth client ID** of type **Web application**.
2. Under **Authorized JavaScript origins**, add `http://localhost:3000` (and your production website address).
3. Under **Authorized redirect URIs**, add `http://localhost:3000/api/v1/auth/callback/google` (and the same path on your production address). This is `BETTER_AUTH_URL` + `/api/v1/auth/callback/google`.
4. Put the client ID and secret in `nuclear-journal-server/.env` as `GOOGLE_CLIENT_ID` and `GOOGLE_CLIENT_SECRET`, then restart the API.

The first Google sign-in creates a reader account; later ones sign in to it. If the email is already registered with a password, Google is linked to that account only after its email has been verified.

### AI assistant (optional)

Writers can translate between English and Bangla, fix grammar, and get title and summary suggestions. Readers can ask for articles on a topic. AI output is never saved or published by itself: the writer checks and edits it, and the normal review applies.

It uses Google Gemini. Create a key in [Google AI Studio](https://aistudio.google.com/apikey), put it in `nuclear-journal-server/.env` as `GEMINI_API_KEY`, and restart the API. Without a key everything else works, and the AI buttons say the assistant is not set up.

Before using the **free tier** on the public site, read the [Gemini API terms](https://aistudio.google.com/docs/terms):

- Google may use what is sent to improve its products, and people may read it. The terms say not to submit confidential information, which matters for unpublished drafts.
- Apps offered to users in the EEA, the UK or Switzerland must use the paid tier.
- All use shares one daily limit. When it runs out, the assistant asks people to try later.

On a paid key, content is not used to improve Google's products. The provider code is all in `nuclear-journal-server/src/lib/ai.ts`.

## Commands

Run these from the repository root.

| Command             | What it does                                 |
| ------------------- | -------------------------------------------- |
| `npm run dev:db`    | Starts a local database, kept in `nuclear-journal-server/.dev-db` |
| `npm run seed`      | Adds categories, demo accounts and sample articles |
| `npm run dev`       | Starts the API and the website               |
| `npm run lint`      | Checks code style and common mistakes        |
| `npm run typecheck` | Checks TypeScript types in both apps         |
| `npm test`          | Runs the API tests against a real temporary database |
| `npm run build`     | Builds both apps for production              |
| `npm run check`     | Runs lint, types, tests and build            |

To make someone an editor, have them register first, then run:

```bash
npm run make-editor -w nuclear-journal-server -- person@example.com
```

## Deploying

You will need accounts for MongoDB Atlas, Cloudinary, an email (SMTP) provider, Vercel, and a Node.js host for the API.

**API (Node.js host).** Use the repository root, build with `npm ci && npm run build -w nuclear-journal-server`, and start with `npm start -w nuclear-journal-server`. Set these variables, using `nuclear-journal-server/.env.example` as the guide:

`NODE_ENV=production`, `MONGODB_URI`, `BETTER_AUTH_SECRET`, `BETTER_AUTH_URL`, `CLIENT_ORIGINS`, `INTERNAL_API_KEY`, `SMTP_URL`, `EMAIL_FROM`, `CLOUDINARY_URL`, `TRUST_PROXY_HOPS`, and optionally `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GEMINI_API_KEY` and `GEMINI_MODEL`.

The API refuses to start if a required value is missing or still a development default. Use `/api/v1/health` as the host's health check path.

**Website (Vercel).** Set the root directory to `nuclear-journal-client`. Set `API_URL`, `INTERNAL_API_KEY` (the same value as the API), `SITE_URL` and `CONTACT_EMAIL`.

**First run.** With the API's production variables set, seed the categories with `npm run seed -w nuclear-journal-server -- --categories-only`, register your own account on the website, then run `make-editor` for it.

## Environment variables

Each app documents its variables in its own `.env.example`. Real `.env` files hold secrets and are ignored by Git.
