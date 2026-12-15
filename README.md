# CodeIT

CodeIT is a self-paced learning platform for Java, Python and C#. The approved architecture and delivery decisions are documented in [ARCHITECTURE_DELIVERY_PLAN.md](./ARCHITECTURE_DELIVERY_PLAN.md).

## Project status

The project includes a React/Vite client, a Next.js API on Node.js, MySQL/TypeORM, registration/login, versioned lessons, classroom management, multiple-choice quizzes, and challenge tracks in Java, Python, and C#. Each language has 28 guided lessons and 33 activities with independent completion progress. Teachers can assign published challenges in any supported language. First-time lesson, quiz, and challenge completions award 5 points in an idempotent ledger. The local interpreter evaluates bounded educational subsets for all three languages; it does not invoke a compiler or run arbitrary programs.

Choose Discover, Understand, Explore, Check yourself or Practice to jump between lesson steps. View all switches to the continuous reader. Reading position is local to the student, lesson and published version. Ungraded checks are optional. Seven badges per language come from existing completions of built-in activities and award no additional EXP. Instructor content remains separate from these milestone counts.

## Curriculum coverage

Each language has 10 foundation lessons and 18 college lessons. Every lesson includes three optional questions. In Practice, students can open a lesson reference without leaving their work. Reading positions persist per student and published version. Browser tab storage keeps unfinished code and simulation configurations when available.

| Subject | Lesson numbers | Coding activities | Simulations | Final project |
|---|---|---|---|---|
| Foundations | 1–10 | 1–15 | — | Inventory Management System |
| CC2 · Decisions, validation and tests | 11–12 | 16–17 | — | Retail Checkout System |
| CC3 · Refactoring, storage and reporting | 13–15 | 18, 20 | 19 | Employee Payroll Report |
| PF101 · Objects, inheritance and events | 16–18 | 21 | 22–23 | Library Borrowing Application |
| CC4 · Structures, traversal and search | 19–22 | 24–25, 27 | 26 | Customer Support Queue |
| IM101 · Keys, normalization and SQL | 23–25 | — | 28–30 | Online Store Database |
| IPT101 · Interoperability, APIs and recovery | 26–28 | 31 | 32–33 | Integrated Ordering System |

The versioned [catalog](./server/src/learning/college-v1/index.ts) maps lesson IDs to activity IDs through `registry` and `taskRegistry`. Use those IDs for links. Display numbers can differ from database order on customized installations.

The simulation API uses `GET /challenges/:id/simulation` for public fields, a starting configuration and one example. Send an ordered array of field values in `{ "values": [...] }` to `POST /challenges/:id/simulation/run` for the sample or `POST /challenges/:id/simulation/submissions` for all scenarios. Only a fully passing submission can award the existing 5 EXP once. No simulation requires an external service, an AI review or direct SQL execution. The reporting exercise supports one inner join between customers and orders, equality filters on status and month, grouping by customer ID and SUM of amounts. Results are compared in customer ID order. Illustrative API and GUI snippets are for reading.

Run `npm --workspace server run test:fundamentals` and `npm --workspace server run test:college` to check example outputs, incomplete starters, reference solutions, simulation rules and grading behavior.

Back up existing deployments. Build before running `npm run db:migrate` and restart the API after the migration. CollegeCurriculum adds modules and activities and records the existing all-lessons level bonus before the catalog expands. Learners retain their previous rewards and foundation badges. This migration is forward-only because assignments and completions may refer to published activities.

Run sample compares the public example. Interactive run accepts student input. Only Submit solution records a completion, after all public and hidden checks pass. Output comparison normalizes CRLF and trims trailing whitespace while preserving internal formatting. Hidden results are reported as counts. The tutor's advisory 100-point score includes proportional correctness (50), readability (15), maintainability (15), efficiency (10) and robustness (10). A missing review does not affect EXP.

The interpreter supports the course examples, including simple functions or static methods, one-dimensional arrays or lists, indexing and bounded loops. It is a teaching subset. Keep calls within 32 levels, collections within 10,000 elements, and output within 20,000 characters. It cannot run general language projects or arbitrary packages.

## Requirements

- Node.js 24 LTS and npm
- MySQL 8

## Local setup

1. Create a MySQL database and a least-privilege application user. Copy `server/.env.example` to `server/.env` and set database credentials, a random JWT secret, and a separate random `JAVA_RUNNER_TOKEN` (both at least 32 characters). `LESSON_UPLOAD_DIR` sets the private directory used for lesson PDFs; the default is `server/uploads/lesson-submissions`.
2. Install dependencies from the repository root with `npm install`.
3. Build the workspaces with `npm run build` so the API and migration CLI are available.
4. Apply the reviewed migration with `npm run db:migrate`.
5. Start the client, API, and local interpreter with `npm run dev`.

After migrations, create local-only Student, Teacher, and Administrator demo accounts with `npm --workspace server run seed:demo`. It prints a separate random password for each newly created account once; save the output securely. The seed command refuses to run in production and stores only Argon2id password hashes.

