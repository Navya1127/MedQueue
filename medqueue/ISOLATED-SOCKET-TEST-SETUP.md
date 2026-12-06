# Phase 9: Isolated Socket.IO Test Setup

This guide prepares a local environment only. It does not create test users, appointments, or notifications. Do not proceed to record creation unless every preflight check below passes and the separate browser test is authorized.

## Configuration inspected

| Variable | Purpose | Test setup |
|---|---|---|
| `MONGO_URI` | Backend Atlas connection URI. [db.js](./server/config/db.js) selects database `medqueue`. | Required; supply the URI from the new test-only cluster in the backend PowerShell session. |
| `JWT_SECRET` | Signs and verifies API and Socket.IO authentication tokens. | Required; generate a temporary value for this session. |
| `DISABLE_REMINDER_SCHEDULER` | [appointmentReminderService.js](./server/services/appointmentReminderService.js) disables reminder polling when exactly `true`. | Set to `true`; the backend logs that it is intentionally disabled. |
| `PORT` | Backend HTTP port. | Set to `5000`. |
| `CLIENT_URL` | Express and Socket.IO CORS origin. | Set to `http://localhost:5173`. |
| `NODE_ENV` | Runtime mode and development socket logging. | Set to `development`. |
| `VITE_API_URL` | Frontend API base URL; Socket.IO derives its server URL from this value. | Set to `http://localhost:5000/api`. |

`PORT`, `CLIENT_URL`, and `NODE_ENV` have defaults, but set them explicitly for this run. The client also defaults `VITE_API_URL` to the value shown. Do not set `MEDQUEUE_RUN_ATLAS_INTEGRATION=1`; it is an opt-in test-runner flag, not needed to run the application. Do not run demo-user or hospital seed commands, and do not use demo accounts.

`DEMO_PATIENT_EMAIL`, `DEMO_PATIENT_PHONE`, `DEMO_PATIENT_PASSWORD`, `DEMO_DOCTOR_EMAIL`, `DEMO_DOCTOR_PHONE`, `DEMO_DOCTOR_PASSWORD`, `DEMO_ADMIN_EMAIL`, `DEMO_ADMIN_PHONE`, and `DEMO_ADMIN_PASSWORD` are optional seed configuration only. They are not required to run the application and must not be used for this test.

The backend loads the workspace-root `.env` in [server.js](./server/server.js), but dotenv does not replace environment variables already present in the process. The commands below set `MONGO_URI` in the backend window before startup, so the existing `.env` is neither edited nor used for this connection.

Socket.IO in [socketHandler.js](./server/socket/socketHandler.js) accepts a JWT in the handshake auth payload, verifies it with `JWT_SECRET`, checks that the account is active in MongoDB, and assigns private rooms from the verified account identity. CORS uses `CLIENT_URL`. The frontend API and socket URL use [api.js](./client/src/services/api.js) and [queueSocket.js](./client/src/services/queueSocket.js). The health endpoint reports connection state and database name, not the Atlas cluster host; verify the cluster host separately using the preflight below.

## 1. Create a dedicated test-only Atlas cluster

1. In Atlas, create a **new project and cluster exclusively for this test**. Do not create a database on, or reuse, the existing MedQueue cluster.
2. Create a database user with only the built-in `readWrite` role on the `medqueue` database. Do not grant project-owner, `atlasAdmin`, or other administrative roles.
3. Add only your current public IP to Network Access. Do not use `0.0.0.0/0`.
4. Copy the new cluster's SRV connection URI from Atlas and note its hostname separately. The hostname must belong to this newly created test cluster.
5. In Data Explorer, verify that the test cluster contains no application users, doctor profiles, appointments, or notifications. If it contains records or its identity is uncertain, stop.

The application selects the database name `medqueue` in `server/config/db.js`; the separate cluster hostname is what isolates this database from the existing cluster. Keep the URI and its database-user password private.

## 2. Backend PowerShell window and preflight

Open a **new PowerShell window**. The URI is entered through a hidden prompt and is never echoed by these commands. Enter the hostname from the new test cluster's Atlas page when prompted.

