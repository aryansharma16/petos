import { PawPrint } from "lucide-react";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-6 p-4 py-10">
      <div className="flex items-center gap-2.5">
        <span className="flex size-9 items-center justify-center rounded-md bg-primary text-primary-foreground">
          <PawPrint className="size-5" aria-hidden />
        </span>
        <span className="font-headline text-headline-md">PetOS</span>
      </div>
      <div className="w-full max-w-sm rounded-xl border bg-card p-6 text-card-foreground shadow-sm">{children}</div>
    </main>
  );
}
