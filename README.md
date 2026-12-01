# InterviewAI – AI Mock Interview Coach

A full-stack web app where candidates practise **technical, HR and behavioural** interviews. An AI interviewer
generates role-specific questions, evaluates every answer, gives structured feedback and tracks improvement over time.

| Area | Technology |
|---|---|
| Frontend | Next.js 14 (App Router), React, TypeScript, Tailwind CSS, Recharts, Web Speech API |
| Backend | Node.js, Express, TypeScript |
| Database | MongoDB + Mongoose |
| AI | Google Gemini (`@google/genai`) behind a provider layer, plus an offline **mock provider** |
| Auth | JWT in an HTTP-only cookie, bcrypt password hashing |
| Validation / tests | Zod, Vitest, Supertest |
| Deployment | Vercel (client), Render (server), MongoDB Atlas (database) |

---

## 1. Quick start (about 5 minutes)

**Prerequisites:** Node.js 20+, npm, Git, and MongoDB (local install **or** a free MongoDB Atlas cluster).

```bash
# 1) Backend
cd server
npm install
cp .env.example .env          # then edit .env (see section 3)
npm run init-db               # creates the 7 collections + indexes (section 4)
npm run seed                  # optional: demo user (demo@interviewai.dev / Demo@12345)
                              #           and ADMIN (admin@interviewai.dev / Admin@12345)
npm run dev                   # API on http://localhost:5000

# 2) Frontend (new terminal)
cd client
npm install
cp .env.example .env.local    # BACKEND_URL=http://localhost:5000
npm run dev                   # App on http://localhost:3000
```

Open http://localhost:3000, register (or use the demo user), set up an interview and start practising.

> **No Gemini key yet?** Leave `GEMINI_API_KEY` empty. The server automatically uses the built-in **mock AI provider**
> (deterministic questions + keyword-based scoring), so every feature works offline. Add a key later to switch to Gemini.

### Scripts

| Where | Command | Purpose |
|---|---|---|
| server | `npm run dev` | Start API with auto-reload |
| server | `npm run build && npm start` | Compile to `dist/` and run (production) |
| server | `npm run init-db` / `npm run seed` | Create collections + indexes / add demo user |
| server | `npm test` / `npm run typecheck` | Run tests / type-check |
| client | `npm run dev` / `npm run build` / `npm start` | Develop / build / serve |

---

## 2. Project structure

```
interview-ai/
├─ client/                         Next.js frontend
│  ├─ next.config.mjs              proxies /api/* to the Express server
│  └─ src/
│     ├─ app/                      pages: / , demo, admin, login, register, dashboard, interview/new,
│     │                            interview/[id] (room), interview/[id]/report, history, profile
│     ├─ components/ui|dashboard|interview|layout
│     ├─ hooks/useSpeech.ts        speech-to-text + optional spoken questions
│     ├─ services/api.ts           every call to the backend
│     ├─ store/AuthContext.tsx     logged-in user state
│     ├─ types/ lib/               shared TypeScript types, helpers
│     └─ app/globals.css           Tailwind layers + reusable classes (.btn, .panel, .input …)
└─ server/                         Express backend
   └─ src/
      ├─ config/                   env.ts (validated env vars), db.ts (MongoDB connection)
      ├─ models/                   User, Interview, Question, Answer, Evaluation, Report
      ├─ routes/ → controllers/ → services/ → models/
      ├─ services/ai/              aiProvider, geminiProvider, mockProvider, promptBuilder,
      │                            aiSchemas, questionGenerator, answerEvaluator, followUpGenerator
      ├─ services/interview/       lifecycle + state-transition rules
      ├─ services/report/          scores + report generation
      ├─ middleware/               auth, validate, rateLimit, error
      ├─ validators/schemas.ts     Zod request schemas
      ├─ scripts/                  initDb.ts (create tables), mongo-init.js (mongosh alternative)
      ├─ tests/                    Vitest + Supertest
      ├─ app.ts                    builds the Express app (no DB, easy to test)
      └─ server.ts                 connects to MongoDB, then starts listening
```

**Architecture rule:** controllers only coordinate the request, **services** hold business logic, **models** define
persistence, and **AI provider code is isolated** in `services/ai/` so the vendor can be swapped by editing one file.

---

## 3. Environment variables

### `server/.env` (never commit this file)

