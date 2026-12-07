// API / socket addresses. Override at build time with REACT_APP_* variables
// (see frontend/.env.production). Defaults suit local development.
export const server = process.env.REACT_APP_API_URL ?? "http://localhost:8000/api/v2";

export const backend_url = process.env.REACT_APP_BACKEND_URL ?? "http://localhost:8000";

export const socket_url = process.env.REACT_APP_SOCKET_URL ?? "http://localhost:4000";
