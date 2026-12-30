import { Clock, Globe, Mail, MapPin, Phone, Siren, Stethoscope } from "lucide-react";
import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { DeleteVetButton, VetDialog } from "@/modules/vets/components/vet-buttons";
import { telLink } from "@/modules/vets/schema";
import { listVets, type VetItem } from "@/modules/vets/service";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Vet Directory" };

type Props = PageProps<"/h/[householdId]/vets">;

export default function VetsPage({ params }: Props) {
  return (
    <Suspense>
      <Vets params={params} />
    </Suspense>
  );
}

const blank = { name: "", clinic: "", phone: "", emergencyPhone: "", email: "", address: "", website: "", hours: "", emergency: false, notes: "" };
const valuesOf = ({ name, clinic, phone, emergencyPhone, email, address, website, hours, emergency, notes }: VetItem) =>
  ({ name, clinic, phone, emergencyPhone, email, address, website, hours, emergency, notes });

function Line({ icon, children }: { icon: ReactNode; children: ReactNode }) {
  return (
    <li className="flex items-start gap-2 text-body-md [&_svg]:mt-0.5 [&_svg]:size-4 [&_svg]:shrink-0 [&_svg]:text-muted-foreground">
      {icon}
      <span className="min-w-0 break-words">{children}</span>
    </li>
  );
}

const link = "text-primary hover:underline pointer-coarse:inline-block pointer-coarse:py-2";

async function Vets({ params }: Pick<Props, "params">) {
  const { householdId } = await params;
  const context = await requireHousehold(householdId, "vets");
  const vets = await listVets(context);
  const canEdit = hasPermission(context, "health.edit");

  return (
    <Page title="Vet Directory" actions={canEdit && <VetDialog householdId={householdId} values={blank} />}>
      {vets.length === 0 ? (
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <Stethoscope className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">No vets yet</h2>
          <p className="max-w-md text-muted-foreground">
            Keep your vet&apos;s and the nearest emergency clinic&apos;s numbers here, so anyone in the family can call in a hurry.
          </p>
        </Card>
      ) : (
        <ul aria-label="Vets" className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {vets.map((vet) => (
            <li key={vet.id}>
              <Card className="flex h-full flex-col gap-3 p-4 md:p-5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <h2 className="text-title-lg break-words">{vet.name}</h2>
                    {vet.clinic && <p className="text-body-sm text-muted-foreground break-words">{vet.clinic}</p>}
                  </div>
                  {canEdit && (
                    <div className="flex shrink-0">
                      <VetDialog householdId={householdId} values={valuesOf(vet)} id={vet.id} />
                      <DeleteVetButton householdId={householdId} id={vet.id} name={vet.name} />
                    </div>
                  )}
                </div>
                {vet.emergency && <Badge tone="destructive" className="self-start">24-hour emergency</Badge>}
                <ul className="grid gap-1">
                  {vet.phone && (
                    <Line icon={<Phone aria-hidden />}>
                      <a className={link} href={telLink(vet.phone)}>{vet.phone}</a>
                    </Line>
                  )}
                  {vet.emergencyPhone && (
                    <Line icon={<Siren aria-hidden />}>
                      Emergency: <a className={link} href={telLink(vet.emergencyPhone)}>{vet.emergencyPhone}</a>
                    </Line>
                  )}
                  {vet.hours && <Line icon={<Clock aria-hidden />}>{vet.hours}</Line>}
                  {vet.address && (
                    <Line icon={<MapPin aria-hidden />}>
                      <span className="whitespace-pre-line">{vet.address}</span>
                    </Line>
                  )}
                  {vet.email && (
                    <Line icon={<Mail aria-hidden />}>
                      <a className={link} href={`mailto:${vet.email}`}>{vet.email}</a>
                    </Line>
                  )}
                  {vet.website && (
                    <Line icon={<Globe aria-hidden />}>
                      <a className={link} href={vet.website} target="_blank" rel="noopener noreferrer">
                        {vet.website.replace(/^https?:\/\//, "")}
                      </a>
                    </Line>
                  )}
                </ul>
                {vet.notes && <p className="text-body-sm text-muted-foreground break-words whitespace-pre-line">{vet.notes}</p>}
              </Card>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
