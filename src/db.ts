import { rename } from "node:fs/promises";
import { ConfigWithAdapter, FileAdapter, JsonAdapter, JsonDB } from "node-json-db";
import type { Order, Product, User } from "./types";

type Database = {
  users: User[];
  products: Product[];
  orders: Order[];
  deliveryTimes?: Record<number, number>;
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

const file = new FileAdapter("data/db.json", false);
const temporaryFile = new FileAdapter("data/db.json.tmp", true);
const adapter = new JsonAdapter({
  readAsync: () => file.readAsync(),
  async writeAsync(content: string) {
    await temporaryFile.writeAsync(content);
    await rename(temporaryFile.filename, file.filename);
  },
}, true);
const db = new JsonDB(new ConfigWithAdapter(adapter, true));
let pendingWrite: Promise<unknown> = Promise.resolve();

export async function initializeDatabase() {
  const data = await db.getObject<Partial<Database>>("/");
  if (data.users && data.products && data.orders) {
    return;
  }

  await db.push("/", { ...initialData, ...data });
}

export async function readDatabase() {
  await pendingWrite;
  return db.getObject<Database>("/");
}

export function updateDatabase<T>(update: (data: Database) => T): Promise<T> {
  const result = pendingWrite.then(async () => {
    const previousData = await db.getObject<Database>("/");
    const data = structuredClone(previousData);
    const value = update(data);

    try {
      await db.push("/", data);
    } catch (error) {
      db.resetData(previousData);
      throw error;
    }

    return value;
  });

  pendingWrite = result.catch(() => undefined);
  return result;
}
