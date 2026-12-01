import { Router } from "express";
import type { ErrorRequestHandler } from "express";
import { readDatabase } from "./db";
import { subscribe } from "./events";
import { ApiError, changeOrderStatus, createOrder, getOrder, isOrderStatus } from "./orders";

export const api = Router();

function isPositiveInteger(value: unknown): value is number {
  return typeof value === "number" && Number.isSafeInteger(value) && value > 0;
}

function readOrderId(param: string) {
  const id = Number(param);
  if (!/^\d+$/.test(param) || !isPositiveInteger(id)) {
    throw new ApiError(400, "Identifiant de commande invalide.");
  }
  return id;
}

function readBody(value: unknown): Record<string, unknown> {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    throw new ApiError(400, "Un objet JSON est attendu.");
  }
  return value as Record<string, unknown>;
}

api.get("/events", (_req, res) => {
  subscribe(res);
});

api.get("/orders/:id/events", async (req, res) => {
  const order = await getOrder(readOrderId(req.params.id));
  subscribe(res, order);
});

api.get("/users", async (_req, res) => {
  const { users } = await readDatabase();
  res.json(users);
});

api.get("/products", async (_req, res) => {
  const { products } = await readDatabase();
  res.json(products);
});

api.get("/orders", async (_req, res) => {
  const { orders } = await readDatabase();
  res.json(orders);
});

api.get("/orders/:id", async (req, res) => {
  res.json(await getOrder(readOrderId(req.params.id)));
});

api.post("/orders", async (req, res) => {
  const { userId, productId, quantity } = readBody(req.body);
  if (!isPositiveInteger(userId) || !isPositiveInteger(productId) || !isPositiveInteger(quantity)) {
    throw new ApiError(400, "userId, productId et quantity doivent être des entiers positifs.");
  }

  const order = await createOrder(userId, productId, quantity);
  res.location("/orders/" + order.id).status(201).json(order);
});

api.patch("/orders/:id/status", async (req, res) => {
  const id = readOrderId(req.params.id);
  const { status } = readBody(req.body);
  if (!isOrderStatus(status)) {
    throw new ApiError(400, "Statut de commande invalide.");
  }

  res.json(await changeOrderStatus(id, status));
});

export const handleApiError: ErrorRequestHandler = (error: unknown, _req, res, next) => {
  if (res.headersSent) {
    next(error);
    return;
  }
  if (error instanceof ApiError) {
    res.status(error.status).json({ error: error.message });
    return;
  }
  if (error instanceof Error && "status" in error && typeof error.status === "number"
      && [400, 413, 415].includes(error.status)) {
    res.status(error.status).json({ error: "Corps de requête invalide." });
    return;
  }

  console.error(error);
  res.status(500).json({ error: "Erreur interne du serveur." });
};
