import { defineRailway, project, service } from "railway/iac";

export default defineRailway(() => {
  const api = service("medqueue-api", {
    build: "npm ci",
    start: "npm start",
    healthcheck: "/api/health",
    replicas: 1,
    env: {
      NODE_ENV: "production",
    },
  });

  const client = service("medqueue-client", {
    build: "npm ci && npm run build",
    start: "npm start -- --listen tcp://0.0.0.0:$PORT",
    replicas: 1,
  });

  return project("medqueue", {
    resources: [api, client],
  });
});
