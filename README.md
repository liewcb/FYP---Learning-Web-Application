# AI-Powered Collaborative Learning Platform

A responsive web platform that helps university students manage learning materials, extract important content, generate quizzes, discuss academic topics, share verified resources, form study groups, and collaborate in real time.

This repository is the shared implementation workspace for **Liew Chee Been** and **Shim Kian Hau**.

The student dashboard is a revision workspace: students read their uploaded documents, highlight passages, keep notes linked to the text and see key points from content analysis.

## Project links

- GitHub: <https://github.com/liewcb/FYP---Learning-Web-Application>
- Supabase project: <https://eqoxfvrdsysptrdzruoe.supabase.co>
- Supabase project reference: `eqoxfvrdsysptrdzruoe`

## Architecture

The system uses a three-tier, client-server architecture:

```text
Next.js responsive website
        |
        +-- Supabase Auth, PostgreSQL, Storage and Realtime
        |
        +-- FastAPI AI service for extraction, analysis and quiz generation
        |
        +-- LiveKit for video calls of up to five people
```

The main web application is a modular monolith. The AI/document-processing service is separated because its Python libraries and workloads differ from the web application.

See [`docs/architecture/overview.md`](docs/architecture/overview.md) for module boundaries and the main document-processing flow.

## Repository structure

```text
ai-collaborative-learning-platform/
|-- apps/
|   `-- web/                     # Next.js website
|       `-- src/
|           |-- app/             # Thin Next.js routes and layouts
|           |-- views/           # React user interface
|           |-- controllers/     # Application use-case orchestration
|           |-- models/          # Domain classes, objects and rules
|           |-- interfaces/      # Supabase and AI service contracts
|           |-- lib/             # Concrete infrastructure implementations
|           `-- types/           # Shared TypeScript types
|-- services/
|   `-- ai/                      # FastAPI AI/document service
|       |-- app/
|       `-- tests/
|-- supabase/
|   |-- migrations/              # Versioned database changes
|   `-- config.toml              # Local Supabase configuration
|-- docs/
|   |-- architecture/
|   |-- api-contracts/
|   |-- decisions/
|   `-- test-cases/
`-- .github/workflows/           # Automated checks
```

## Prerequisites

Install these tools before starting:

- Git
- Node.js 22 or newer
- pnpm 11
- Python 3.12
- VS Code
- Docker Desktop only if you want to run Supabase locally

Verify them:

```powershell
git --version
node --version
pnpm.cmd --version
python --version
```

Only Node.js and pnpm are required to view the current website. Python is required when developing or testing the AI service, while Docker Desktop is required only for a local Supabase stack.

## Quick start: open the website

1. Open VS Code.
2. Select **File > Open Folder**.
3. Open this folder:

```text
C:\Users\ACER\Documents\fyp ai webplatform\ai-collaborative-learning-platform
```

4. In VS Code, select **Terminal > New Terminal**.
5. Run:

```powershell
pnpm.cmd install
pnpm.cmd dev:web
```

6. Open <http://localhost:3000> in Chrome, Edge or Firefox.
7. Press `Ctrl+C` in the terminal when you want to stop the website.

The public landing page can be viewed without signing in. Student workspace pages such as Documents and Quizzes require a Supabase account. If port `3000` is busy, Next.js prints the alternative address in the terminal; open that address instead.

## First-time setup

### 1. Clone the repository

```powershell
git clone https://github.com/liewcb/FYP---Learning-Web-Application.git
cd FYP---Learning-Web-Application
```

### 2. Install web dependencies

```powershell
pnpm.cmd install
```

### 3. Configure the website environment

```powershell
Copy-Item apps/web/.env.local.example apps/web/.env.local
```

Open `apps/web/.env.local` and replace the publishable-key placeholder with the value from the Supabase project's **Connect** dialog. The publishable key may be used by the browser; never place a secret key in a `NEXT_PUBLIC_` variable.