| Variable | Example | Meaning |
| `PORT` | `5000` | API port |
| `NODE_ENV` | `development` | `production` turns on secure cookies |
| `MONGODB_URI` | `mongodb://127.0.0.1:27017/interviewai` | Database connection string |
| `JWT_SECRET` | 32+ random characters | Signs login tokens. Generate: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `JWT_EXPIRES_IN` | `7d` | Session length |
| `GEMINI_API_KEY` | from Google AI Studio | Server-side only |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Model name |
| `AI_PROVIDER` | empty / `gemini` / `mock` | Empty = Gemini if a key exists, else mock |
| `AI_TIMEOUT_MS` | `30000` | Max wait per AI call |
| `CLIENT_URL` | `http://localhost:3000` | Allowed CORS origin |
| `ADMIN_EMAIL` | `you@example.com` | (optional) whoever registers with this email becomes an admin |

### `client/.env.local`

| `BACKEND_URL` | `http://localhost:5000` | Where Next.js forwards `/api/*` (server-side, not exposed to the browser) |

---

## 4. How the database connects, and how the "tables" are created

MongoDB is a document database, so "tables" are called **collections** and rows are **documents**.

### 4.1 Connection

1. `server/src/config/env.ts` reads `MONGODB_URI` from `.env` and validates it.
2. `server/src/config/db.ts` calls `mongoose.connect(MONGODB_URI)`.
3. `server/src/server.ts` calls `connectDB()` **first** and only then `app.listen(...)`. If the database is unreachable the server exits with a clear error instead of running half-broken.
4. After that, every model (`User.find()`, `Interview.create()` …) uses this one shared connection.

**Local MongoDB:** install MongoDB Community, start it, and use `mongodb://127.0.0.1:27017/interviewai`.

**MongoDB Atlas (cloud, free tier):**
1. Create a cluster at https://www.mongodb.com/atlas → *Database Access* → add a user + password.
2. *Network Access* → allow your IP (use `0.0.0.0/0` only for Render, then tighten if you can).
3. *Connect → Drivers* → copy the string and paste it into `.env`:
   `MONGODB_URI=mongodb+srv://USER:PASSWORD@cluster0.xxxxx.mongodb.net/interviewai?retryWrites=true&w=majority`
   (URL-encode special characters in the password).

### 4.2 Collections (tables) and how they relate

| Collection | Model file | Key fields | Indexes |
|---|---|---|---|
| `users` | `models/User.ts` | name, email, passwordHash (hidden by default), profile{targetRole, experienceLevel, skills} | `email` **unique** |
| `interviews` | `models/Interview.ts` | userId, role, difficulty, interviewType, duration, skills, status, totalQuestions, currentOrder, startedAt, completedAt | `userId`, `userId+createdAt` |
| `questions` | `models/Question.ts` | interviewId, questionText, topic, difficulty, questionType, expectedConcepts, order, isFollowUp | `interviewId+order` |
| `answers` | `models/Answer.ts` | interviewId, questionId, answerText, answerMode, duration, skipped | `interviewId+questionId` **unique** |
| `evaluations` | `models/Evaluation.ts` | answerId, scores{5 skills}, strengths, improvements, missingConcepts, improvedAnswer, overallScore | `answerId` **unique** |
| `reports` | `models/Report.ts` | userId, interviewId, overallScore, strengths, weaknesses, recommendedTopics, topicScores, summary | `interviewId` **unique**, `userId` |
| `usagelogs` | `models/UsageLog.ts` | userId, task, provider, success, durationMs, createdAt (one row per AI call) | `userId`, `createdAt` |

```
User(role: user|admin, isActive) 1 ──< Interview 1 ──< Question 1 ── 0..1 Answer 1 ── 1 Evaluation
                   └──── 0..1 Report
```

### 4.3 Creating the collections

**Option A – automatic (recommended):** `npm run init-db` in `server/`. It runs `createCollection()` and `syncIndexes()`
for all seven models, then lists the collections. Safe to run repeatedly.

**Option B – mongosh:** `mongosh "mongodb://127.0.0.1:27017/interviewai" server/src/scripts/mongo-init.js`

**Note:** even without either, Mongoose creates a collection the first time a document is inserted. The script just makes
the structure (and unique indexes) exist up-front, which is cleaner for deployment.

### 4.4 Defining a new collection yourself

```ts
// 1. server/src/models/Note.ts
import { Schema, model } from 'mongoose';
const noteSchema = new Schema({ userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
                                text: { type: String, required: true, maxlength: 500 } }, { timestamps: true });
export const Note = model('Note', noteSchema);
// 2. export it from models/index.ts and add it to the `models` array in scripts/initDb.ts
```

---

## 5. How the API works

