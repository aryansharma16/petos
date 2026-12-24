"use client";

import { X } from "lucide-react";
import { Dialog as Primitive } from "radix-ui";
import type { ReactNode } from "react";
import { Button } from "./button";

export const Dialog = Primitive.Root;
export const DialogTrigger = Primitive.Trigger;
export const DialogClose = Primitive.Close;

/** A bottom sheet on phones and a centered dialog from tablet size up. */
export function DialogContent({
  title,
  description,
  locked = false,
  children,
}: {
  title: string;
  description?: string;
  /** Only the buttons inside can close it, for content that is shown once. */
  locked?: boolean;
  children: ReactNode;
}) {
  return (
    <Primitive.Portal>
      <Primitive.Overlay className="fixed inset-0 z-50 bg-black/50" />
      <Primitive.Content
        {...(description ? {} : { "aria-describedby": undefined })}
        onEscapeKeyDown={(event) => locked && event.preventDefault()}
        onInteractOutside={(event) => locked && event.preventDefault()}
        className="fixed inset-x-0 bottom-0 z-50 max-h-[85dvh] overflow-y-auto rounded-t-xl border bg-card p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] text-card-foreground shadow-lg focus:outline-none md:inset-x-auto md:top-1/2 md:bottom-auto md:left-1/2 md:w-full md:max-w-md md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:pb-5"
      >
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <Primitive.Title className="font-headline text-headline-sm">{title}</Primitive.Title>
            {description && (
              <Primitive.Description className="mt-1 text-body-sm text-muted-foreground">
                {description}
              </Primitive.Description>
            )}
          </div>
          {!locked && (<Primitive.Close asChild>
            <Button variant="ghost" size="icon" aria-label="Close" className="-mt-2 -mr-2">
              <X />
            </Button>
          </Primitive.Close>)}
        </div>
        {children}
      </Primitive.Content>
    </Primitive.Portal>
  );
}
