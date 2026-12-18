import { sql } from "drizzle-orm";
import { connection } from "next/server";

import { db } from "@/lib/db";
import { describeError } from "@/lib/errors";

export async function GET() {
  // Com Cache Components, GET pode ser pré-renderizado no build; isto força rodar a cada request.
  await connection();

  try {
    await db.execute(sql`select 1`);
    return Response.json({ ok: true });
  } catch (error) {
    console.error("[health] falha ao consultar o banco", describeError(error));
    return Response.json({ ok: false }, { status: 503 });
  }
}
