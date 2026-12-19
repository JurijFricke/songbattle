import { randomUUID } from "node:crypto";

// Runs before each test file is imported, so every file gets its own database
// and cannot see rows seeded by another.
process.env.DATABASE_URL = `file:${process.env.TEST_DATABASE_DIRECTORY}/${randomUUID()}.db`;
