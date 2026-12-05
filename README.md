# Crochet Pattern Builder

Design an amigurumi from parts on a canvas (2D and 3D), and get a full crochet pattern for it:
rounds, stitch counts, materials and assembly notes, sized for your yarn and hook.

- `frontend/`: React 19 + TypeScript + Vite
- `backend/`: Spring Boot 4 (Java 21). It writes the patterns, checks part sizes and keeps the saved library in PostgreSQL.

## Running it

```sh
docker compose up -d                 # PostgreSQL 17 on localhost:5432 (db, user and password: crochet)
cd backend && ./mvnw spring-boot:run # API on http://localhost:8080
cd frontend && npm install && npm run dev   # app on http://localhost:5173
```

## Tests

```sh
cd backend && ./mvnw test -Dtest='*Test'   # needs Docker: the library tests start a throwaway PostgreSQL
cd frontend && npx tsc -b && npx vitest run
```

## Saving and the library

- **Save** (top bar, or Cmd/Ctrl+S) keeps the whole project in **My patterns**: its name, description and
  tags, every part (custom shapes, depth, tilt, colors, per-part yarn), the project size, the yarn, hook and
  gauge settings, the generated pattern and the row counter. The first save asks for a name, description
  and tags. Next to the project name, the top bar shows "Saved ✓", "Unsaved changes" or "Not saved yet".
- **My patterns** (top bar) lists saved designs as cards with a picture, and has search (name,
  description, tags), filters (number of parts, finished size, yarn weight) and sorting.
  From a card you can open, rename, duplicate, export or delete a design.
- **My shapes** (a tab in the parts library) holds custom shapes saved from the shape editor or the
  inspector. You can add them to any design, and edit, rename, export or delete them.
- **Export / Import**: a design or a shape downloads as a `.crochet.json` file, for backups or sharing.
  Import a design on My patterns and a shape under My shapes. Broken files get a friendly error.
- The browser still autosaves everything as you work. If the app was closed with unsaved changes, it
  offers to keep them (or to go back to the saved version) the next time it opens.

Saved data has a `schemaVersion`. When the format changes, bump `DESIGN_SCHEMA` / `SHAPE_SCHEMA` in
`frontend/src/designFile.ts` and add an upgrade step there (and raise the newest version the backend
accepts, in `LibraryValidator`), so that older saves and files still open.

### The API

All under `/api/library`, with the owner in an `X-Owner-Id` header:

| | Designs | Shapes |
|---|---|---|
| List / search | `GET /designs?q=&tag=&minParts=&maxParts=&minHeight=&maxHeight=&yarnWeight=&sort=updated\|name\|created&page=&size=` | `GET /shapes?q=` |
| Create | `POST /designs` | `POST /shapes` |
| Get, update, delete | `GET` / `PUT` / `DELETE /designs/{id}` | `GET` / `PUT` / `DELETE /shapes/{id}` |
| Rename | `PATCH /designs/{id}/title` | `PATCH /shapes/{id}/title` |
| Duplicate | `POST /designs/{id}/duplicate` | `POST /shapes/{id}/duplicate` |

The design or shape is stored as JSON (a `jsonb` column), next to separate columns for the title,
description, tags, part count, finished height, yarn weight, dates and thumbnail, so searching
doesn't have to read the JSON. Inputs are validated. Sizes are limited in `application.properties`
(`library.*`): the design data, the thumbnail, the request body and the number of items per owner.

### Limitation: there are no accounts yet

Saved items belong to an **anonymous owner id**, which is not a login. The browser makes a random id
the first time (`localStorage` key `crochet.v2.ownerId`) and sends it with every request. The backend
only returns or changes items saved under that id. This means:

- Your library is tied to that browser. Another browser or device, a private window, or clearing
  site data starts an empty library (the old one is still on the server, but nothing can reach it).
  Use Export / Import to move designs between browsers.
- The id is a bearer secret, not proof of identity. Anyone who learns it can read and change that
  library. That is fine for a personal or local setup, but not for a public server.

Real accounts can replace this without touching the library code: implement `OwnerResolver`
(`backend/.../library/OwnerResolver.java`) to return the signed-in user's id, for example from
Spring Security, instead of `AnonymousOwnerResolver`'s header. Then have the frontend stop sending
the header (`frontend/src/libraryApi.ts`).
