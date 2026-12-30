"use client";

import { Check, Copy, Pencil, QrCode, RefreshCw } from "lucide-react";
import { useRouter } from "next/navigation";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { FieldSpec } from "@/components/forms/fields";
import { RecordDialog } from "@/components/forms/record-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";
import { newFoundLink, saveFoundPage } from "../actions";
import { foundPageSchema } from "../schema";

type Settings = {
  token: string; enabled: boolean; contactName: string; contactPhone: string;
  message: string; medicalNote: string; showBreed: boolean; showMicrochip: boolean;
};

const FIELDS: FieldSpec[] = [
  { name: "enabled", label: "Turn the found page on", kind: "checkbox", hint: "When off, the QR code shows nothing." },
  { name: "contactName", label: "Who to contact", kind: "text", placeholder: "e.g. Claire" },
  { name: "contactPhone", label: "Phone for the finder", kind: "text", placeholder: "e.g. +91 98765 43210" },
  { name: "message", label: "Message to the finder", kind: "textarea", placeholder: "e.g. I'm friendly but scared of cars. Please call!" },
  { name: "medicalNote", label: "Medical note", kind: "textarea", hint: "Optional. Only what a stranger needs, like a medicine they must not miss." },
  { name: "showBreed", label: "Show the breed", kind: "checkbox" },
  { name: "showMicrochip", label: "Show the microchip number", kind: "checkbox" },
];

/** The QR code for a pet's tag, and what the page behind it shows. For people who edit pets. */
export function FoundCard({ householdId, petId, petName, settings }: { householdId: string; petId: string; petName: string; settings: Settings | null }) {
  const router = useRouter();
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const live = settings?.enabled ? settings.token : null;
  // The address comes from the browser, like invitation links, so it is right on every deployment.
  const [link, setLink] = useState<string | null>(null);

  useEffect(() => {
    if (!live) return;
    const url = `${window.location.origin}/found/${live}`;
    // Black on white, whatever the theme: scanners need the contrast.
    QRCode.toDataURL(url, { width: 480, margin: 2, errorCorrectionLevel: "M" }).then((data) => {
      setLink(url);
      setQr(data);
    });
  }, [live]);

  const defaults = settings ?? { enabled: true, contactName: "", contactPhone: "", message: "", medicalNote: "", showBreed: true, showMicrochip: false };

  return (
    <Card className="grid content-start gap-4 p-5">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-title-lg">Lost pet QR code</h3>
          <p className="text-body-sm text-muted-foreground">
            Print it on {petName}&apos;s tag. Whoever scans it sees only what you choose here, without logging in.
          </p>
        </div>
        <Badge tone={live ? "success" : "neutral"}>{live ? "On" : "Off"}</Badge>
      </div>

      {live && qr && link && (
        <div className="grid justify-items-center gap-3 sm:grid-cols-[auto_1fr] sm:justify-items-start">
          {/* eslint-disable-next-line @next/next/no-img-element -- a generated data URL; nothing to optimise */}
          <img src={qr} alt={`QR code for ${petName}'s found page`} width={160} height={160} className="rounded-md bg-white" />
          <div className="grid min-w-0 gap-2">
            <output className="rounded-md bg-muted p-2 font-mono text-mono-sm break-all">{link}</output>
            <div className="flex flex-wrap gap-2">
              <Button
                variant="outline"
                onClick={async () => {
                  await navigator.clipboard.writeText(link).catch(() => undefined);
                  setCopied(true);
                }}
              >
                {copied ? <Check aria-hidden /> : <Copy aria-hidden />}
                {copied ? "Copied" : "Copy link"}
              </Button>
              <Button asChild variant="outline">
                <a href={qr} download={`${petName}-qr.png`}><QrCode aria-hidden />Download</a>
              </Button>
            </div>
          </div>
        </div>
      )}

      <div className="flex flex-wrap gap-2">
        <RecordDialog
          trigger={
            <Button variant={settings ? "outline" : "primary"}>
              {settings ? <Pencil aria-hidden /> : <QrCode aria-hidden />}
              {settings ? "Change found page" : "Set up found page"}
            </Button>
          }
          title={`${petName}'s found page`}
          description={`Shown to anyone with the QR code: ${petName}'s name and species, and only what you fill in or tick below.`}
          schema={foundPageSchema}
          fields={FIELDS}
          defaults={defaults}
          submitLabel="Save"
          onSubmit={(input) => saveFoundPage(householdId, { petId, page: input as Parameters<typeof saveFoundPage>[1]["page"] })}
        />
        {settings && (
          <ConfirmDialog
            trigger={<Button variant="ghost"><RefreshCw aria-hidden />New link</Button>}
            title="Make a new link?"
            description="QR codes you already printed stop working. Use this if a tag was lost or the code was shared too widely."
            confirmLabel="Make new link"
            action={() => newFoundLink(householdId, { petId })}
            onDone={() => {
              setQr(null);
              router.refresh();
            }}
          />
        )}
      </div>
    </Card>
  );
}