The client is served at `http://localhost:5173`; the versioned API is at `http://localhost:3000/api/v1`. Health check: `GET /api/v1/health`.

For a production build, run `npm run build`, then start the API with `npm --workspace server start` and the existing runner with `npm --workspace server run start:runner`. Keep `NODE_ENV=production` in the deployment environment and serve the Vite output separately. Reuse the existing API origin, environment settings, MySQL connection, and persistent lesson upload directory. The checked-in portable Windows ZIP is a historical release.

Implemented API slices include authentication, Administrator role/account and curriculum management, learner lesson catalog/detail/completion/progress, language-filtered challenge lists and submissions, teacher/student classroom routes, and classroom quiz routes. Challenge code runs in a local-only interpreter. Java, Python, and C# support the limited syntax used by their included exercises; unsupported syntax appears as an interpreter message.

### Weekly practice

My Learning shows a three-day practice goal for the Monday–Sunday week in Asia/Manila. A first completion of a lesson, first passing challenge, or submitted classroom quiz counts toward one practice day. Students can see their current milestone and get a link to the next activity. Progress uses existing completion records and carries no additional XP.

Run `npm --workspace server run test:weekly-practice` to check the week boundary, access controls, and report calculations. To compare practice engagement before and after rollout, use the server's read-only report with two completed Monday dates, baseline first. For example, `npm --workspace server run report:weekly-practice -- 2026-11-23 2026-11-30`. The report includes the share of active students who practiced on a second day and the share who reached three days.

### Initial administrator

After applying migrations, run `npm --workspace server run bootstrap:admin` once with `ADMIN_EMAIL`, `ADMIN_DISPLAY_NAME`, and a unique `ADMIN_PASSWORD` of at least 16 characters supplied through the deployment environment. Remove the bootstrap password from the environment immediately afterward. The command refuses to create a second administrator. There is no public administrator registration.

To create an additional Admin account after migrations, run `npm --workspace server run create:admin` with `ADMIN_EMAIL`, `ADMIN_DISPLAY_NAME`, and `ADMIN_PASSWORD` set in the server environment. The password must be 16–128 characters and is stored as an Argon2id hash. Remove the password from the environment after the command completes. This command creates an `Admin` account; it does not create another Super Admin.

- **Admin** can search student and teacher accounts, switch between the Student and Teacher roles, activate or deactivate those accounts, and review teacher-role requests through the accounts API.
- **Super Admin** has all Admin permissions, can view administrator accounts and activate or deactivate Admin accounts, and controls lesson review and curriculum publishing. The Super Admin account is provisioned through the bootstrap command and is protected from dashboard role or status changes.

## Security notes

- Passwords use Argon2id. Refresh tokens are held in an HttpOnly, SameSite=Lax cookie and only their SHA-256 hashes are persisted. Access tokens remain in client memory.
- The API does not interpret submissions itself. Local challenge checks go to a separate, localhost-only interpreter process that parses bounded Java, Python, or C# subsets without launching a shell, compiler, or user-controlled process. No Docker or language runtime installation is needed for local learning exercises. Do not expand this to arbitrary-language execution or production workloads without an OS/container sandbox.
- Login and registration each allow five requests per minute per client IP. The default is 60 requests per minute per endpoint and client IP, with overrides for individual endpoints. Counters are process-local. Set `TRUST_PROXY_HOPS` to the number of trusted reverse-proxy hops so client IP limits are accurate.
- Email verification and self-service recovery are not implemented; email is not proof of identity for account recovery.
- TypeORM schema synchronization is disabled. Database changes must be made through reviewed migrations.
- Lesson PDFs are limited to 10 MiB, validated before storage, and served through authenticated routes. Back up `LESSON_UPLOAD_DIR` alongside the database; the stored PDFs are not tracked in Git.
- The initial dependency audit reported 18 advisories (15 high, 3 moderate). The available automated fixes required major top-level version changes, so they were not forced; review and resolve these advisories before production deployment.

### CodeIT Support and Coding Tutor

Set `GEMINI_API_KEY` in the server environment. `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite`, which is also the fallback for an unavailable configured model. Restart the API after changing the environment.

CodeIT Support answers questions using an approved help catalog filtered by the signed-in user's current role. Gemini selects eligible help topics, and the server supplies the reply and page links. Support handles product questions and declines action requests and requests for individual records.

Get a hint shows an authored suggestion locally. Sample runs, interactive runs and submissions do not contact Gemini. Student questions send the current code to Gemini, and an explicitly requested review uses the most recent submitted snapshot. Scores are available on request after submission. It uses the published challenge statement, the submitted source, bounded follow-up context, and aggregate check results. The runner supplies the correctness result. Gemini reviews readability, maintainability, efficiency, and robustness. Grading continues to determine completion and points.

Run `npm --workspace server run test:assistants` for the role, response validation, and rubric regression checks. These tests use local fixtures in place of Gemini.

