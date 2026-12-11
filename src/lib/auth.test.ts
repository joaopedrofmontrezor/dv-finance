import { describe, expect, it } from "vitest";

import { auth } from "./auth";

// A recusa acontece antes de qualquer acesso ao banco, então não precisa de banco.
describe("cadastro público", () => {
  const body = {
    name: "Intruso",
    email: "intruso@example.com",
    password: "senha-qualquer-123",
  };

  it("é recusado pela API HTTP (POST /api/auth/sign-up/email)", async () => {
    const response = await auth.handler(
      new Request("http://localhost:3000/api/auth/sign-up/email", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          origin: "http://localhost:3000",
        },
        body: JSON.stringify(body),
      }),
    );

    expect(response.status).toBe(400);
    await expect(response.json()).resolves.toMatchObject({
      code: "EMAIL_PASSWORD_SIGN_UP_DISABLED",
    });
  });

  it("é recusado também quando chamado pelo servidor", async () => {
    await expect(auth.api.signUpEmail({ body })).rejects.toMatchObject({
      body: { code: "EMAIL_PASSWORD_SIGN_UP_DISABLED" },
    });
  });
});
