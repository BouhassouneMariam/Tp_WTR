import express from "express";
import { api, handleApiError } from "./api";
import { initializeDatabase } from "./db";
import { resumeDeliveries } from "./orders";

const app = express();
const port = 3000;

app.use(express.static("public"));
app.use(express.json());
app.use(api);
app.use(handleApiError);

async function start() {
  await initializeDatabase();
  await resumeDeliveries();

  app.listen(port, "0.0.0.0", () => {
    console.log(`Serveur sur http://localhost:${port}`);
  });
}

start().catch((error: unknown) => {
  console.error(error);
  process.exitCode = 1;
});
