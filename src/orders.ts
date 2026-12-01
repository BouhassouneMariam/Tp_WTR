import { readDatabase, updateDatabase } from "./db";
import type { Order, Status } from "./types";

const transitions: Record<Status, Status[]> = {
  preparing: ["shipped", "cancelled"],
  shipped: ["delivered"],
  delivered: [],
  cancelled: [],
};

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
  }
}

export function isOrderStatus(value: unknown): value is Status {
  return typeof value === "string" && Object.hasOwn(transitions, value);
}

function findOrder(orders: Order[], id: number): Order {
  const order = orders.find((item) => item.id === id);
  if (!order) {
    throw new ApiError(404, "Commande introuvable.");
  }
  return order;
}

export async function getOrder(id: number) {
  const { orders } = await readDatabase();
  return findOrder(orders, id);
}

export function createOrder(userId: number, productId: number, quantity: number) {
  return updateDatabase((data) => {
    if (!data.users.some((user) => user.id === userId)) {
      throw new ApiError(404, "Utilisateur introuvable.");
    }
    const product = data.products.find((item) => item.id === productId);
    if (!product) {
      throw new ApiError(404, "Produit introuvable.");
    }
    if (product.stock < quantity) {
      throw new ApiError(409, "Stock insuffisant.");
    }

    const order: Order = {
      id: data.orders.reduce((largestId, item) => Math.max(largestId, item.id), 0) + 1,
      userId,
      productId,
      quantity,
      status: "preparing",
      createdAt: new Date().toISOString(),
    };

    product.stock -= quantity;
    data.orders.push(order);
    return order;
  });
}

export async function changeOrderStatus(id: number, status: Status) {
  const { order, deliveryTime } = await updateDatabase((data) => {
    const order = findOrder(data.orders, id);
    if (!transitions[order.status].includes(status)) {
      throw new ApiError(409, "Changement de statut impossible.");
    }

    let deliveryTime: number | undefined;
    if (status === "shipped") {
      deliveryTime = Date.now() + 20_000;
      data.deliveryTimes ??= {};
      data.deliveryTimes[id] = deliveryTime;
    } else if (status === "delivered") {
      delete data.deliveryTimes?.[id];
    } else if (status === "cancelled") {
      const product = data.products.find((item) => item.id === order.productId);
      if (!product) {
        throw new Error("Produit de la commande introuvable.");
      }
      product.stock += order.quantity;
    }

    order.status = status;
    return { order, deliveryTime };
  });

  if (deliveryTime !== undefined) {
    scheduleDelivery(order.id, deliveryTime);
  }
  return order;
}

function scheduleDelivery(id: number, deliveryTime: number) {
  setTimeout(() => {
    changeOrderStatus(id, "delivered").catch((error: unknown) => {
      if (!(error instanceof ApiError) || error.status !== 409) {
        console.error(error);
      }
    });
  }, Math.max(0, deliveryTime - Date.now()));
}

export async function resumeDeliveries() {
  const { orders, deliveryTimes } = await readDatabase();
  for (const order of orders) {
    if (order.status === "shipped") {
      scheduleDelivery(order.id, deliveryTimes?.[order.id] ?? Date.now());
    }
  }
}
