# QuizHost

**Claude writes the quiz. QuizHost runs it.**

Ask Claude for a quiz on any topic or document. It's created in QuizHost through MCP as a shareable link.
People take it on any device, it's auto-graded, and the owner gets a live results dashboard where they can
edit anything. QuizHost contains **no AI**: no OpenAI or Anthropic keys. The customer's own Claude plan does the writing.

## Try it

- App: `https://<your-deployment>`
- Test login: `demo@quizhost.app` / `demo1234`
- MCP URL: `https://<your-deployment>/api/mcp?key=<DEMO_API_KEY>` (also shown on the dashboard)

### Connect to Claude
1. Claude.ai → **Settings → Connectors → Add custom connector**.
2. Name: `QuizHost`. URL: your MCP URL from the dashboard.
3. In a new chat: *"Create a 5-question quiz on GDPR basics for new hires, pass mark 80%, 10 minute limit."*
4. Open the dashboard. The quiz is there. Edit it, copy the share link, and take it.
5. Ask Claude: *"Get the results for that quiz. Which questions did people struggle with?"*

## MCP tools
| Tool | What it does |
|---|---|
| `create_quiz` | Creates a quiz (single / multiple-choice / short-answer, points, explanations, time limit, pass mark) |
| `list_quizzes` | Lists quizzes with attempt counts and average scores |
| `get_quiz` | Returns the full quiz with answers |
| `update_quiz` | Changes settings or replaces questions |
| `add_questions` | Appends questions |
| `get_results` | Returns participants, scores, pass/fail and % correct per question |

## Stack
Next.js 16 (App Router), Postgres (`postgres` driver), and `mcp-handler` (Streamable HTTP).
Local dev uses embedded PGlite automatically when `DATABASE_URL` is not set.

## Run locally
```bash
npm install
DEMO_API_KEY=qh_demo_key npm run dev
# MCP: http://localhost:3000/api/mcp?key=qh_demo_key
```

## Deploy (Vercel + Neon)
1. Create a free Postgres database on neon.tech and copy the connection string.
2. Push this repo to GitHub and import it on vercel.com.
3. Set these env vars:
   - `DATABASE_URL`: the Neon connection string (tables are created automatically)
   - `SESSION_SECRET`: any long random string
   - `DEMO_API_KEY`: e.g. `qh_demo_<random>` (the demo account's MCP key)
   - `APP_URL` (optional): `https://your-app.vercel.app`
4. Deploy, then log in once as the demo user.
