
import { drizzle } from "drizzle-orm/node-postgres";
import pg from "pg";
import * as schema from "@shared/schema";

const { Pool } = pg;

// For demo purposes with MemStorage, we don't strictly enforce DATABASE_URL
// but we keep the structure for compatibility if needed later.
// export const pool = new Pool({ connectionString: process.env.DATABASE_URL });
// export const db = drizzle(pool, { schema });
