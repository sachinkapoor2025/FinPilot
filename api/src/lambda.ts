import { handle } from "hono/aws-lambda";
import { createApp } from "./app.js";
import { ensureMigrated } from "./lib/migrate.js";

const app = createApp();
const honoHandler = handle(app);

export const handler = async (event: any, context: any) => {
  await ensureMigrated();
  return honoHandler(event, context);
};
