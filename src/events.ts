import type { Response } from "express";
import type { Order, Product } from "./types";

type OrderEvent = "order-created" | "order-status" | "order-cancelled";
type EventName = OrderEvent | "stock-changed";

const subscribers = new Map<Response, number | undefined>();

function formatEvent(event: EventName, data: Order | Product) {
  return `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
}

function isTerminalOrder(order: Order) {
  return order.status === "delivered" || order.status === "cancelled";
}

export function subscribe(res: Response, order?: Order) {
  if (res.destroyed) {
    return;
  }
  if (order && isTerminalOrder(order)) {
    res.status(204).end();
    return;
  }

  subscribers.set(res, order?.id);
  const heartbeat = setInterval(() => {
    if (!res.destroyed && !res.writableEnded) {
      res.write(": keep-alive\n\n");
    }
  }, 15_000);
  res.once("close", () => {
    clearInterval(heartbeat);
    subscribers.delete(res);
  });
  res.writeHead(200, {
    "Content-Type": "text/event-stream",
    "Cache-Control": "no-cache",
    Connection: "keep-alive",
    "X-Accel-Buffering": "no",
  });
  res.flushHeaders();
  res.write("retry: 5000\n\n");

  if (order) {
    res.write(formatEvent("order-status", order));
  }
}

function broadcast(event: EventName, data: Order | Product, orderId?: number, closeOrderStream = false) {
  const message = formatEvent(event, data);
  for (const [res, subscribedOrderId] of subscribers) {
    const acceptsEvent = subscribedOrderId === undefined || subscribedOrderId === orderId;
    if (!acceptsEvent || res.destroyed || res.writableEnded) {
      continue;
    }

    if (closeOrderStream && subscribedOrderId !== undefined) {
      res.end(message);
    } else {
      res.write(message);
    }
  }
}

export function publishOrder(event: OrderEvent, order: Order) {
  broadcast(event, order, order.id, isTerminalOrder(order));
}

export function publishStock(product: Product) {
  broadcast("stock-changed", product);
}
