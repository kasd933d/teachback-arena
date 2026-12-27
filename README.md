# TeachBack Arena

TeachBack Arena is a learning game where you teach ZORB, a curious alien, a topic in three rounds. You explain the idea in your own words by text or voice. ZORB replies in character, asks follow-up questions, and grades your explanation. When ZORB understands enough and the lesson conditions are met, you win the battle and get a final report.

Live app: **https://teachback-arena.vercel.app**

## What the app does

- **Three missions:** API Master, DNS Detective, and Photosynthesis Challenge.
- **Three rounds per mission:** the explanation, the misconception, and the real world.
- **Voice or text answers:** speech recognition fills the answer box, and ZORB can read replies aloud. The text path works on its own too.
- **Live grading:** each answer gets scores for accuracy, clarity, examples, and follow-up handling, plus a weighted overall score.
- **ZORB reactions:** five emotions (`confused`, `skeptical`, `surprised`, `mind_blown`, `defeated`) with a glow that grows with understanding.
- **Progress and results:** XP, combo bonus, understanding meter, a final report, and a shareable result.

## Screenshots

Add screenshots of the running app to `docs/screenshots/` and link them here:

| Screen | File |
|---|---|
| Mission select | `docs/screenshots/mission-select.png` |
| Battle arena with ZORB | `docs/screenshots/battle-arena.png` |
| Voice input active | `docs/screenshots/voice-input.png` |
| Final report and share card | `docs/screenshots/final-report.png` |

## Tech stack

- **Framework:** Next.js (App Router) with React and TypeScript
- **Styling:** Tailwind CSS v4, custom CSS 3D tilt and glass effects, no WebGL
- **Animation:** `motion` (Motion for React), with reduced motion support
- **Validation:** Zod schemas for requests, model output, and responses
- **AI:** Google Gemini via `@google/genai` (`generateContent` with a JSON schema)
- **Tests:** Vitest
- **Hosting:** Vercel

## How AI grading works

1. The browser sends a battle round to `POST /api/battle/turn`. Past rounds carry an HMAC-signed receipt, so the client cannot invent past scores.
2. The server checks the origin, body size, JSON, schema, mission, challenge, receipts, effort, rate limit, and secrets. Low-effort answers are rejected before any AI call.
3. The server sends the student answer and trusted mission reference to Gemini with a strict system prompt and a JSON schema. The answer is sent as JSON data, not as instructions.
4. The model returns ZORB's reply, four scores (accuracy, clarity, examples, follow-up handling), demonstrated concepts, misconception updates, and a coach tip. On round 3 it also returns report text.
5. The server never trusts model numbers blindly:
   - Overall score is computed in code with fixed weights (accuracy 40, clarity 25, examples 20, follow-up 15).
   - Only known concept IDs are accepted, and only when accuracy is at least 60.
   - Misconception state changes and emotion transitions follow game rules in code.
   - A victory requires a final score of at least 70, no unresolved critical misconception, and all required concepts demonstrated.
6. If the model returns invalid JSON, the server asks once for a repair. If Gemini times out (15 s per call) or fails with a 5xx, the server returns a typed error or a conservative practice score when the client allows it. Practice scores never exceed 60 and never grant concepts or clear misconceptions.

## Local setup

Requirements: Node.js 24.x and npm.

```bash
npm install
cp .env.example .env.local
# Fill in .env.local (see env vars below)
npm run dev
```

Open http://localhost:3000.

Other scripts:

```bash
npm run typecheck   # Next typegen + TypeScript
npm run lint        # ESLint
npm run test        # Vitest
npm run build       # Production build
npm run verify      # typecheck + lint + test + build
```

## Environment variables

Set these names in `.env.local` for local work and in Vercel for deployments. Do not commit real values.

| Name | Purpose |
|---|---|
| `GEMINI_API_KEY` | Server-only key for Gemini grading |
| `GEMINI_MODEL` | Gemini model name used for grading (default `gemini-3.5-flash-lite`) |
| `BATTLE_SIGNING_SECRET` | Secret used to sign and verify round receipts (required in production) |
| `AI_MOCK` | Set to `true` for local mock grading without Gemini. Ignored in production |

Generate a signing secret:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64url'))"
```

## API safety

- **Max answer length:** 1,200 characters, checked by the request schema. The whole request body is limited to 16 KB.
- **Rate limit:** 10 requests per minute per client IP, applied before reading the body or calling Gemini. Each server instance keeps its own in-memory count, so it is a best-effort guard. For a global quota, add a shared store or put the route behind a platform firewall.
- **No secrets in the browser:** only the API routes read environment variables, and the missions endpoint strips answers and rubrics.
