import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";
import { PrismaClient, UserRole } from "@upp/database";
import { config } from "dotenv";
import { resolve } from "node:path";
import * as argon2 from "argon2";

config({
  path: resolve(process.cwd(), "../../.env"),
});

const prisma = new PrismaClient();

async function readHidden(
  rl: ReturnType<typeof createInterface>,
  prompt: string,
): Promise<string> {
  stdout.write(prompt);

  if (!stdin.isTTY) {
    throw new Error("Interactive terminal is required.");
  }

  stdin.setRawMode(true);
  stdin.resume();

  let value = "";

  return new Promise((resolveValue) => {
    const onData = (chunk: Buffer) => {
      const char = chunk.toString("utf8");

      if (char === "\u0003") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        rl.close();
        process.exit(130);
      }

      if (char === "\r" || char === "\n") {
        stdin.setRawMode(false);
        stdin.pause();
        stdin.removeListener("data", onData);
        stdout.write("\n");
        resolveValue(value);
        return;
      }

      if (char === "\u007f" || char === "\b") {
        value = value.slice(0, -1);
        return;
      }

      if (char >= " ") {
        value += char;
      }
    };

    stdin.on("data", onData);
  });
}

async function main(): Promise<void> {
  const rl = createInterface({ input: stdin, output: stdout });

  try {
    const emailInput = await rl.question("Super Admin email: ");
    const email = emailInput.trim().toLowerCase();

    if (email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      throw new Error("Invalid email address.");
    }

    const user = await prisma.user.findUnique({
      where: { email },
      select: {
        id: true,
        role: true,
        isActive: true,
      },
    });

    if (!user || user.role !== UserRole.SUPER_ADMIN) {
      throw new Error("Super Admin account not found. No changes made.");
    }

    if (!user.isActive) {
      throw new Error("Account is inactive. No changes made.");
    }

    const password = await readHidden(rl, "New password: ");
    const confirmation = await readHidden(rl, "Confirm new password: ");

    if (password.length < 12 || password.length > 128) {
      throw new Error("Password must contain 12–128 characters.");
    }

    if (password !== confirmation) {
      throw new Error("Passwords do not match.");
    }

    const passwordHash = await argon2.hash(password, {
      type: argon2.argon2id,
    });

    const now = new Date();

    await prisma.$transaction([
      prisma.user.update({
        where: { id: user.id },
        data: {
          passwordHash,
          passwordUpdatedAt: now,
        },
      }),
      prisma.refreshToken.updateMany({
        where: {
          userId: user.id,
          revokedAt: null,
        },
        data: {
          revokedAt: now,
        },
      }),
    ]);

    stdout.write(`Password updated successfully for: ${email}\n`);
    stdout.write("All existing refresh tokens have been revoked.\n");
  } finally {
    rl.close();
  }
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown error";

    console.error(`Password reset failed: ${message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
