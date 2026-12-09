# Perfume Challenge API

Express API with MongoDB for campaign supporter counts. The existing Next.js app runs separately on port 3002.

## Setup

1. Install Node.js 20 or newer and start a local MongoDB server (or use a MongoDB Atlas URI).
2. Run `npm install` inside `backend`.
3. Copy `.env.example` to `.env` and set `MONGODB_URI` and a long, private `ADMIN_API_KEY`.
4. Run `npm run dev` to use Node's watch mode, or `npm start` to run with nodemon.

The API starts on port 4000 by default. `CLIENT_ORIGIN` controls which browser origin can read it. Never expose `ADMIN_API_KEY` in frontend code.

## Routes

| Method | Path | Purpose |
| --- | --- | --- |
| GET | `/api/health` | Server health |
| GET | `/api/campaign/stats` | Total supporters and top three units |
| POST | `/api/campaign/supporters` | Record one supporter; requires `x-api-key` header |
| GET | `/api/campaign/supporters` | List the latest 100 entries; requires `x-api-key` header |
| DELETE | `/api/campaign/supporters/:id` | Remove an entry; requires `x-api-key` header |
| GET | `/api/campaign/units` | List units, supporter counts, and `iswingcommittee`; requires `x-api-key` header |
| POST | `/api/campaign/units` | Add a unit with `{ "name": "WARD 04", "iswingcommittee": true, "quota": 50 }`; requires `x-api-key` header |
| PATCH | `/api/campaign/units/:name` | Edit a unit's name, wing status, and quota with `{ "name": "WARD 05", "iswingcommittee": false, "quota": 60 }`; requires `x-api-key` header |
| POST | `/api/campaign/units/support-count` | Adjust a unit's manual count with `{ "name": "WARD 04", "count": 25 }` or a negative count to correct it; requires `x-api-key` header |

Example request:

```sh
curl -X POST http://localhost:4000/api/campaign/supporters \
  -H "Content-Type: application/json" \
  -H "x-api-key: YOUR_ADMIN_API_KEY" \
  -d '{"unit":"WARD 01"}'
```

The stats response has the shape `{ "acceptedCount": 1, "topUnits": [{ "name": "WARD 01", "count": 1 }], "lastUpdatedAt": "2026-12-07T10:30:00.000Z" }`. Counts include individual supporter records and the unit's added support count. `lastUpdatedAt` records the latest count change and is `null` when no update time is known. For existing data without a recorded change, the API uses the latest unit or supporter timestamp as a best-effort starting value. The frontend reads these live totals and its admin page uses the protected routes.
An adjustment must be a nonzero whole number no greater than 10000 in magnitude. Subtraction cannot exceed that unit's manually added count; individual supporter records can be removed separately.
Existing units without `iswingcommittee` are treated as `false`. Renaming a unit also updates its supporter records so its count follows the new name.
Quota is an optional positive whole-number target. Send `null` to remove a quota; older units without one return `null`.

## Structure

`src/config` holds environment and database setup, `src/models` holds MongoDB schemas, `src/controllers` handles requests, `src/routes` defines API paths, and `src/middleware` contains shared request handling.