### 5.1 Request lifecycle (React page → Express → MongoDB)

```
Browser (React page)
  │  fetch('/api/interviews', { credentials: 'include' })            client/src/services/api.ts
  ▼
Next.js server ── rewrite /api/* ──►  Express (http://localhost:5000)
                                       │ helmet → cors → json(100kb) → cookieParser → rate limit      app.ts
                                       │ routes/interviewRoutes.ts
                                       │   requireAuth      reads the HTTP-only cookie, verifies JWT
                                       │   validate(zod)    rejects bad input with 400
                                       ▼
                                      controller  → service (business rules) → Mongoose model → MongoDB
                                       ▲                          │
                                       └── JSON response ◄────────┘  (errors → middleware/error.ts)
```

Why the proxy? The browser only talks to the Next.js origin, so the login cookie is **first-party**. That avoids CORS and
third-party-cookie problems when the frontend (Vercel) and backend (Render) are on different domains.

### 5.2 Authentication flow

1. `POST /api/auth/register` or `/login` → password checked with **bcrypt** → server signs a **JWT** and sends it as an
   **HTTP-only, SameSite=Lax, Secure (in production)** cookie. JavaScript can never read it.
2. Every later request automatically carries the cookie. `requireAuth` verifies it and sets `req.userId`.
3. On page load the client calls `GET /api/auth/me` to learn who is logged in.
4. `POST /api/auth/logout` clears the cookie.

### 5.3 Endpoints (all `/api/...`, all JSON)

| Method | Endpoint | Auth | Purpose |
| GET | `/health` | no | Health check |
| POST | `/auth/register` | no | Create account `{name,email,password}` |
| POST | `/auth/login` | no | Log in `{email,password}` |
| POST | `/auth/logout` | no | Clear cookie |
| GET | `/auth/me` | yes | Current user |
| PUT | `/auth/me` | yes | Update profile `{name,targetRole,experienceLevel,skills}` |
| GET | `/interviews` | yes | History (with score if finished) |
| POST | `/interviews` | yes | Create configuration (status `draft`) |
| GET | `/interviews/:id` | yes | Interview + questions + answers + evaluations |
| POST | `/interviews/:id/start` | yes | AI generates questions → `in_progress` |
| POST | `/interviews/:id/answer` | yes | Submit answer (or skip) → AI evaluates |
| POST | `/interviews/:id/next` | yes | Next question, or `{followUp:true}` for an AI follow-up |
| POST | `/interviews/:id/complete` | yes | Finish → builds report |
| GET | `/interviews/:id/report` | yes | The report |
| GET | `/analytics/dashboard` | yes | Totals, score trend, topic averages |
| GET | `/admin/stats` | **admin** | Total / new users, interviews, most practised courses, AI call counts |
| GET | `/admin/users?search=` | **admin** | Every user: name, email, **join date + time**, **courses (roles) practised**, last practice |
| PATCH | `/admin/users/:id` | **admin** | Change `role` or `isActive` (not your own account) |
| GET | `/admin/interviews` | **admin** | Latest 50 interviews: candidate, course, date & time, score |
| GET | `/admin/usage` | **admin** | AI calls per day (14 days), failures, latency, by task |

### 5.4 Try it with curl

```bash
# register (-c saves the cookie, -b sends it)
curl -c jar.txt -H 'Content-Type: application/json' -X POST localhost:5000/api/auth/register \
  -d '{"name":"Asha Rao","email":"asha@example.com","password":"Str0ngPass!"}'

# create + start an interview
curl -b jar.txt -H 'Content-Type: application/json' -X POST localhost:5000/api/interviews \
  -d '{"role":"React Developer","difficulty":"beginner","interviewType":"technical","duration":20,"totalQuestions":3,"skills":["React"]}'
# -> {"interview":{"_id":"<ID>", ...}}
curl -b jar.txt -X POST localhost:5000/api/interviews/<ID>/start      # returns questions (expectedConcepts hidden)

# answer the first question (use a question _id from the response above)
curl -b jar.txt -H 'Content-Type: application/json' -X POST localhost:5000/api/interviews/<ID>/answer \
  -d '{"questionId":"<QID>","answerText":"The virtual DOM is a lightweight copy used for diffing and reconciliation..."}'

curl -b jar.txt -H 'Content-Type: application/json' -X POST localhost:5000/api/interviews/<ID>/next -d '{"followUp":false}'
curl -b jar.txt -X POST localhost:5000/api/interviews/<ID>/complete
curl -b jar.txt localhost:5000/api/interviews/<ID>/report
```

