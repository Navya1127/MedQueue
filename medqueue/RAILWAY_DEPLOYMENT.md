# MedQueue on Railway

Railway can deploy this repository as two services from one repository. The
project-level IaC definition is at `.railway/railway.ts`. It specifies build
and start commands, a backend health check, and one replica per service. It
does not define a MongoDB resource; the backend continues to use MongoDB Atlas.
This uses Railway's current Infrastructure as Code format, not the deprecated
`railway.json` / `railway.toml` Config-as-Code format.

## Connect the services

The local Git repository currently has no configured GitHub origin, so the IaC
file intentionally does not invent a repository source. Before applying the
configuration:

1. Create or select a Railway project and environment.
2. Create/connect two services to the same Git repository.
3. Set the API service root directory to `/medqueue/server`.
4. Set the client service root directory to `/medqueue/client`.
5. Install the Railway CLI using Railway's documented method. Install the IaC
   SDK in the repository root with `npm install --save-dev railway`.
6. Log in and link the local repository to the intended Railway project and
   environment, then run `railway config plan`.
7. Review the plan before any `railway config apply`. Applying IaC can create or
   change Railway services; this project has not been linked, planned, or
   applied by this preparation.

The service roots are isolated: the root `csp_project/.env` file is not part
of either service deployment. Configure variables in Railway's service
settings instead. Do not copy `.env` files into either service.

## Service settings

The IaC file supplies these commands:

| Service | Root directory | Build command | Start command |
| --- | --- | --- | --- |
| `medqueue-api` | `/medqueue/server` | `npm ci` | `npm start` |
| `medqueue-client` | `/medqueue/client` | `npm ci && npm run build` | `npm start -- --listen tcp://0.0.0.0:$PORT` |

The backend already listens on `process.env.PORT` and binds to `0.0.0.0`.
Railway supplies `PORT`; do not hardcode a production port. The client build
requires `VITE_API_URL` at build time. Its Vite configuration rejects missing,
non-HTTPS, or non-`/api` API URLs. The client production start script uses the
`serve` static server; `-s` enables SPA fallback to `index.html` for React
Router routes. Railway appends the assigned port and explicit `0.0.0.0`
listener. Vite preview remains available only as a developer convenience.

## Environment variable names

Set values only in Railway's service variables. This document contains no
secret values or production URLs.

| Variable | Service | Notes |
| --- | --- | --- |
| `MONGO_URI` | API | Atlas URI. The backend explicitly selects database `medqueue`; verify the intended cluster host before setting it. |
| `JWT_SECRET` | API | Private signing secret. |
| `CLIENT_URL` | API | Exact HTTPS origin of the deployed client; no path or trailing slash. Express and Socket.IO share this configured origin. |
| `NODE_ENV` | API | Set to `production` by the IaC definition. |
| `PORT` | API and client | Supplied by Railway. The API reads it; the client start command uses it. |
| `VITE_API_URL` | Client | Public HTTPS API base URL ending in `/api`; available during the client build and embedded in its assets. Never put secrets in `VITE_` variables. |

Generate the Railway public domains, then set `VITE_API_URL` to the API's
HTTPS origin plus `/api`, and `CLIENT_URL` to the client's HTTPS origin. These
origins are not known yet and are intentionally not invented here. The
frontend's Socket.IO client derives the API origin by removing `/api`, while
the backend uses the same validated `CLIENT_URL` for Express and Socket.IO.

## Checks and blockers

- `/api/health` reports unhealthy while MongoDB is disconnected. Railway's
  health check will not pass until Atlas connectivity is configured.
- The previous sanitized check reported a hostname mismatch, but the current
  effective `MONGO_URI` has not been verified. Do not change the Atlas URI
  until the correct target is confirmed.
- Booking and queue workflows use transactions; the Atlas deployment must
  support them.
- Keep the API at one replica. The reminder scheduler and rate-limit counters
  are process-local and are not coordinated across replicas.
- Do not run the Atlas integration test against production; it connects to
  MongoDB and creates fixtures.
- No Railway connection, IaC plan/apply, deployment, or database operation was
  performed for this preparation.
