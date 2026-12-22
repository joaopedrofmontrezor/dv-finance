import { passkeyClient } from "@better-auth/passkey/client";
import { createAuthClient } from "better-auth/client";

// Cliente do Better Auth no navegador. Sem `baseURL`: chama `/api/auth/*` na mesma
// origem, o que funciona igual no local, nas previews e em Production.
// O login passa por aqui (e não por Server Action) para cair no rate limit do
// Better Auth, que só vale para requisições HTTP ao `/api/auth/*`. A passkey
// também: a cerimônia do WebAuthn só roda no navegador (#75).
export const authClient = createAuthClient({ plugins: [passkeyClient()] });