Error format is always `{ "error": "message", "details": { field: ["problem"] } }` with a proper status code
(400 validation, 401 not logged in, 404 not found/not yours, 409 wrong state, 429 rate limited, 502 AI failure).

### 5.5 Interview lifecycle

```
draft ──start──► in_progress ──complete──► completed
        (AI creates questions)   (answer → next → answer → next …)   (report created)
```
Rules enforced in `interviewService.ts`: you can only answer the **current** question, **once**; you can't skip ahead;
follow-ups are allowed once per original question and never after a skip; completing twice just returns the same report.

### 5.6 The AI layer

```
controller → interviewService → questionGenerator / answerEvaluator / followUpGenerator
                                         │ promptBuilder (builds prompts)
                                         ▼
                             generateValidated()  ── calls ──► AIProvider (Gemini | Mock)
                              parse JSON → Zod schema check → bounded retries (3) → else 502
```
* AI keys exist **only** on the server; the browser never calls Gemini.
* Model output is **untrusted**: it must pass `aiSchemas.ts` before it is saved or shown.
* Candidate text is wrapped in tags and the system prompt tells the model to ignore instructions inside (prompt-injection defence).
* The **overall score is computed by the server** (average of five 0–10 scores × 10), not taken from the AI.
* Each AI call has a timeout; failures return a friendly 502 and never leave half-saved data.
* `expectedConcepts` are hidden from the browser until a question is answered (so answers can't be copied from the key).

To add another vendor, implement `AIProvider.generateJson()` in a new file and select it in `getProvider()`.

---

## 6. Features checklist (from the project overview)

- Register / login / logout / current user, bcrypt hashing, HTTP-only cookies, protected APIs, profile management
- **AI video interviewer, hands-free:** animated interviewer on a video tile asks each question aloud, listens to your spoken answer, replies with short spoken feedback, then asks the next question automatically (optional self-view camera)
- **Free demo (`/demo`):** public 3-minute voice interview with 3 sample questions, no sign-up, nothing saved
- **Admin panel (`/admin`):** total / new users, each user's name, email, join date and time, which courses (roles) they practised, most popular courses, AI usage chart, make/remove admin, disable/enable accounts
- **Voice answers:** big microphone button, live transcript while you speak, edit before submitting
- Interview setup: role, difficulty, type (technical / HR / behavioural / mixed), duration, question count, skills, optional resume context
- AI questions, one at a time; typed or **voice-transcribed** answers; optional spoken questions; skip; AI follow-ups
- Evaluation on technical accuracy, concept understanding, problem-solving, communication, relevance + strengths, gaps, model answer
- Countdown timer, resume an interrupted interview, progress bar
- Dashboard: overall/best score, score trend chart, topic chart, history, report page, **Save as PDF** (browser print)
- Security: Helmet, CORS, rate limits, 100 KB body limit, Zod validation everywhere, ownership checks, no secrets in Git
- Tests for auth guards, validation, AI schema validation, scoring, and bounded-retry failure

Roadmap items intentionally left for later: password reset, coding interview mode, adaptive difficulty, photo-realistic video avatar.

---

## 6a. AI video interviewer (hands-free conversation)

The interview room works like a video call: the **AI interviewer (Alex)** on one tile, **you** on the other.

**How the conversation loop works** (`app/interview/[id]/page.tsx`):

```
Alex speaks the question  ──►  microphone starts  ──►  you answer out loud (text appears live)
        ▲                                                   │ ~3.5 s of silence = "done"
        │                                                   ▼
 next question  ◄──  Alex says your score + one tip  ◄──  answer sent to the AI and evaluated
```

1. Tick **Hands-free conversation**. After that you never touch the keyboard: Alex asks, listens, evaluates, replies aloud and moves on. On the last question it prepares your report.
2. You can always take over: **I'm done answering** submits at once, **Skip**, **Replay question**, **Ask a follow-up**, or untick hands-free.
3. Voice: Alex's voice is the browser's text-to-speech and the avatar's mouth moves while it speaks. Your answer is captured with the Web Speech API. Only the **transcript text** is saved, never audio.
4. Your camera tile is optional, shown only to you to practise eye contact. It is **never recorded, uploaded or stored**.
5. Needs **Chrome or Edge** and microphone permission (Firefox has no speech recognition). Typing always works.

This is a real-time animated avatar, **not generated video**. Photo-realistic talking-head video needs a paid service such as D-ID or HeyGen. To use one, replace `InterviewerAvatar` and send each `questionText` to that service.

## 6c. Free demo (`/demo`, no account needed)

A public 3-minute demo so visitors can try the video interview before signing up. Linked from the landing page and the navbar.

* Alex asks **3 sample questions** aloud, listens to your spoken answer, scores it, says one tip, then asks the next question (same hands-free loop as the real interview). You can also type.
* The demo stops after **3 minutes** (`DEMO_SECONDS` in `client/src/lib/demo.ts`), then shows a summary and a sign-up button.
* It runs **entirely in the browser** with simple keyword scoring (`lib/demo.ts`). **No account, no database, no server or AI calls, nothing saved**, so it costs nothing and can't be abused.
* Edit the sample questions in `lib/demo.ts`.

## 6b. Admin panel and usage tracking

* **Make your first admin** (any one of these):
  1. `npm run seed` then log in as `admin@interviewai.dev` / `Admin@12345` (**change this before going live**),
  2. set `ADMIN_EMAIL=you@example.com` in `server/.env` and register with that email, or
  3. in the Mongo shell: `db.users.updateOne({email:"you@example.com"},{$set:{role:"admin"}})`.
* Open **`/admin`** (the *Admin* link appears in the navbar only for admins). You see:
  * **Total users, new today, new in the last 7 days**
  * A **users table**: name, email, **joined date and time**, **courses (roles) each user practised** with counts, last practice time, interview count, account status, and Make admin / Disable buttons
  * **Most practised courses** across all users
  * **Latest interviews** with candidate, course, date and time, and score
  * **AI usage** for 14 days: calls, failures and a chart
* **Security:** `/api/admin/*` uses `requireAuth` then `requireAdmin` (403 for non-admins). `requireAuth` re-reads the user from the database on every request, so disabling an account or changing a role works immediately. Admins can't change their own role/status.
* **Usage tracking:** every AI call is logged to `usagelogs` (task, provider, success, latency, user) via `AsyncLocalStorage` (`utils/requestContext.ts`). Logging is fire-and-forget and can never break a request.
* "Today" is based on the server's clock (UTC on Render).

## 7. Tests

```bash
cd server && npm test        # Vitest + Supertest; no database or API key needed
```
Add integration tests with `mongodb-memory-server` when you want to cover full database flows.

---

## 8. Deployment

1. **Database:** create an Atlas cluster (section 4.1), run `npm run init-db` once with the Atlas `MONGODB_URI`.
2. **Backend on Render** → New *Web Service* from the repo, root `server`:
   Build `npm install && npm run build` · Start `npm start` · env: `NODE_ENV=production`, `MONGODB_URI`, `JWT_SECRET`,
   `GEMINI_API_KEY`, `CLIENT_URL=https://<your-app>.vercel.app`. Check `https://<render-url>/api/health`.
3. **Frontend on Vercel** → import the repo, root `client`, env `BACKEND_URL=https://<render-url>`.
4. Register on the live site and run one full interview.

Render's free tier sleeps when idle, so the first request after a pause can take ~30 s.

---

## 9. Troubleshooting

| Symptom | Fix |
| `MongooseServerSelectionError` | MongoDB isn't running, wrong URI, or Atlas IP not allowed |
| Login works but `/me` returns 401 on the live site | Make sure the client calls `/api/...` (proxy) and `NODE_ENV=production` is set on the server |
| `502 The AI interviewer is unavailable` | Check `GEMINI_API_KEY`/quota, or set `AI_PROVIDER=mock` |
| `Validation failed` | The `details` field says which input is wrong |
| Dictation button missing | Browser lacks Web Speech API; use Chrome/Edge. Typing always works |
| `429 Too many requests` | Rate limit; wait a minute |

---

## 10. Learning checkpoints

* **Roles:** Next.js renders the UI; Express enforces rules and talks to AI and database; MongoDB stores state.
* **Request path:** page → `services/api.ts` → Next rewrite → route → middleware → controller → service → model → MongoDB (section 5.1).
* **Why AI calls live on the backend:** the key stays secret, output can be validated, usage can be rate-limited.
* **Protecting data:** auth cookie + `getOwned()` ownership checks + Zod validation + schema-validated AI output.
* **Admin and roles:** how `requireAdmin` protects routes, why `requireAuth` checks the database, and how usage logs are written.
* **Demonstrate one feature** (e.g. answer submission): model `Answer`/`Evaluation` → `POST /interviews/:id/answer` → errors 400/404/409/502 → tests in `tests/ai.test.ts`.
