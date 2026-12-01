import express from "express";
import { initializeDatabase } from "./db";

const app = express();
const port = 3000;

app.get("/", (_req, res) => {
  res.send("Suivi de commandes");
});

async function start() {
  await initializeDatabase();

  app.listen(port, "0.0.0.0", () => {
    console.log(`Serveur sur http://localhost:${port}`);
  });
}

start().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
