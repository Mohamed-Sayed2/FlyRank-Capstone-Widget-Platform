const app = require("./app");
const { port } = require("./config/env");

const server = app.listen(port, () => {
  console.log(`🚀 FlyRank API running on http://localhost:${port}`);
});

process.on("SIGTERM", () => {
  server.close(() => {
    console.log("Server closed");
    process.exit(0);
  });
});

process.on("SIGINT", () => {
  server.close(() => {
    console.log("Server closed");
    process.exit(0);
  });
});