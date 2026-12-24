/**
 * Development harness, not a test: serves the real API modules on a fixed port
 * with in-memory persistence so the dashboard can be exercised end to end
 * without Postgres or Redis. Passwords come from the environment and are never
 * stored. Run with: SEED_ADMIN_PASSWORD=... SEED_MERCHANT_PASSWORD=... \
 *   pnpm --filter @upp/api exec ts-node test/serve-fake.ts
 */
import { createTestApp } from "./helpers/test-app";

async function main() {
  const admin = process.env.SEED_ADMIN_PASSWORD;
  const merchant = process.env.SEED_MERCHANT_PASSWORD;

  if (!admin || !merchant) {
    throw new Error("Set SEED_ADMIN_PASSWORD and SEED_MERCHANT_PASSWORD.");
  }

  const ctx = await createTestApp(
    { NODE_ENV: "development", DASHBOARD_ORIGIN: process.env.DASHBOARD_ORIGIN ?? "http://localhost:3000" },
    { port: Number(process.env.API_PORT ?? 3001), passwords: { admin, merchant } },
  );

  // Enough rows to exercise pagination and filters.
  for (let index = 1; index <= 23; index += 1) {
    await ctx.prisma.merchant.create({
      data: {
        name: `Seed Merchant ${String(index).padStart(2, "0")}`,
        slug: `seed-merchant-${String(index).padStart(2, "0")}`,
        contactEmail: `contact${index}@seed.example.test`,
        status: index % 5 === 0 ? "SUSPENDED" : index % 3 === 0 ? "ACTIVE" : "PENDING",
      },
    });
  }

  console.log(`fake API ready at ${ctx.baseUrl}`);
  process.on("SIGTERM", () => void ctx.close().then(() => process.exit(0)));
}

void main();
