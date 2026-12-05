# Crochet Pattern Builder

[![CI](https://github.com/shahnoor2019-rgb/crochet-pattern-generator/actions/workflows/ci.yml/badge.svg)](https://github.com/shahnoor2019-rgb/crochet-pattern-generator/actions/workflows/ci.yml)

**Design an amigurumi from shapes on a canvas and get a complete crochet pattern for it, with every round, stitch count and sewing step, sized for your yarn and hook.**

**Live demo:** _coming soon_

## Screenshots

| Builder (2D) | 3D preview |
|---|---|
| ![Builder canvas with a bear template](docs/screenshots/builder-2d.png) | ![3D preview with yarn textures](docs/screenshots/preview-3d.png) |
| **Pattern** | **Crochet mode** |
| ![Generated pattern with materials list](docs/screenshots/pattern-view.png) | ![Crochet mode with row counter](docs/screenshots/crochet-mode.png) |
| **My patterns** | |
| ![Saved designs library](docs/screenshots/my-patterns.png) | |

## Features

- **Visual builder.** Drag, resize, rotate, mirror and duplicate parts (spheres, ovals, cones, cylinders, limbs, ears, snouts, eyes and more) on a 2D canvas, with undo/redo and starter templates (Duck, Bear, Cat, Dog).
- **3D preview with yarn textures.** A live Three.js view of the design. Parts sit on the surface they're attached to, and the fiber textures change with the chosen yarn. Parts can be edited directly in 3D.
- **Stitch-math engine.** The Java backend turns each part's size and your gauge into rounds, with increases and decreases spaced evenly (`(3 sc, inc) x6`, `(7 sc, dec) x2, 1 sc`).
- **Overlap-aware assembly.** Where parts overlap, the app finds which edge is sunk into the bigger part and writes the sewing step in rounds and stitches, the way a human pattern would, instead of in angles.
- **Custom profile shapes.** Draw a side profile and it's spun into a 3D part. The engine converts the curve into rounds and smooths out slopes too steep to crochet.
- **Yarn and hook helper.** Pick a yarn weight (Craft Yarn Council standard) and fiber, and it suggests an amigurumi hook size and estimates gauge from it. You can also enter a measured gauge.
- **Materials list.** Yardage per color (estimated from each part's surface area), hook, safety eyes, stuffing and notions, plus a print view.
- **Project size.** Set the finished height and the whole design scales together (positions, sizes, depth), never below what your yarn can make. Templates load at a typical size for your yarn, and changing the yarn offers to rescale.
- **Size limits.** Parts snap to sizes that can actually be crocheted at your gauge (stitch counts in steps of 6 for parts worked in the round, a minimum number of rows). The backend and frontend share one set of rules.
- **Saved library.** Save designs and custom shapes to PostgreSQL, then search, filter, sort, rename, duplicate, and export or import them as `.crochet.json` files. The browser also autosaves and recovers unsaved work.
- **Row counter.** Crochet mode walks you through the pattern round by round and remembers your place.

## How the stitch math works

Crochet in the round has two numbers that matter: **stitches per inch** and **rounds per inch** (the gauge). Every shape is turned into a list of stitch counts, one per round. Then one function, `Stitches.change(from, to)`, writes the instruction for each step.

### Example: a 2-inch sphere at 5 sts and 5.5 rounds per inch

1. **Widest round.** The circumference is π × 2 in ≈ 6.28 in, and 6.28 × 5 sts/in ≈ 31.4 stitches. Rounds start from a 6-stitch magic ring and each increase round adds 6, so this rounds to **30 stitches**, reached in 30 / 6 = **5 increase rounds**.
2. **Height.** From pole to pole is half the circumference, π × 2 / 2 ≈ 3.14 in, and 3.14 × 5.5 rnds/in ≈ **17 rounds**.
3. **Split.** 5 rounds increasing, 4 decreasing (a mirror of the increases), and the remaining 17 − 5 − 4 = **8 rounds even**.

```
Rnd 1:      6 sc in magic ring     [6]
Rnd 2:      inc in each st         [12]
Rnd 3:      (1 sc, inc) x6         [18]
Rnd 4:      (2 sc, inc) x6         [24]
Rnd 5:      (3 sc, inc) x6         [30]
Rnd 6–13:   sc in each st around   [30]
Rnd 14:     (3 sc, dec) x6         [24]
Rnd 15:     (2 sc, dec) x6         [18]
Rnd 16:     (1 sc, dec) x6         [12]
Rnd 17:     dec x6                 [6]
```

**Spacing the changes.** To go from 24 to 30 stitches you need 6 increases over 24 stitches. That's one every 24 / 6 = 4 stitches: 3 plain sc and then an increase (which works into 1 stitch), giving `(3 sc, inc) x6`. A decrease works 2 stitches, so 30 → 24 is `(3 sc, dec) x6`. When it doesn't divide evenly, the extra stitches go at the end. For example, 28 → 23 is `(3 sc, dec) x5, 3 sc`.

### Custom profiles

A custom shape is a side outline (radius against height) that is spun around its center line.

1. The outline's length **along the curve** × rounds per inch gives the number of rounds.
2. For each round, the engine takes the radius at the wider of its two edges. That round's stitch count is the circumference there: `2π × r × sts per inch`.
3. **Smoothing.** A round can at most double (inc in every stitch) or halve (dec every pair) the one before. Steeper jumps are clamped, and the pattern warns about rounds smoothed to avoid ruffling or puckering.
4. A closed bottom gets extra decrease rounds until it's small enough to pull shut.
5. `Stitches.change` writes each step. For example, a round going from 16 to 19 stitches becomes `(4 sc, inc) x3, 1 sc`.

The code is in [`backend/src/main/java/com/noor/backend/engine/`](backend/src/main/java/com/noor/backend/engine/) (`Sphere.java`, `CustomShape.java`, `Stitches.java`, `SizeRules.java`), with unit tests for each shape.

## Tech stack

| Layer | Technology |
|---|---|
| Frontend | React 19, TypeScript, Vite, Three.js (react-three-fiber, drei), Vitest |
| Backend | Java 21, Spring Boot 4 (Web MVC, Data JPA, Validation), Maven |
| Database | PostgreSQL 17 (designs stored as `jsonb`, with indexed columns for searching) |
| Testing | JUnit 5, MockMvc, Testcontainers, Vitest |
| CI | GitHub Actions |

## Architecture

```mermaid
flowchart LR
    subgraph Browser
        UI["React frontend<br/>2D canvas · 3D preview · pattern view"]
        LS[("localStorage<br/>autosave · owner id")]
    end
    subgraph API["Spring Boot REST API"]
        GEN["/api/generate<br/>stitch-math engine"]
        LIM["/api/limits<br/>size rules"]
        LIB["/api/library<br/>designs and shapes"]
    end
    DB[("PostgreSQL")]

    UI -- JSON over HTTP --> GEN
    UI --> LIM
    UI --> LIB
    UI <--> LS
    LIB -- JPA --> DB
```

The pattern engine is stateless: it takes parts and a gauge, and returns rounds. Only the saved library touches the database.

## Folder structure

```
.
├── backend/                      Spring Boot API (Dockerfile for production)
│   └── src/
│       ├── main/java/com/noor/backend/
│       │   ├── engine/           Stitch math: one class per shape, Stitches, SizeRules, Gauge
│       │   ├── api/              /api/generate and /api/limits controllers, request/response records
│       │   └── library/          Saved designs and shapes: entities, services, validation, owner resolution
│       └── test/                 JUnit tests (engine, API, library with Testcontainers)
├── frontend/                     React app
│   └── src/
│       ├── components/           Top bar, canvas, inspector, pattern view, crochet mode, My patterns
│       ├── Builder.tsx           Design workspace
│       ├── Preview3D.tsx         Three.js preview
│       ├── assembly.ts           Where parts overlap and how they're sewn together
│       ├── yarn.ts, yarnData.ts  Yarn and hook helper, gauge estimates, materials
│       ├── designFile.ts         Save format, schema versions and upgrades
│       └── *.test.ts             Vitest unit tests
├── docs/screenshots/             README images
├── docker-compose.yml            Local PostgreSQL
├── DEPLOY.md                     Step-by-step deployment (Neon, Render, Vercel)
└── .github/workflows/ci.yml      CI
```

## Running locally

You need Java 21, Node 20.19+ (or 22.12+) and Docker.

```sh
# 1. Database: PostgreSQL 17 on localhost:5432 (db, user and password: crochet)
docker compose up -d

# 2. Backend: API on http://localhost:8080
cd backend && ./mvnw spring-boot:run

# 3. Frontend: app on http://localhost:5173
cd frontend && npm install && npm run dev
```

## Running the tests

```sh
# Backend (needs Docker: the library tests start a throwaway PostgreSQL)
cd backend && ./mvnw test -Dtest='*Test'

# Frontend: type check, unit tests, production build
cd frontend && npx tsc -b && npm test && npx vite build
```

CI runs the same commands on every push and pull request.

## Deploying

[DEPLOY.md](DEPLOY.md) walks through putting the app online step by step: the database on Neon, the backend on Render (from `backend/Dockerfile`) and the frontend on Vercel.

All configuration comes from environment variables. Their defaults match local development, so nothing needs setting to run locally:

| Variable | Used by | Default |
|---|---|---|
| `DATABASE_URL`, `DATABASE_USERNAME`, `DATABASE_PASSWORD` | backend | the `docker-compose.yml` database |
| `CORS_ALLOWED_ORIGINS` (comma-separated) | backend | `http://localhost:5173` |
| `PORT` | backend | `8080` |
| `VITE_API_URL` (read at build time) | frontend | `http://localhost:8080` |

The frontend is a PWA: it can be installed with "Add to Home Screen", and once a pattern is open, Crochet mode works offline.

## The library API

All under `/api/library`, with the owner in an `X-Owner-Id` header:

| | Designs | Shapes |
|---|---|---|
| List / search | `GET /designs?q=&tag=&minParts=&maxParts=&minHeight=&maxHeight=&yarnWeight=&sort=updated\|name\|created&page=&size=` | `GET /shapes?q=` |
| Create | `POST /designs` | `POST /shapes` |
| Get, update, delete | `GET` / `PUT` / `DELETE /designs/{id}` | `GET` / `PUT` / `DELETE /shapes/{id}` |
| Rename | `PATCH /designs/{id}/title` | `PATCH /shapes/{id}/title` |
| Duplicate | `POST /designs/{id}/duplicate` | `POST /shapes/{id}/duplicate` |

Saved data has a `schemaVersion`. When the format changes, bump `DESIGN_SCHEMA` / `SHAPE_SCHEMA` in `frontend/src/designFile.ts`, add an upgrade step there, and raise the newest version the backend accepts in `LibraryValidator`, so that older saves and files still open.

## Known limitations

- **No user accounts.** Saved items belong to an anonymous owner id that the browser generates and sends in a header. Your library is tied to one browser, and the id works like a bearer secret, so this is fine for local use but not for a public server. Accounts can be added without changing the library code: implement `OwnerResolver` (for example with Spring Security) in place of `AnonymousOwnerResolver`.
- **Offline is Crochet mode only.** The installed app opens offline and Crochet mode works from the saved pattern, but making patterns and the library need the backend.
- **Single crochet in the round only.** Parts are worked in sc. There are no colorwork charts, and no other stitch types (hdc, dc, bobbles).
- **Estimates.** Gauge from the yarn helper and yardage are estimates. A swatch gives exact numbers.
- **Schema by Hibernate.** Tables are created with `ddl-auto=update` instead of versioned migrations.

## Future plans

- User accounts (Spring Security + OAuth) and sharing designs by link
- Flyway migrations instead of `ddl-auto=update`
- Color changes within a part, and more stitch types
- PDF export of the pattern
- Code-splitting the 3D bundle for a faster first load