### 4. Configure the Python service

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r services/ai/requirements-dev.txt
```

Copy `services/ai/.env.example` to `services/ai/.env`, then configure the
Supabase secret key, Gemini key and a random `AI_SERVICE_INTERNAL_TOKEN`. These
values are server-only and must never use a `NEXT_PUBLIC_` prefix.

If PowerShell blocks activation, run this once in the current terminal and try again:

```powershell
Set-ExecutionPolicy -Scope Process -ExecutionPolicy Bypass
```

## Running the project

For website-only work, one VS Code terminal is enough:

```powershell
pnpm.cmd dev:web
```

Open <http://localhost:3000>.

Use a second terminal only when the website needs the Python AI service:

```powershell
.\.venv\Scripts\Activate.ps1
pnpm.cmd dev:ai
```

The AI service runs at <http://localhost:8000>. Its interactive API documentation is at <http://localhost:8000/docs>, and the website-to-AI health proxy is <http://localhost:3000/api/ai/health>.

These processes stay running while you develop. Keep each process in its own terminal and stop it with `Ctrl+C`.

### Test the analysis and quiz UI

Start both services in separate VS Code terminals:

```powershell
pnpm.cmd dev:web
```

```powershell
.\.venv\Scripts\Activate.ps1
pnpm.cmd dev:ai
```

After signing in, open <http://localhost:3000/documents> to upload a private
PDF/DOCX. The page shows the chosen filename and size before upload, then
refreshes while extraction runs. Once a document is marked **Ready**, choose
**Analyse this material** or **Make a quiz** on its row. Both pages load the
preprocessed sentences from that document; the text remains editable before
you run the AI request. Analyses and quizzes created from a selected upload are
saved to the student's private Supabase records: reopening that document shows
its latest saved analysis, and **Quizzes** lists saved assessments. Pasted text
is still available for quick experiments, but is deliberately not saved because
it is not associated with an uploaded document.

### Test the forum

The forum uses Next.js and Supabase only, so the Python AI service is not needed.
Start the website, sign in, then open <http://localhost:3000/forum>.

You can publish a discussion with 1-5 topics, choose **Everyone** or **Study
buddies only**, attach up to four images/PDF/DOCX files, comment, upvote, and
edit or delete content you own. Feeds:

- **For you**: recent posts (30 days) that match topics you follow, topics you
  have been active in, or study buddies, ranked by `models/forum/forum-feed.model.ts`.
  A new student first sees a topic picker.
- **Latest**: every post you can see, newest first.
- **Connections**: posts by your accepted study buddies (read from Shim's
  `peer_connections`; the forum never changes that table).
- **My posts**: your own posts.

Buddies-only posts, with their comments, upvotes and attachments, are hidden
from everyone else by row-level security.

### Learning material library

Students share one of their documents (a private copy is made) or upload a new
PDF/DOCX straight to the library. Every submission is **Pending review** until
an administrator approves it; rejections and archiving need a reason. Authors
can withdraw or remove their own materials, which deletes the library copy but
keeps the record for history and reports. Files live in the private
`library-materials` bucket and are downloaded through short-lived signed links.

Before testing, review and apply every pending migration from the project root:

```powershell
pnpm.cmd exec supabase db push --linked --dry-run
pnpm.cmd exec supabase db push --linked
```

The second command may include migrations created by your teammate as well as
the Library migration. Review the displayed list together before confirming.

### Test the revision dashboard

Apply the `revision_workspace` migration, sign in and open <http://localhost:3000>.
Upload a PDF or DOCX first if you have none; it appears under **Sources** once its
text has been extracted.

1. Open a document from **Sources**. Scroll the reader: the reading progress
   saves itself, and **Continue reading** at the top returns to the same place.
2. Hover a passage to highlight it or **Add to note**. Notes autosave and link
   back to the passage.
3. Use the subject switcher to create a subject (for example "Database
   Systems"), then move documents into it with ⋯ on each document.
4. Open **Study tools** and choose **Find key points**. This uses the content
   analysis endpoint, so the Python AI service must be running with
   `AI_SERVICE_INTERNAL_TOKEN` set. Key sentences are then marked in the text.

### Test the study buddy chat

The chat uses Next.js and Supabase (including Realtime) only. Apply the
`study_buddy_chat` migration first, then sign in as two students in two
different browsers (or one normal and one private window):

1. Make the students study buddies at <http://localhost:3000/study-buddy>
   (send a request from one account and accept it from the other).
2. Press **Message** on the buddy card, or open <http://localhost:3000/chats>
   and use the pencil button.
3. Send a message. It appears in the other window without refreshing, with
   ✓ (sent), grey ✓✓ (delivered) and gold ✓✓ (read) ticks, an unread badge on
   **Chats** in the top bar, and "typing…" while the other student types.
4. Hover a message to reply or to delete your own message for everyone. Use
   the paperclip to upload a PDF, DOCX or image (up to 10 MB) or share a file
   from My Documents.

Removing a study buddy keeps the chat history but makes the chat read-only.

## Where to write code

| Work | Location |
|---|---|
| Next.js routes and API entry points | `apps/web/src/app` |
| React user interface | `apps/web/src/views` |
| Page and use-case coordination | `apps/web/src/controllers` |
| Classes, objects and business rules | `apps/web/src/models` |
| Supabase and AI contracts | `apps/web/src/interfaces` |
| Supabase/HTTP implementations | `apps/web/src/lib` |
| Python AI and document processing | `services/ai` |

Normal authentication, forum, profile, group and document-record logic stays in the web application and Supabase. The Python service is reserved for extraction, preprocessing and AI workloads.

## Supabase workflow

The repository contains a local Supabase configuration and a reviewed starter migration. The initial migration creates secure profile and private-document foundations; it has not been applied merely by cloning the repository.

Authenticate and link the local repository:

```powershell
pnpm.cmd exec supabase login
pnpm.cmd exec supabase link --project-ref eqoxfvrdsysptrdzruoe
```

Review pending migrations before applying them:

```powershell
pnpm.cmd exec supabase migration list
pnpm.cmd exec supabase db push
```

For local Supabase development, start Docker Desktop and run:

```powershell
pnpm.cmd supabase:start
pnpm.cmd supabase:reset
```

Security rules:

- All public-schema tables must use row-level security.
- Browser code uses only `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`.
- Secret keys belong only in server-side environment files and must never be committed.
- User roles must not be read from user-editable metadata.
- User files stay in a private storage bucket and are restricted by owner policies.

## Development commands

| Command | Purpose |
|---|---|
| `pnpm install` | Install all locked JavaScript dependencies |
| `pnpm dev:web` | Start the Next.js development server |
| `pnpm lint:web` | Run the web linter |
| `pnpm build:web` | Produce a production web build |
| `pnpm dev:ai` | Start the FastAPI service |
| `pnpm test:ai` | Run Python tests |
| `pnpm supabase:start` | Start local Supabase with Docker |
| `pnpm supabase:reset` | Rebuild the local database from migrations |

## Team ownership

| Shim Kian Hau | Liew Chee Been |
|---|---|
| User management | Content analysis |
| Document upload and management | Quiz and assessment generation |
| Text extraction and preprocessing | Forum |
| Peer connections | Learning material library |
| Study groups and chat | Administration |
| Video conference integration | System monitoring |

Both developers jointly own database migrations, integration, testing, deployment, and documentation.

## GitHub workflow

1. Keep `main` deployable.
2. Create a GitHub Issue for each feature or defect.
3. Create a branch such as `feature/user-registration`.
4. Commit small, reviewable changes.
5. Push the branch and open a pull request.
6. The other teammate reviews it before merge.
7. Do not commit directly to `main` after the initial scaffold.

See [`CONTRIBUTING.md`](CONTRIBUTING.md) for checks and commit conventions.

## MVC development guide

The Next.js application uses MVC with a separate interface/adaptor boundary:

- **Model:** classes, data objects, types, validation and pure business rules in `apps/web/src/models`.
- **View:** React UI in `apps/web/src/views`.
- **Controller:** coordinates use cases in `apps/web/src/controllers`.
- **Interface:** describes required Supabase repositories or external services in `apps/web/src/interfaces`.
- **Implementation:** talks to Supabase or FastAPI from `apps/web/src/lib`.
- **App Router:** `apps/web/src/app` contains only route entry points, layouts and API endpoints.

Read [`apps/web/src/README.md`](apps/web/src/README.md) before adding a new module. The revision dashboard is a complete MVC example, while the document repository and AI health route demonstrate how external calls cross an interface.

## Initial development order

1. Registration, login and profile management
2. Private PDF/DOCX upload
3. Text extraction and preprocessing
4. Content analysis and summary display
5. Quiz generation, attempts and scores
6. Forum and moderated material library
7. Peer connections, groups and real-time chat
8. Video meeting integration
9. Admin moderation and monitoring dashboard

Build the first five items as one complete end-to-end flow before expanding the remaining modules.

## Current status

- [x] Repository scaffold
- [x] Next.js web shell
- [x] MVC web structure and infrastructure interfaces
- [x] Revision dashboard: subjects, reader, highlights, linked notes, reading progress and key points
- [x] FastAPI health service
- [x] Supabase local configuration
- [x] Secure starter migration prepared
- [x] Automated web and Python checks
- [x] Starter and AI-learning migrations applied to the shared Supabase project
- [ ] Authentication flow
- [ ] Document upload flow
- [x] Content-analysis and Gemini quiz service endpoints
- [x] Protected Supabase persistence adapters for analyses and quizzes
- [x] Student content-analysis and quiz-generation test UI
- [x] Interactive quiz answering, scoring, feedback and retry
- [x] Temporary private PDF/DOCX upload and document listing
- [x] Forum foundation with posts, comments, upvotes and private attachments
- [x] Real-time one-to-one chat between study buddies
- [ ] Automatic document extraction-to-AI integration
