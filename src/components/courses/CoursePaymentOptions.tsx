import { CalendarDays, Check, CreditCard } from "lucide-react";
import { Button } from "@/components/ui/button";
import { FlexiblePaymentButton } from "@/components/FlexiblePaymentButton";
import { suggestedWeeklyPaymentCounts } from "@/lib/course-payment-options";
import { useLocalizedPrice } from "@/hooks/useLocalizedPrice";

interface CoursePaymentOptionsProps {
  courseId: string;
  price: number;
  durationWeeks?: number | null;
  startDate?: string | null;
  onPayInFull: () => void;
}

export function CoursePaymentOptions({
  courseId,
  price,
  durationWeeks,
  startDate,
  onPayInFull,
}: CoursePaymentOptionsProps) {
  const { format, currency, ready } = useLocalizedPrice();
  const installmentCounts = suggestedWeeklyPaymentCounts({ duration_weeks: durationWeeks, start_date: startDate });

  return (
    <section aria-labelledby="payment-options" className="rounded-xl border border-border bg-card p-5 md:p-7">
      <div className="max-w-2xl">
        <p className="mb-2 text-xs font-semibold uppercase tracking-[0.18em] text-muted-foreground">Choose what works for you</p>
        <h2 id="payment-options" className="font-heading text-2xl font-bold text-foreground md:text-3xl">Flexible and affordable payment</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Pay in full or split the course fee into 2 or 4 part payments, where available. Complete your balance before the final teaching week starts. There are no automatic charges, and you will review the exact schedule before paying.
        </p>
      </div>

      <div className={`mt-6 grid gap-4 ${installmentCounts.length ? "sm:grid-cols-2 xl:grid-cols-3" : ""}`}>
        {installmentCounts.map((count) => (
          <article key={count} className="flex flex-col rounded-xl border border-border bg-background p-5">
            <CalendarDays className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
            <h3 className="mt-4 font-heading text-lg font-semibold text-foreground">Pay in {count} installments</h3>
            <p className="mt-2 font-heading text-2xl font-bold text-foreground">About {format(price / count)}</p>
            <p className="mt-1 text-xs text-muted-foreground">per part payment</p>
            <ul className="mt-5 flex-1 space-y-2 text-sm text-muted-foreground">
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />No automatic charges</li>
              <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />Exact schedule shown before payment</li>
            </ul>
            <FlexiblePaymentButton
              courseIds={[courseId]}
              currency={currency}
              disabled={!ready}
              initialCount={count}
              label={`Choose ${count} payments`}
              className="mt-5"
            />
          </article>
        ))}

        <article className="flex flex-col rounded-xl border border-primary/30 bg-primary/5 p-5">
          <CreditCard className="h-5 w-5 text-muted-foreground" aria-hidden="true" />
          <h3 className="mt-4 font-heading text-lg font-semibold text-foreground">Pay in full</h3>
          <p className="mt-2 font-heading text-2xl font-bold text-foreground">{format(price)}</p>
          <p className="mt-1 text-xs text-muted-foreground">one course payment</p>
          <ul className="mt-5 flex-1 space-y-2 text-sm text-muted-foreground">
            <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />Complete payment in one transaction</li>
            <li className="flex gap-2"><Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />Available payment methods appear at checkout</li>
          </ul>
          <Button className="mt-5 w-full" variant="outline" onClick={onPayInFull} disabled={!ready}>Continue to checkout</Button>
        </article>
      </div>

      {installmentCounts.length > 0 && (
        <p className="mt-4 text-xs leading-relaxed text-muted-foreground">
          Part-payment amounts are estimates from the displayed course price. The server-confirmed checkout quote controls the final amounts, currency, dates and payment deadline.
        </p>
      )}
    </section>
  );
}
