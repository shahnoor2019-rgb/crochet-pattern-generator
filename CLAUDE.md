# CLAUDE.md

## Project

Crochet Pattern Builder: users design an amigurumi from parts on a 2D canvas (with a live 3D preview) and get a full crochet pattern: rounds, stitch counts, materials, assembly notes and a row counter, sized for their yarn, hook and gauge. Designs and custom shapes can be saved to a personal library.

- `frontend/`: React 19 + TypeScript + Vite, Three.js via react-three-fiber/drei, Vitest.
- `backend/`: Spring Boot 4, Java 21, Maven. It runs the stitch-math engine (`/api/generate`), the size rules (`/api/limits`) and the saved library (`/api/library`, PostgreSQL via JPA).
- `docker-compose.yml`: local PostgreSQL 17 (db, user and password: `crochet`).

## Layout

- `backend/src/main/java/com/noor/backend/engine/`: pure stitch math, with no Spring. One class per `Shape` (`Sphere`, `Cone`, `CustomShape`, ...), plus `Stitches.change(from, to)`, which writes every inc/dec instruction, and `SizeRules`, the single source of the crochetable size limits.
- `backend/.../api/`: controllers and request/response records. `ShapeFactory` maps request parts to engine shapes.
- `backend/.../library/`: saved designs and shapes. Ownership goes through `OwnerResolver` (currently `AnonymousOwnerResolver`, via the `X-Owner-Id` header).
- `frontend/src/`: `Builder.tsx` (workspace), `Preview3D.tsx`, `assembly.ts` (overlaps and sewing steps), `yarn.ts`/`yarnData.ts` (yarn helper, gauge, materials), `designFile.ts` (save format and schema upgrades), `components/` (UI pieces), `*.test.ts` (Vitest).
- Config comes from environment variables with local defaults: `DATABASE_URL`/`DATABASE_USERNAME`/`DATABASE_PASSWORD`, `CORS_ALLOWED_ORIGINS` (read by `CorsConfig`, the only CORS setup: don't add `@CrossOrigin`) and `PORT` on the backend; `VITE_API_URL` (build time, read in `frontend/src/config.ts`) on the frontend. `DEPLOY.md` covers Neon + Render (`backend/Dockerfile`) + Vercel.
- The frontend is a PWA (`vite-plugin-pwa` in `vite.config.ts`; icons in `frontend/public/`). Crochet mode works offline because the pattern and progress live in localStorage, so keep it free of network calls.
- `frontend/src/limits.fixture.json` is shared by `LimitsFixtureTest` (Java) and `limits.test.ts`, so both sides compute the same limits. After changing `SizeRules`, regenerate it with `./mvnw test -Dtest=LimitsFixtureTest -Dlimits.update=true`.

## Run

```sh
docker compose up -d
cd backend && ./mvnw spring-boot:run        # :8080
cd frontend && npm install && npm run dev   # :5173
```

## Test (run these before saying a change is done)

```sh
cd backend && ./mvnw test -Dtest='*Test'          # needs Docker (Testcontainers); excludes BackendApplicationTests, which needs a live DB
cd frontend && npx tsc -b && npm test && npx vite build
```

CI (`.github/workflows/ci.yml`) runs the same on every push and PR.

## Conventions

- Keep the engine pure and unit-tested. Every new shape gets a `*Test` class that checks its stitch counts.
- Size rules live only in `SizeRules`. The frontend gets them from `/api/limits` instead of duplicating them.
- When the save format changes, bump `DESIGN_SCHEMA` / `SHAPE_SCHEMA` in `designFile.ts`, add an upgrade step, and raise the max version in `LibraryValidator`.
- Pattern text uses US crochet terms and abbreviations (`sc`, `inc`, `dec`, `Rnd`) in the style `(3 sc, inc) x6`.
- User-facing text is plain and friendly. Code comments explain *why*, in short sentences.
- TypeScript fails on unused locals and parameters. Use the existing hooks (`useProject`, `useStoredState`, ...) rather than adding state libraries.
- Sizes are in inches internally.
- Commit on `main` with short imperative subjects ("Add ...", "Limit ...").
