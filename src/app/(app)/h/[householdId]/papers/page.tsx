import { Phone, ShieldCheck } from "lucide-react";
import type { Metadata } from "next";
import { Suspense } from "react";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Card } from "@/components/ui/card";
import { Notice } from "@/components/ui/notice";
import { EmptyNote, SectionCard } from "@/components/ui/stat-card";
import { formatDate } from "@/lib/dates";
import { formatMoney, minorToInput } from "@/lib/money";
import { DeletePaperButton, PaperDialog } from "@/modules/papers/components/paper-buttons";
import { EXPIRING_DAYS, PREMIUM_EVERY, STATUS_LABELS, TRAVEL_TYPES, type PaperKind, type PaperStatus } from "@/modules/papers/logic";
import { loadPapers, type PaperItem } from "@/modules/papers/service";
import { telLink } from "@/modules/vets/schema";
import { hasPermission } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Insurance & Travel" };

type Props = PageProps<"/h/[householdId]/papers">;

export default function PapersPage({ params }: Props) {
  return (
    <Suspense>
      <Papers params={params} />
    </Suspense>
  );
}

const TONES: Record<PaperStatus, "destructive" | "warning" | "success" | "neutral"> = {
  EXPIRED: "destructive", EXPIRING: "warning", VALID: "success", NO_END: "neutral",
};

function valuesOf(paper: PaperItem) {
  return {
    petId: paper.petId, reference: paper.reference, notes: paper.notes,
    startsOn: paper.startsOn ?? "", endsOn: paper.endsOn ?? "",
    provider: paper.provider, plan: paper.plan, phone: paper.phone,
    premium: paper.premiumMinor === null ? "" : minorToInput(paper.premiumMinor, paper.currency),
    premiumEvery: paper.premiumEvery ?? "YEAR",
    travelType: paper.travelType ?? "PASSPORT", issuer: paper.issuer,
  };
}

const titleOf = (paper: PaperItem) => (paper.kind === "INSURANCE" ? paper.provider : TRAVEL_TYPES[paper.travelType ?? "OTHER"]);

function dates(paper: PaperItem) {
  const start = paper.startsOn && `${paper.kind === "INSURANCE" ? "From" : "Issued"} ${formatDate(paper.startsOn)}`;
  const end = paper.endsOn && `${paper.status === "EXPIRED" ? "Ended" : "Until"} ${formatDate(paper.endsOn)}`;
  return [start, end].filter(Boolean).join(" • ");
}

async function Papers({ params }: Pick<Props, "params">) {
  const { householdId } = await params;
  const context = await requireHousehold(householdId, "papers");
  const data = await loadPapers(context);
  const canEdit = hasPermission(context, "pets.edit") && data.pets.length > 0;
  const { currency } = context.household;
  const firstPet = data.pets.length === 1 ? data.pets[0].value : "";
  const blank = {
    petId: firstPet, reference: "", notes: "", startsOn: "", endsOn: "", provider: "", plan: "", phone: "",
    premium: "", premiumEvery: "YEAR", travelType: "PASSPORT", issuer: "",
  };
  const dialog = (kind: PaperKind, values: Record<string, string>, id?: string) => (
    <PaperDialog householdId={householdId} kind={kind} pets={data.pets} currency={currency} showMoney={data.showMoney} values={values} id={id} />
  );
  const needAttention = data.papers.filter((paper) => paper.status === "EXPIRED" || paper.status === "EXPIRING").length;

  if (data.pets.length === 0 && data.papers.length === 0) {
    return (
      <Page title="Insurance & Travel">
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <ShieldCheck className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">No pets yet</h2>
          <p className="max-w-md text-muted-foreground">Insurance and travel papers belong to a pet. Add one first.</p>
        </Card>
      </Page>
    );
  }

  function list(kind: PaperKind) {
    const papers = data.papers.filter((paper) => paper.kind === kind);
    if (papers.length === 0) return <EmptyNote>{kind === "INSURANCE" ? "No policies recorded." : "No travel papers recorded."}</EmptyNote>;
    return (
      <ul aria-label={kind === "INSURANCE" ? "Insurance policies" : "Travel papers"} className="divide-y">
        {papers.map((paper) => (
          <li key={paper.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
            <div className="min-w-0 flex-1 basis-60">
              <p className="text-title-md break-words">
                {titleOf(paper)}
                {paper.plan && <span className="font-normal text-muted-foreground"> • {paper.plan}</span>}
              </p>
              <p className="text-body-sm text-muted-foreground">
                {[paper.petName, paper.reference && `No. ${paper.reference}`, paper.issuer].filter(Boolean).join(" • ")}
              </p>
              {dates(paper) && <p className="text-body-sm">{dates(paper)}</p>}
              {paper.premiumMinor !== null && paper.premiumEvery && (
                <p className="text-body-sm">{formatMoney(paper.premiumMinor, paper.currency)} {PREMIUM_EVERY[paper.premiumEvery]}</p>
              )}
              {paper.phone && (
                <p className="flex items-center gap-1 text-body-sm">
                  <Phone className="size-3.5 text-muted-foreground" aria-hidden />
                  Claims: <a href={telLink(paper.phone)} className="text-primary hover:underline">{paper.phone}</a>
                </p>
              )}
              {paper.notes && <p className="text-body-sm text-muted-foreground break-words">{paper.notes}</p>}
            </div>
            <div className="flex shrink-0 items-center gap-1">
              <Badge tone={TONES[paper.status]}>{STATUS_LABELS[paper.status]}</Badge>
              {canEdit && (
                <>
                  {dialog(kind, valuesOf(paper), paper.id)}
                  <DeletePaperButton householdId={householdId} id={paper.id} name={`${paper.petName}'s ${titleOf(paper)}`} />
                </>
              )}
            </div>
          </li>
        ))}
      </ul>
    );
  }

  return (
    <Page
      title="Insurance & Travel"
    >
      {needAttention > 0 && (
        <Notice tone="warning">
          {needAttention === 1 ? "1 paper has expired or ends" : `${needAttention} papers have expired or end`} within {EXPIRING_DAYS} days.
        </Notice>
      )}
      <SectionCard title="Insurance" action={canEdit && dialog("INSURANCE", blank)}>{list("INSURANCE")}</SectionCard>
      <SectionCard title="Travel papers" detail="Passports, health certificates, test results and permits" action={canEdit && dialog("TRAVEL", blank)}>
        {list("TRAVEL")}
      </SectionCard>
      <p className="text-body-sm text-muted-foreground">
        Scans of the papers themselves will be kept under Documents. Entry rules change often: check them with the destination&apos;s official site and your vet before travelling.
      </p>
    </Page>
  );
}