```powershell
Set-Location 'C:\Users\navya\OneDrive\Documents\csp_project\medqueue\server'

$expectedTestHost = (Read-Host 'Hostname of the new TEST cluster from Atlas').Trim().ToLowerInvariant()
$secureUri = Read-Host 'Paste the TEST-cluster MongoDB SRV URI (input hidden)' -AsSecureString
$ptr = [IntPtr]::Zero
try {
    $ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secureUri)
    $env:MONGO_URI = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr).Trim()
}
finally {
    if ($ptr -ne [IntPtr]::Zero) {
        [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    }
    Remove-Variable secureUri, ptr -ErrorAction SilentlyContinue
}

$uriHostMatch = [regex]::Match(
    $env:MONGO_URI,
    '^mongodb\+srv://[^@/]+@([^/?]+)',
    [System.Text.RegularExpressions.RegexOptions]::IgnoreCase
)
$actualTestHost = $uriHostMatch.Groups[1].Value.Trim().ToLowerInvariant()
$testHostMatches = $uriHostMatch.Success -and ($actualTestHost -eq $expectedTestHost)
if (-not $testHostMatches) {
    Remove-Item Env:\MONGO_URI -ErrorAction SilentlyContinue
    throw 'BLOCKED: the connection URI host does not match the new TEST cluster host.'
}

$secretBytes = New-Object byte[] 48
$rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
try {
    $rng.GetBytes($secretBytes)
    $env:JWT_SECRET = [Convert]::ToBase64String($secretBytes)
}
finally {
    $rng.Dispose()
    [Array]::Clear($secretBytes, 0, $secretBytes.Length)
    Remove-Variable secretBytes, rng -ErrorAction SilentlyContinue
}

$env:PORT = '5000'
$env:CLIENT_URL = 'http://localhost:5173'
$env:NODE_ENV = 'development'
$env:DISABLE_REMINDER_SCHEDULER = 'true'
$env:MEDQUEUE_RUN_ATLAS_INTEGRATION = '0'

$occupiedPorts = @(
    Get-NetTCPConnection -State Listen -LocalPort 5000, 5173 -ErrorAction SilentlyContinue
)
if ($occupiedPorts.Count -gt 0) {
    throw 'BLOCKED: port 5000 or 5173 is already in use. Identify the owner before proceeding.'
}

$preflight = [pscustomobject]@{
    TestClusterHostMatchesAtlas = $testHostMatches
    TestMongoUriPresent = -not [string]::IsNullOrWhiteSpace($env:MONGO_URI)
    TemporaryJwtSecretPresent = -not [string]::IsNullOrWhiteSpace($env:JWT_SECRET)
    ReminderSchedulerDisabled = $env:DISABLE_REMINDER_SCHEDULER -ceq 'true'
    AtlasIntegrationOptInOff = $env:MEDQUEUE_RUN_ATLAS_INTEGRATION -cne '1'
}
$preflight | Format-List
if (-not ($preflight.TestClusterHostMatchesAtlas -and
          $preflight.TestMongoUriPresent -and
          $preflight.TemporaryJwtSecretPresent -and
          $preflight.ReminderSchedulerDisabled -and
          $preflight.AtlasIntegrationOptInOff)) {
    throw 'BLOCKED: a backend safety preflight check failed.'
}
```

The preflight prints only boolean results, not the URI, hostname, database password, or JWT secret. Do not proceed if it fails. Before starting, also confirm in Atlas that the hostname belongs to the dedicated test project and that its application collections are empty.

Start the backend from this same window so it inherits the isolated URI and temporary JWT secret:

```powershell
npm run dev
```

Wait for both of these log messages:

- `[database] MongoDB connected successfully to database "medqueue".`
- `[reminders] Scheduler intentionally disabled by DISABLE_REMINDER_SCHEDULER=true.`

If the database connection fails, the scheduler-disabled message is absent, or a scheduler-started message appears, stop the backend with `Ctrl+C` and report **BLOCKED**. Do not create records.

## 3. Verify health and connection

In another PowerShell window, run:

```powershell
$health = Invoke-RestMethod -Uri 'http://localhost:5000/api/health' -TimeoutSec 10
if (-not $health.success -or $health.database -ne 'connected') {
    throw 'BLOCKED: API health does not confirm a connected database.'
}
$health | Select-Object success, database, environment | Format-List
```

Expected values are `success: True`, `database: connected`, and `environment: development`. This confirms database connectivity only; it does not identify the Atlas cluster. Cluster identity is established by matching the hidden URI's host against the separately noted test-cluster hostname and confirming that cluster in Atlas.

## 4. Start the frontend in a separate PowerShell window

```powershell
Set-Location 'C:\Users\navya\OneDrive\Documents\csp_project\medqueue\client'
$env:VITE_API_URL = 'http://localhost:5000/api'
npm run dev -- --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://localhost:5173` only after backend health is connected. Use newly created, temporary test accounts in separate browser profiles for any later authorized browser test; do not use existing or demo accounts.

## 5. Stop conditions and safe shutdown

Before any later test record is created, all of these must be true:

- Atlas confirms this is the dedicated test-only cluster, with no existing application records.
- The backend preflight confirms its URI host matches that cluster.
- Backend startup logs confirm the `medqueue` database connection and intentional scheduler disablement.
- The health endpoint reports `database: connected`.
- Only temporary test accounts will be used.

If any check fails or cannot be verified, stop and report **BLOCKED**. Do not substitute the existing Atlas cluster.

When finished, press `Ctrl+C` in the frontend and backend windows. In each window, clear only the test-session variables:

```powershell
@(
    'MONGO_URI',
    'JWT_SECRET',
    'DISABLE_REMINDER_SCHEDULER',
    'MEDQUEUE_RUN_ATLAS_INTEGRATION',
    'PORT',
    'CLIENT_URL',
    'NODE_ENV',
    'VITE_API_URL'
) | ForEach-Object {
    Remove-Item ("Env:\" + $_) -ErrorAction SilentlyContinue
}
```

Closing the PowerShell windows also discards their process environment. Do not modify the workspace-root `.env`.
