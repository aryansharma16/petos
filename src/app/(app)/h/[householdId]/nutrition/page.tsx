import { BookOpen, Utensils } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { LocalTime } from "@/components/local-time";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyNote, SectionCard } from "@/components/ui/stat-card";
import { cn } from "@/lib/cn";
import { formatAmount, formatTimes, STOCK_LABELS, toInput, type StockStatus } from "@/modules/nutrition/logic";
import { DeleteButton, FoodDialog, MealButton, PlanDialog, RestockDialog } from "@/modules/nutrition/components/nutrition-buttons";
import { FOOD_KINDS } from "@/modules/nutrition/schema";
import { loadNutrition, type FoodView, type PlanView } from "@/modules/nutrition/service";
import { hasPermission, moduleAccessIn } from "@/server/access/household";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Nutrition & Food" };

type Props = PageProps<"/h/[householdId]/nutrition">;

const STOCK_TONES: Record<StockStatus, "destructive" | "warning" | "success"> = { OUT: "destructive", LOW: "warning", OK: "success" };
const kcal = new Intl.NumberFormat("en");

export default function NutritionPage({ params }: Props) {
  return (
    <Suspense>
      <Nutrition params={params} />
    </Suspense>
  );
}

function foodValues(food: FoodView) {
  const stock = toInput(food.stock, food.measure);
  // The warning level is entered in the same unit as the stock.
  const factor = stock.unit === "kg" || stock.unit === "l" ? 1000 : 1;
  return {
    name: food.name, brand: food.brand, kind: food.kind, stock: stock.amount, stockUnit: stock.unit,
    lowAt: food.lowAt === null ? "" : String(food.lowAt / factor),
    kcal: food.kcal === null ? "" : String(food.kcal), notes: food.notes,
  };
}

function planValues(plan: PlanView) {
  const portion = toInput(plan.portion, plan.measure);
  return {
    subject: plan.subject, foodId: plan.foodId, portion: portion.amount, portionUnit: portion.unit,
    portionLabel: plan.portionLabel, times: formatTimes(plan.times), notes: plan.notes, active: plan.active,
  };
}

