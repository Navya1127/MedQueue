# MedQueue production deployment

The Render Blueprint is at the repository root in `render.yaml`. It defines a
Node web service for the API and a static site for the Vite client. Automatic
deploys are disabled. Do not sync the Blueprint until the unresolved database,
URL, region, and compute-plan decisions below are confirmed.

## Environment variable names

Set these in Render's environment-variable interface. Values and credentials
are intentionally not included here.

| Variable | Service | Purpose |
| --- | --- | --- |
| `MONGO_URI` | API | Atlas connection URI. The backend selects the `medqueue` database. Verify the cluster host before setting this. |
| `JWT_SECRET` | API | Secret used to sign and verify authentication tokens. Use a strong private value. |
| `CLIENT_URL` | API | Exact HTTPS origin allowed by Express CORS and Socket.IO CORS. Do not include a path or trailing slash. |
| `NODE_ENV` | API | Set by the Blueprint for production behavior. |
| `PORT` | API | Supplied by Render; the server binds to it. |
| `VITE_API_URL` | Client | HTTPS API base URL ending in `/api`; this is embedded in the public frontend build and must not contain secrets. |

`MONGO_URI`, `JWT_SECRET`, `CLIENT_URL`, and `VITE_API_URL` are marked for
manual configuration in Render. The Blueprint contains no credential or
production URL values. Configure the API's actual public origin as
`VITE_API_URL` and the client's actual public origin as `CLIENT_URL`.

## Before applying the Blueprint

1. Establish the correct Atlas cluster host. The previously checked URI host
   did not match the expected MedQueue-Test host. Do not change the MongoDB
   configuration until that target is verified.
2. Select a Render region near the Atlas cluster before creating the API
   service. Render's default region is Oregon and a service's region cannot be
   changed after creation.
3. Confirm the free-tier settings in `render.yaml`. The Blueprint sets
   `plan: free` for `medqueue-api` and uses Render's free static site runtime
   for `medqueue-client` (free web services spin down after inactivity, which
   pauses the in-process reminder worker until the service wakes).
4. Create the API service first, then configure the resulting frontend and API
   origins in Render. Both services use manual environment variables so no
   URLs are guessed here.
5. Confirm the API health check at `/api/health` reports a connected database.
   The endpoint deliberately returns an unhealthy status when MongoDB is
   disconnected.
6. Confirm the MongoDB deployment supports transactions. Booking, cancellation,
   and queue-status workflows rely on them.
7. Keep the API at one instance unless a shared rate-limit store and
   coordination for scheduled reminders are configured. Current rate-limit
   counters are process-local.
8. Use a dedicated test environment for live end-to-end testing. The opt-in
   Atlas integration test creates a synthetic admin and other fixtures, so it
   must not be run against production.

The frontend build rejects missing, non-HTTPS, or non-`/api` production API
URLs. The client API URL is public configuration, not a place for secrets.

## Production protections

The API uses Helmet's security headers, exact-origin credentialed CORS shared
by Express and Socket.IO, a general API limit of 1,200 requests per client IP
per 15 minutes, and a 20-request-per-15-minute limit for authentication write
endpoints. The health endpoint is excluded from the general request limit so
Render health checks continue to work.

In production, Express trusts one reverse-proxy hop for client IP handling.
The rate-limit store is in memory; it is not shared across instances. Keep one
API instance until a shared store is configured and reminder-worker behavior
is reviewed for scaling.

The static site sets content-type, framing, referrer, permissions, and HSTS
headers through Render. Do not put credentials in any `VITE_` variable; those
values are bundled into public client assets.
