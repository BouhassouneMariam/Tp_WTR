import { Config, JsonDB } from "node-json-db";
import type { Order, Product, User } from "./types";

type Database = {
  users: User[];
  products: Product[];
  orders: Order[];
};

const initialData: Database = {
  users: [
    { id: 1, name: "Alice Martin", username: "alice", email: "alice@example.com" },
    { id: 2, name: "Samir Bernard", username: "samir", email: "samir@example.com" },
  ],
  products: [
    { id: 1, name: "Clavier", stock: 10 },
    { id: 2, name: "Souris", stock: 8 },
    { id: 3, name: "Casque", stock: 5 },
  ],
  orders: [],
};

export const db = new JsonDB(new Config("data/db.json", true, true));

export async function initializeDatabase() {
  const data = await db.getObject<Partial<Database>>("/");
  if (data.users && data.products && data.orders) {
    return;
  }

  await db.push("/", { ...initialData, ...data });
}
