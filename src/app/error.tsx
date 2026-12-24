"use client";

import { Button } from "@/components/ui/button";

export default function ErrorPage() {
  return (
    <main className="flex min-h-dvh flex-col items-center justify-center gap-4 p-6 text-center">
      <h1 className="font-headline text-headline-lg">Something went wrong</h1>
      <p className="text-muted-foreground">PetOS couldn&apos;t load this page. Please try again in a moment.</p>
      <Button onClick={() => window.location.reload()}>Try again</Button>
    </main>
  );
}
