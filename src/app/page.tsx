import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center gap-6 px-6 py-16 text-center">
      <div className="flex flex-col gap-2">
        <h1 className="text-3xl font-semibold tracking-tight">DV Finance</h1>
        <p className="text-muted-foreground">
          Suas finanças pessoais, com as compras do Apple Pay registradas
          sozinhas.
        </p>
      </div>
      <Button size="lg" disabled>
        Em breve
      </Button>
    </main>
  );
}
