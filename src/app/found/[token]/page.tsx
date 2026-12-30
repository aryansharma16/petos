import { PawPrint, Phone } from "lucide-react";
import type { Metadata } from "next";
import { connection } from "next/server";
import { Suspense } from "react";
import { Card } from "@/components/ui/card";
import { publicFoundPage } from "@/modules/identity/service";
import { telLink } from "@/modules/vets/schema";

/** Found pages are for whoever holds the tag, not for search engines. */
export const metadata: Metadata = { title: "Found a pet?", robots: { index: false, follow: false } };

type Props = PageProps<"/found/[token]">;

export default function FoundPage({ params }: Props) {
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-md flex-col justify-center gap-4 p-4">
      <Suspense>
        <Found params={params} />
      </Suspense>
    </main>
  );
}

async function Found({ params }: Pick<Props, "params">) {
  const { token } = await params;
  await connection(); // The owner can turn the page off at any moment.
  const pet = await publicFoundPage(token);

  if (!pet) {
    return (
      <Card className="grid gap-2 p-6 text-center">
        <h1 className="font-headline text-headline-sm">This page isn&apos;t available</h1>
        <p className="text-muted-foreground">The owner has turned it off or made a new code. If you found a pet, a vet or shelter can scan its microchip.</p>
      </Card>
    );
  }

  const details = [pet.species, pet.breed].filter(Boolean).join(" • ");
  return (
    <>
      <Card className="grid justify-items-center gap-3 p-6 text-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
          <PawPrint className="size-8" aria-hidden />
        </span>
        <p className="text-label-lg text-muted-foreground">You found</p>
        <h1 className="font-headline text-headline-lg break-words">{pet.name}</h1>
        {details && <p className="text-body-md text-muted-foreground">{details}</p>}
        {pet.message && <p className="text-body-lg break-words whitespace-pre-line">{pet.message}</p>}
      </Card>

      <Card className="grid gap-3 p-6">
        <h2 className="text-title-lg">Please contact {pet.contactName}</h2>
        <a
          href={telLink(pet.contactPhone)}
          className="flex min-h-12 items-center justify-center gap-2 rounded-md bg-primary px-4 text-label-lg text-primary-foreground hover:opacity-90"
        >
          <Phone className="size-5" aria-hidden />
          Call {pet.contactPhone}
        </a>
      </Card>

      {(pet.medicalNote || pet.microchip) && (
        <Card className="grid gap-2 p-6">
          {pet.medicalNote && (
            <>
              <h2 className="text-title-md">Medical note</h2>
              <p className="text-body-md break-words whitespace-pre-line">{pet.medicalNote}</p>
            </>
          )}
          {pet.microchip && <p className="text-body-md">Microchip: <span className="font-mono">{pet.microchip}</span></p>}
        </Card>
      )}
      <p className="text-center text-body-sm text-muted-foreground">Shared by the owner through PetOS. Only what they chose is shown.</p>
    </>
  );
}
