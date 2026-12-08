# CodeIT

CodeIT is a Java fundamentals learning platform. The approved architecture and delivery decisions are documented in [ARCHITECTURE_DELIVERY_PLAN.md](./ARCHITECTURE_DELIVERY_PLAN.md).

## Project status

The project includes a React/Vite client, a Next.js API on Node.js, MySQL/TypeORM, registration/login, versioned lessons, classroom management, multiple-choice quizzes, and challenge tracks in Java, Python, and C#. Each language has five matching challenges and independent completion progress. Teachers can assign published challenges in any supported language. First-time lesson, quiz, and challenge completions award 5 points in an idempotent ledger. The local interpreter evaluates bounded educational subsets for all three languages; it does not invoke a compiler or run arbitrary programs.

The migrations seed six lessons each for Java, Python, and C# Foundations, plus five challenge statements per supported language with examples and server-side hidden test data.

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

For a production build, run `npm run build`, then start the API with `npm --workspace server start` and the existing runner with `npm --workspace server run start:runner`. Keep `NODE_ENV=production` in the deployment environment and serve the Vite output separately. Reuse the existing API origin, environment settings, MySQL connection, and persistent lesson upload directory. This framework change requires no database migration. The checked-in portable Windows ZIP is a historical release.

Implemented API slices include authentication, Administrator role/account and curriculum management, learner lesson catalog/detail/completion/progress, language-filtered challenge lists and submissions, teacher/student classroom routes, and classroom quiz routes. Challenge code runs in a local-only interpreter. Java, Python, and C# support the limited syntax used by their included exercises; unsupported syntax appears as an interpreter message.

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

### Gemini grounded support chat

The authenticated support chat uses Google's Gemini `generateContent` API. Set `GEMINI_API_KEY` in the server environment; `GEMINI_MODEL` defaults to `gemini-3.5-flash-lite` and may be overridden. If the configured model is temporarily rate-limited or unavailable, the server retries with `gemini-3.5-flash-lite`. The API sends the user's current question and a small set of retrieved published lesson/challenge passages or built-in CodeIT help articles. It does not send account details or enable web search. Missing configuration or provider errors are shown in the chat. Gemini API usage is subject to Google's current terms and pricing. Restart the API after changing its environment.

Challenge pages also use the configured Gemini model for code review and learner questions. After a run or submission, the coach receives the published challenge statement, current source code, recent terminal output (up to 10,000 characters), and a bounded conversation history. It cannot access the operating-system shell or hidden test cases. Reviews provide practice feedback on correctness, readability, maintainability, efficiency, and robustness; only challenge grading determines completion and points.

