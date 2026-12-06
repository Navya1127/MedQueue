# MedQueue

MedQueue is a healthcare appointment and queue management platform for rural and semi-urban patients across Andhra Pradesh, India. It helps patients find hospitals, book OP appointments, receive digital tokens, track live queue status, and stay informed with updates and reminders.

## Project objectives

- Reduce patient waiting time in outpatient departments.
- Make hospital appointment booking simple and accessible.
- Help doctors and hospitals manage queue flow more efficiently.
- Provide fast access to digital records and notifications.
- Support a patient-first healthcare experience for underserved regions.

## Technology stack

### Frontend

- React.js
- Vite
- Tailwind CSS
- React Router DOM
- Axios
- React Context API
- Framer Motion
- Lucide React

### Backend

- Node.js
- Express.js
- MongoDB
- Mongoose
- JWT
- bcryptjs
- Socket.IO
- Multer

## Planned features

- Patient registration and login
- Hospital discovery and department browsing
- Doctor profile selection and OP booking
- Digital queue tokens
- Real-time live queue tracking
- Alerts for delays and emergencies
- Prescription and medical record access
- Admin and doctor dashboards
- Multi-language support

## Folder structure

```text
csp_project/
├── medqueue/
│   ├── client/
│   │   ├── src/
│   │   ├── public/
│   │   ├── package.json
│   │   ├── vite.config.js
│   │   └── tailwind.config.js
│   ├── server/
│   │   ├── config/
│   │   ├── controllers/
│   │   ├── middleware/
│   │   ├── models/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── socket/
│   │   ├── seeds/
│   │   ├── utils/
│   │   ├── server.js
│   │   └── package.json
│   └── README.md
├── .env.example
├── .gitignore
└── README.md
```

## Installation

```bash
cd medqueue/client
npm install

cd ../server
npm install
```

## Frontend start

```bash
cd medqueue/client
npm run dev -- --host 0.0.0.0
```

## Backend start

```bash
cd medqueue/server
npm run dev
```

## Environment configuration

Copy the example environment file and update the values.

```bash
cp .env.example .env
```

In Windows PowerShell, use `Copy-Item .env.example .env` instead. The `.env` file belongs in the workspace root (`csp_project/`), beside `.env.example`—not inside `medqueue/server/`.

Then configure the following values:

- `PORT`
- `MONGO_URI`
- `JWT_SECRET`
- `CLIENT_URL`
- `NODE_ENV`

For frontend builds, also provide `VITE_API_URL` to the client build environment (or in a client-side Vite env file such as `medqueue/client/.env.production`). Set it to the deployed API base URL ending in `/api`. Vite does not load the workspace-root `.env` for the client by default, and production builds now fail if `VITE_API_URL` is missing. Local frontend development continues to default to `http://localhost:5000/api`.

## MongoDB configuration

For MongoDB Atlas, paste the connection string into `MONGO_URI` in the workspace-root `.env` file. Replace the username, password, and cluster host placeholders from Atlas; do not paste credentials into frontend files or commit `.env`. The VS Code MongoDB extension connection is separate from the backend connection. The backend prints a success message only after Mongoose connects; if the URI is missing or the connection fails, database-backed routes return an unavailable response instead of claiming success.

## Phase 1 status

This phase includes the project foundation, visual identity, landing page, backend scaffolding, config setup, and build verification.
