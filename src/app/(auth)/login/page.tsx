import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";

import { LoginForm } from "@/features/auth/components/login-form";
import { passkeyConfig } from "@/lib/auth";
import { getSafeRedirectPath } from "@/lib/auth-routes";
import { getSession } from "@/lib/session";

export const metadata: Metadata = {
  title: "Entrar · DV Finance",
};

export default function LoginPage({ searchParams }: PageProps<"/login">) {
  return (
    <main className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-8 px-6 pt-[max(4rem,env(safe-area-inset-top))] pb-[max(4rem,env(safe-area-inset-bottom))]">
      <div className="flex flex-col gap-2 text-center">
        <h1 className="text-3xl font-semibold tracking-tight">DV Finance</h1>
        <p className="text-muted-foreground">Entre com seu e-mail e senha.</p>
      </div>

      <Suspense fallback={<LoginFormFallback />}>
        <LoginContent searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

async function LoginContent({
  searchParams,
}: Pick<PageProps<"/login">, "searchParams">) {
  const [{ next }, session] = await Promise.all([searchParams, getSession()]);
  const redirectTo = getSafeRedirectPath(next);

  // Já logado: não faz sentido ver o login.
  if (session) redirect(redirectTo);

  return (
    <LoginForm
      redirectTo={redirectTo}
      passkeyEnabled={passkeyConfig !== null}
    />
  );
}

function LoginFormFallback() {
  return (
    <div aria-hidden className="flex flex-col gap-5">
      {[0, 1].map((field) => (
        <div key={field} className="flex flex-col gap-2">
          <div className="h-4 w-16 rounded bg-muted" />
          <div className="h-9 rounded-md bg-muted" />
        </div>
      ))}
      <div className="h-10 rounded-md bg-muted" />
    </div>
  );
}
