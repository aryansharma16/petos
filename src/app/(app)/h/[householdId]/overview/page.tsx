import { Bird, Cat, Check, Dog, Fish, Plus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/cn";
import { meals, pets, reminders, stats } from "./sample-data";

export const metadata: Metadata = { title: "Overview" };

const petIcons = { dog: Dog, cat: Cat, bird: Bird, fish: Fish };

export default function OverviewPage() {
  return (
    <Page
      title="Overview"
      detail={<Badge tone="beta">Sample data</Badge>}
      actions={
        <Button asChild className="hidden md:inline-flex">
          <Link href={householdPath("pets")}>
            <Plus aria-hidden />
            Add New Pet
          </Link>
        </Button>
      }
    >
      <section aria-label="Household summary" className="grid grid-cols-2 gap-3 md:gap-4 xl:grid-cols-4">
        {stats.map((stat) => (
          <Card key={stat.label} className="flex flex-col gap-1 p-4 md:p-5">
            <span className="text-label-md text-muted-foreground">{stat.label}</span>
            <span className="font-headline text-headline-lg tabular-nums">{stat.value}</span>
            <span className="text-body-sm text-muted-foreground">{stat.note}</span>
          </Card>
        ))}
      </section>

      <section className="flex flex-col gap-4">
        <div className="flex items-center justify-between">
          <h2 className="font-headline text-headline-sm">Your pets</h2>
          <Link href={householdPath("pets")} className="py-2 text-label-lg text-primary hover:underline">
            View all
          </Link>
        </div>
        <div className="grid gap-3 sm:grid-cols-2 md:gap-4 xl:grid-cols-4">
          {pets.map((pet) => {
            const Icon = petIcons[pet.kind];
            return (
              <Card key={pet.name} className="flex overflow-hidden sm:flex-col">
                <div className="flex w-24 shrink-0 items-center justify-center bg-secondary-container text-secondary-container-foreground sm:h-32 sm:w-full">
                  <Icon className="size-10 stroke-[1.25] sm:size-14" aria-hidden />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-1 p-4">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="truncate text-title-lg">{pet.name}</h3>
                    <Badge tone={pet.tone}>{pet.status}</Badge>
                  </div>
                  <p className="text-body-sm text-muted-foreground">{pet.detail}</p>
                  <p className="text-body-sm">{pet.note}</p>
                </div>
              </Card>
            );
          })}
        </div>
      </section>

      <section className="grid items-start gap-4 lg:grid-cols-2 lg:gap-6">
        <Card className="p-5">
          <h2 className="text-title-lg">Today&apos;s meals</h2>
          <ul className="mt-2 divide-y">
            {meals.map((meal) => (
              <li key={meal.title} className="flex items-center gap-3 py-3">
                <span
                  className={cn(
                    "flex size-6 shrink-0 items-center justify-center rounded-full border border-outline",
                    meal.done && "border-transparent bg-success-container text-success-container-foreground",
                  )}
                >
                  {meal.done && <Check className="size-3.5" aria-hidden />}
                  <span className="sr-only">{meal.done ? "Logged" : "Not logged"}</span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-title-sm">{meal.title}</p>
                  <p className="text-body-sm text-muted-foreground">{meal.detail}</p>
                </div>
                <span className="font-mono text-mono-sm text-muted-foreground">{meal.time}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="p-5">
          <h2 className="text-title-lg">Reminders</h2>
          <ul className="mt-3 grid gap-2">
            {reminders.map((reminder) => (
              <li key={reminder.title} className="flex items-center justify-between gap-3 rounded-md bg-muted p-3">
                <div className="min-w-0">
                  <p className="text-title-sm">{reminder.title}</p>
                  <p className="text-body-sm text-muted-foreground">{reminder.detail}</p>
                </div>
                <Badge tone={reminder.tone}>{reminder.due}</Badge>
              </li>
            ))}
          </ul>
        </Card>
      </section>
    </Page>
  );
}
