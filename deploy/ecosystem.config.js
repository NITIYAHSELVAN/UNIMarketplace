// PM2 process list: keeps the API and chat server running and restarts them
// on crash or reboot. Used by setup-vm.sh (pm2 start deploy/ecosystem.config.js).
const path = require("path");
const root = path.resolve(__dirname, "..");

module.exports = {
  apps: [
    {
      name: "unimarket-api",
      cwd: path.join(root, "backend"), // reads config/.env relative to here
      script: "server.js",
      max_memory_restart: "300M",
    },
    {
      name: "unimarket-socket",
      cwd: path.join(root, "socket"), // reads ./.env relative to here
      script: "index.js",
      max_memory_restart: "150M",
    },
  ],
};
