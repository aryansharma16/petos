import { ChevronLeft, ChevronRight, Wallet } from "lucide-react";
import type { Metadata, Route } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { householdPath } from "@/components/layout/navigation";
import { Page } from "@/components/layout/page";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { EmptyNote, SectionCard, StatCard } from "@/components/ui/stat-card";
import { dateIn, formatDate } from "@/lib/dates";
import { formatMoney, minorToInput } from "@/lib/money";
import { DeleteExpenseButton, ExpenseDialog } from "@/modules/expenses/components/expense-buttons";
import { EXPENSE_CATEGORIES, formatMonth, MONTH_PATTERN, nextMonth, previousMonth } from "@/modules/expenses/schema";
import { canSeeExpenses, changeFromLastMonth, loadExpenses, type ExpenseRow, type Totals } from "@/modules/expenses/service";
import { requireHousehold } from "@/server/access/require-household";

export const metadata: Metadata = { title: "Expenses" };

type Props = PageProps<"/h/[householdId]/expenses">;

export default function ExpensesPage({ params, searchParams }: Props) {
  return (
    <Suspense>
      <Expenses params={params} searchParams={searchParams} />
    </Suspense>
  );
}

const money = (totals: Totals) => (totals.length ? totals.map((total) => formatMoney(total.minor, total.currency)).join(" + ") : "Nothing");

async function Expenses({ params, searchParams }: Props) {
  const { householdId } = await params;
  const { month: asked } = await searchParams;
  const context = await requireHousehold(householdId, "expenses");
  const { household } = context;

  if (!canSeeExpenses(context)) {
    return (
      <Page title="Expenses">
        <Card className="flex flex-col items-center gap-3 px-6 py-16 text-center">
          <Wallet className="size-8 text-muted-foreground" aria-hidden />
          <h2 className="font-headline text-headline-sm">Expenses are private</h2>
          <p className="max-w-md text-muted-foreground">Only people who manage the household&apos;s expenses and see every pet can open them.</p>
        </Card>
      </Page>
    );
  }

  const thisMonth = dateIn(new Date(), household.timezone).slice(0, 7);
  const month = typeof asked === "string" && MONTH_PATTERN.test(asked) && asked <= thisMonth ? asked : thisMonth;
  const data = await loadExpenses(context, month);
  const base = householdPath(householdId, "expenses");
  const change = changeFromLastMonth(data, household.currency);
  const own = (totals: Totals) => totals.find((total) => total.currency === household.currency)?.minor ?? 0;
  const monthTotal = own(data.total);
  const categories = [...data.categories].sort((a, b) => own(b.totals) - own(a.totals));
  const blank = { description: "", amount: "", category: "FOOD", date: month === thisMonth ? dateIn(new Date(), household.timezone) : `${month}-01`, subject: "" };
  const values = (row: ExpenseRow) => ({
    description: row.description, amount: minorToInput(row.amountMinor, row.currency), category: row.category, date: row.date, subject: row.subject,
  });

  return (
    <Page
      title="Expenses"
      actions={<ExpenseDialog householdId={householdId} subjects={data.subjects} currency={household.currency} values={blank} />}
    >
      <nav aria-label="Month" className="flex items-center justify-between gap-2">
        <Button asChild variant="ghost">
          <Link href={`${base}?month=${previousMonth(month)}` as Route}><ChevronLeft aria-hidden />Earlier</Link>
        </Button>
        <h2 className="font-headline text-headline-sm">{formatMonth(month)}</h2>
        {month < thisMonth ? (
          <Button asChild variant="ghost">
            <Link href={`${base}?month=${nextMonth(month)}` as Route}>Later<ChevronRight aria-hidden /></Link>
          </Button>
        ) : (
          <span className="w-24" aria-hidden />
        )}
      </nav>

      <section aria-label="Spending summary" className="grid gap-3 sm:grid-cols-3 md:gap-4">
        <StatCard label="Spent this month" value={money(data.total)} note={`${data.rows.length} ${data.rows.length === 1 ? "expense" : "expenses"}`} />
        <StatCard
          label="Last month"
          value={money(data.previousTotal)}
          note={change === null ? "No comparison yet" : change === 0 ? "The same as this month" : `${Math.abs(change)}% ${change > 0 ? "more" : "less"} this month`}
        />
        <StatCard
          label="Biggest category"
          value={categories.length ? EXPENSE_CATEGORIES[categories[0].category] : "None"}
          note={categories.length ? money(categories[0].totals) : undefined}
        />
      </section>

      {categories.length > 0 && (
        <SectionCard title="By category">
          <ul aria-label="By category" className="grid gap-3">
            {categories.map(({ category, totals }) => {
              const share = monthTotal ? Math.round((own(totals) / monthTotal) * 100) : 0;
              return (
                <li key={category} className="grid gap-1">
                  <div className="flex justify-between gap-2 text-body-md">
                    <span>{EXPENSE_CATEGORIES[category]}</span>
                    <span className="tabular-nums">{money(totals)}{monthTotal > 0 && <span className="text-muted-foreground"> • {share}%</span>}</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-muted" aria-hidden>
                    <div className="h-full rounded-full bg-primary" style={{ width: `${share}%` }} />
                  </div>
                </li>
              );
            })}
          </ul>
        </SectionCard>
      )}

      <SectionCard title="Expenses">
        {data.rows.length === 0 ? (
          <EmptyNote>Nothing recorded for {formatMonth(month)}.</EmptyNote>
        ) : (
          <ul aria-label="Expenses" className="divide-y">
            {data.rows.map((row) => (
              <li key={`${row.source}-${row.id}`} className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 py-3 first:pt-0 last:pb-0">
                <div className="min-w-0 flex-1 basis-60">
                  <p className="text-title-md break-words">{row.description}</p>
                  <p className="text-body-sm text-muted-foreground">
                    {[formatDate(row.date), EXPENSE_CATEGORIES[row.category], row.subjectName ?? (row.subject ? "A removed pet" : "Household")].join(" • ")}
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <span className="px-2 text-title-md tabular-nums">{formatMoney(row.amountMinor, row.currency)}</span>
                  {row.source === "visit" ? (
                    <Badge>Vet visit</Badge>
                  ) : (
                    <>
                      <ExpenseDialog householdId={householdId} subjects={data.subjects} currency={household.currency} values={values(row)} id={row.id} />
                      <DeleteExpenseButton householdId={householdId} id={row.id} name={row.description} />
                    </>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </SectionCard>
    </Page>
  );
}
