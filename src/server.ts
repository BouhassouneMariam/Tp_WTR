import express from "express";

const app = express();
const port = 3000;

app.get("/", (_req, res) => {
  res.send("Suivi de commandes");
});

app.listen(port, "0.0.0.0", () => {
  console.log(`Serveur sur http://localhost:${port}`);
});