async function Nutrition({ params }: Pick<Props, "params">) {
  const { householdId } = await params;
  const context = await requireHousehold(householdId, "nutrition");
  const data = await loadNutrition(context);
  const canEdit = hasPermission(context, "nutrition.edit");
  const canEditFoods = canEdit && context.petScope.all;
  const canLog = hasPermission(context, "care.log");
  const knowledgeOpen = moduleAccessIn(context, "knowledge") === "open";
  const foodChoices = data.foods.map((food) => ({ value: food.id, label: food.brand ? `${food.name} (${food.brand})` : food.name }));
  const blankPlan = { subject: data.subjects.length === 1 ? data.subjects[0].value : "", foodId: "", portion: "", portionUnit: "g", portionLabel: "", times: "", notes: "", active: true };
  const blankFood = { name: "", brand: "", kind: "DRY", stock: "", stockUnit: "kg", lowAt: "", kcal: "", notes: "" };
  const fed = data.meals.filter((meal) => meal.log).length;

  if (data.subjects.length === 0 && data.plans.length === 0) {
    return (
      <Page title="Nutrition & Food">
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <span className="flex size-12 items-center justify-center rounded-full bg-primary-tint text-primary-tint-foreground">
            <Utensils className="size-6" aria-hidden />
          </span>
          <h2 className="font-headline text-headline-sm">No pets yet</h2>
          <p className="max-w-md text-muted-foreground">Feeding plans belong to a pet or group. Add one first.</p>
        </Card>
      </Page>
    );
  }

  return (
    <Page
      title="Nutrition & Food"
      actions={canEdit && data.foods.length > 0 && <PlanDialog householdId={householdId} subjects={data.subjects} foods={foodChoices} values={blankPlan} />}
    >
      <SectionCard title="Today's meals" detail={data.meals.length ? `${fed} of ${data.meals.length} given` : undefined}>
        {data.meals.length === 0 ? (
          <EmptyNote>{data.foods.length === 0 ? "Add a food to the inventory below, then a feeding plan." : "No active feeding plans."}</EmptyNote>
        ) : (
          <ul aria-label="Today's meals" className="divide-y">
            {data.meals.map((meal) => {
              const label = `${meal.subjectName}'s ${meal.time} meal`;
              return (
                <li key={`${meal.planId}-${meal.time}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                  <div className="flex min-w-0 flex-1 basis-60 items-start gap-3">
                    <span className={cn("rounded-md px-2 py-1 text-title-sm tabular-nums", meal.log ? "bg-success-container text-success-container-foreground" : "bg-muted")}>
                      {meal.time}
                    </span>
                    <div className="min-w-0">
                      <p className="text-title-md">{meal.subjectName}</p>
                      <p className="text-body-sm text-muted-foreground">
                        {meal.foodName} • {meal.portion}
                        {meal.log && (
                          <>
                            {" "}• Fed by {meal.log.by} at <LocalTime iso={meal.log.at} />
                          </>
                        )}
                      </p>
                    </div>
                  </div>
                  {canLog && <MealButton householdId={householdId} planId={meal.planId} time={meal.time} logged={Boolean(meal.log)} label={label} />}
                </li>
              );
            })}
          </ul>
        )}
      </SectionCard>

      <section aria-labelledby="plans" className="grid gap-3">
        <h2 id="plans" className="text-title-lg">Feeding plans</h2>
        {data.plans.length === 0 ? (
          <EmptyNote>No feeding plans yet.</EmptyNote>
        ) : (
          <ul aria-label="Feeding plans" className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {data.plans.map((plan) => (
              <li key={plan.id}>
                <Card className="flex h-full flex-col gap-2 p-4 md:p-5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-title-lg break-words">{plan.subjectName}</h3>
                      {plan.kcalPerDay !== null && <p className="font-headline text-headline-sm text-primary tabular-nums">{kcal.format(plan.kcalPerDay)} kcal/day</p>}
                    </div>
                    {!plan.active && <Badge>Paused</Badge>}
                  </div>
                  <p className="text-body-md">
                    {plan.foodName} • {plan.portionLabel || formatAmount(plan.portion, plan.measure)} at {formatTimes(plan.times)}
                  </p>
                  {plan.notes && <p className="text-body-sm text-muted-foreground break-words">{plan.notes}</p>}
                  {canEdit && (
                    <div className="mt-auto flex justify-end">
                      <PlanDialog householdId={householdId} subjects={data.subjects} foods={foodChoices} values={planValues(plan)} id={plan.id} />
                      <DeleteButton householdId={householdId} kind="plan" id={plan.id} name={`${plan.subjectName}'s plan`} />
                    </div>
                  )}
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>

      <SectionCard
        title="Food inventory"
        detail={(() => {
          const low = data.foods.filter((food) => food.status !== "OK").length;
          return low ? `${low} ${low === 1 ? "item" : "items"} running low` : undefined;
        })()}
        action={canEditFoods && <FoodDialog householdId={householdId} values={blankFood} />}
      >
        {data.foods.length === 0 ? (
          <EmptyNote>No food recorded.</EmptyNote>
        ) : (
          <ul aria-label="Food inventory" className="divide-y">
            {data.foods.map((food) => (
              <li key={food.id} className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="text-title-md break-words">
                    {food.name}
                    {food.brand && <span className="font-normal text-muted-foreground"> • {food.brand}</span>}
                  </p>
                  <p className="text-body-sm text-muted-foreground">
                    {[FOOD_KINDS[food.kind], food.usedBy.length ? `For ${food.usedBy.join(", ")}` : "In no plan"].join(" • ")}
                  </p>
                  <p className="text-body-sm">
                    {formatAmount(Math.max(food.stock, 0), food.measure)} left
                    {food.daysLeft !== null && ` (about ${food.daysLeft} ${food.daysLeft === 1 ? "day" : "days"})`}
                  </p>
                </div>
                <div className="flex shrink-0 flex-wrap items-center justify-end gap-1">
                  <Badge tone={STOCK_TONES[food.status]}>{STOCK_LABELS[food.status]}</Badge>
                  {canEditFoods && (
                    <>
                      <RestockDialog householdId={householdId} foodId={food.id} name={food.name} unit={toInput(1000, food.measure).unit} />
                      <FoodDialog householdId={householdId} values={foodValues(food)} id={food.id} />
                      <DeleteButton householdId={householdId} kind="food" id={food.id} name={food.name} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>

      {knowledgeOpen && (
        <Card className="flex flex-wrap items-center justify-between gap-3 p-4 md:p-5">
          <div className="flex items-center gap-3">
            <BookOpen className="size-5 text-primary" aria-hidden />
            <div>
              <h2 className="text-title-md">Is this food safe?</h2>
              <p className="text-body-sm text-muted-foreground">Look up foods that are dangerous for pets, with sources.</p>
            </div>
          </div>
          <Button asChild variant="outline">
            <Link href={householdPath(householdId, "knowledge")}>Food safety lookup</Link>
          </Button>
        </Card>
      )}
    </Page>
  );
}
