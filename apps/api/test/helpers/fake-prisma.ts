import { randomUUID } from "node:crypto";
import { Prisma } from "@upp/database";

/**
 * In-memory stand-in for the parts of PrismaService that the auth and merchant
 * modules use. It models the semantics those code paths rely on (unique token
 * hash lookup, conditional updateMany used as the rotation claim, relation
 * loading). It is NOT a database: it proves application logic and the HTTP
 * contract, not Prisma queries or migrations.
 */

type Row = Record<string, any>;
type Where = Record<string, any>;

function matches(row: Row, where: Where): boolean {
  return Object.entries(where).every(([key, expected]) => {
    const actual = row[key] === undefined ? null : row[key];

    if (expected === null) {
      return actual === null;
    }

    if (expected instanceof Date) {
      return actual instanceof Date && actual.getTime() === expected.getTime();
    }

    if (typeof expected === "object") {
      if ("gt" in expected) {
        return actual !== null && actual > expected.gt;
      }
      if ("contains" in expected) {
        return String(actual ?? "")
          .toLowerCase()
          .includes(String(expected.contains).toLowerCase());
      }
      throw new Error(
        `Unsupported where operator: ${JSON.stringify(expected)}`,
      );
    }

    return actual === expected;
  });
}

class Table {
  rows: Row[] = [];

  constructor(
    private readonly onRead?: (row: Row) => Row,
    private readonly uniqueKeys: (string | string[])[] = [],
  ) {}

  private out(row: Row | undefined): Row | null {
    if (!row) return null;
    return this.onRead ? this.onRead(row) : { ...row };
  }

  async findUnique({ where }: { where: Where }): Promise<Row | null> {
    return this.out(this.rows.find((row) => matches(row, where)));
  }

  async findFirst({ where }: { where: Where }): Promise<Row | null> {
    return this.out(this.rows.find((row) => matches(row, where)));
  }

  async findMany({
    where = {},
    skip = 0,
    take,
  }: { where?: Where; skip?: number; take?: number } = {}): Promise<Row[]> {
    const OR = where.OR as Where[] | undefined;
    const { OR: _ignored, ...rest } = where;
    const found = this.rows
      .filter((row) => matches(row, rest))
      .filter((row) => !OR || OR.some((clause) => matches(row, clause)))
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
    return found
      .slice(skip, take === undefined ? undefined : skip + take)
      .map((row) => this.out(row) as Row);
  }

  async count({ where = {} }: { where?: Where } = {}): Promise<number> {
    return (await this.findMany({ where })).length;
  }

  async create({ data }: { data: Row }): Promise<Row> {
    for (const uniqueKey of this.uniqueKeys) {
      const fields = Array.isArray(uniqueKey) ? uniqueKey : [uniqueKey];

      const duplicate = this.rows.some((existing) =>
        fields.every((field) => existing[field] === data[field]),
      );

      if (duplicate) {
        throw new Prisma.PrismaClientKnownRequestError(
          "Unique constraint failed",
          {
            code: "P2002",
            clientVersion: "test",
          },
        );
      }
    }

    const row = {
      id: randomUUID(),
      createdAt: new Date(),
      updatedAt: new Date(),
      ...data,
    };
    this.rows.push(row);
    return this.out(row) as Row;
  }

  async update({ where, data }: { where: Where; data: Row }): Promise<Row> {
    const row = this.rows.find((candidate) => matches(candidate, where));
    if (!row) throw new Error("Record to update not found.");
    Object.assign(row, data, { updatedAt: new Date() });
    return this.out(row) as Row;
  }

  async updateMany({
    where,
    data,
  }: {
    where: Where;
    data: Row;
  }): Promise<{ count: number }> {
    const targets = this.rows.filter((row) => matches(row, where));
    targets.forEach((row) => Object.assign(row, data));
    return { count: targets.length };
  }
}

export class FakePrisma {
  merchant = new Table(undefined, ["slug"]);
  payment = new Table(
    (row) => ({
      ...row,
      status: row.status ?? "PENDING",
    }),
    [["merchantId", "idempotencyKey"]],
  );
  refreshToken: Table;
  user: Table;

  constructor() {
    this.user = new Table((row) => ({
      ...row,
      merchant: row.merchantId
        ? (this.merchant.rows.find((m) => m.id === row.merchantId) ?? null)
        : null,
    }));
    this.refreshToken = new Table((row) => {
      const user = this.user.rows.find((u) => u.id === row.userId);
      return {
        ...row,
        user: user
          ? {
              ...user,
              merchant: user.merchantId
                ? (this.merchant.rows.find((m) => m.id === user.merchantId) ??
                  null)
                : null,
            }
          : null,
      };
    });
  }

  async $transaction(arg: unknown): Promise<unknown> {
    if (typeof arg === "function") {
      return (arg as (tx: FakePrisma) => Promise<unknown>)(this);
    }
    return Promise.all(arg as Promise<unknown>[]);
  }
}
