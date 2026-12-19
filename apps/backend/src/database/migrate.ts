import { prepareDatabase, sqliteClient } from "./client.js";

await prepareDatabase();
sqliteClient.close();
