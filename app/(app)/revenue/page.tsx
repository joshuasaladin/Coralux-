import GuestySyncButton from "@/components/GuestySyncButton";
import AutoSubmitForm from "@/components/AutoSubmitForm";
import { Card, PageHeader } from "@/components/ui";
import {
  commissionFormulas,
  currentYear,
  lastSync,
  listGuestyListings,
  moneyCurrency,
  revenueByMonth,
  revenueYears,
} from "@/lib/guesty";
import { requireSection } from "@/lib/permissions";
import { timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** "$653,047" — plain and quick to read; other currencies keep their code. */
function cash(amount: number, currency: string, cents = false): string {
  const digits = amount.toLocaleString("en-US", {
    minimumFractionDigits: cents ? 2 : 0,
    maximumFractionDigits: cents ? 2 : 0,
  });
  return currency === "USD" ? `$${digits}` : `${currency} ${digits}`;
}

const percent = (part: number, whole: number) =>
  whole ? `${((part / whole) * 100).toLocaleString("en-US", { maximumFractionDigits: 1 })}%` : "—";

/** "net_income*0.2" -> "net income × 20%", so the line reads as a sentence. */
function prettyFormula(formula: string): string {
  return formula
    .replace(/\*\s*(0?\.\d+)/g, (_, d: string) => ` × ${Number((Number(d) * 100).toFixed(2))}%`)
    .replace(/_/g, " ");
}

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSection("revenue", "manager");

  const query = await searchParams;
  const years = revenueYears();
  // open on this year — not the newest year with a booking, which is wherever
  // the furthest-ahead reservation happens to check out
  const thisYear = currentYear();
  const picked = Number(typeof query.year === "string" ? query.year : NaN);
  const year = years.includes(picked) ? picked : thisYear;
  const listings = listGuestyListings();
  const listingId = typeof query.listing === "string" && query.listing ? query.listing : undefined;
  const currency = moneyCurrency();
  const months = revenueByMonth(year, listingId);
  const formulas = commissionFormulas(year, listingId);
  const sync = lastSync();

  const sum = (f: (m: (typeof months)[number]) => number) => months.reduce((a, m) => a + f(m), 0);
  const totals = {
    revenue: sum((m) => m.revenue),
    commission: sum((m) => m.commission),
    cleaning: sum((m) => m.cleaning),
    stays: sum((m) => m.stays),
    missing: sum((m) => m.missingCommission),
    rateCommission: sum((m) => m.rateCommission),
    rateBase: sum((m) => m.rateBase),
  };
  // what Coralux itself makes: its commission, and the cleaning fee it collects
  const earned = totals.commission + totals.cleaning;
  // Guesty works commission out on net income (the fare after channel fees);
  // measured against the whole fare it looks smaller than it is
  const commissionNote = totals.missing
    ? `${totals.missing} ${totals.missing === 1 ? "stay" : "stays"} with no commission from Guesty`
    : totals.rateBase
      ? `${percent(totals.rateCommission, totals.rateBase)} of net income`
      : `${percent(totals.commission, totals.revenue)} of revenue`;
  const everythingBlank = totals.stays > 0 && totals.revenue === 0 && totals.cleaning === 0;

  return (
    <>
      <PageHeader
        eyebrow="Revenue"
        title={`Income in ${year}`}
        blurb="Revenue, Coralux commission and cleaning fees by month, from Guesty. Counted in the month of check-out; canceled bookings left out."
        actions={
          <div className="flex items-center gap-2">
            <AutoSubmitForm>
              <div className="flex gap-2">
                <select name="year" defaultValue={String(year)} className="select w-auto">
                  {years.map((y) => (
                    <option key={y} value={y}>{y}</option>
                  ))}
                </select>
                <select name="listing" defaultValue={listingId ?? ""} className="select w-auto">
                  <option value="">All properties</option>
                  {listings.map((l) => (
                    <option key={l.guesty_id} value={l.guesty_id}>{l.nickname ?? l.name}</option>
                  ))}
                </select>
              </div>
            </AutoSubmitForm>
            <GuestySyncButton />
          </div>
        }
      />

      {everythingBlank && (
        <div className="panel p-4 mb-5 text-sm">
          Guesty sent these bookings without money figures. Press the sync button once
          to pull them in — bookings synced before this page existed have no amounts yet.
        </div>
      )}

      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-3 mb-5">
        <Stat
          label="Revenue"
          value={cash(totals.revenue, currency)}
          note={`${totals.stays} ${totals.stays === 1 ? "stay" : "stays"} · cleaning not included`}
        />
        <Stat label="Commission" value={cash(totals.commission, currency)} note={commissionNote} />
        <Stat label="Cleaning fees" value={cash(totals.cleaning, currency)} note="collected from guests" />
        <Stat
          label="Coralux total"
          value={cash(earned, currency)}
          note="commission + cleaning fees"
          strong
        />
      </div>

      <Card title={`Month by month — ${year}`}>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left" style={{ color: "var(--ink-3)" }}>
                <th className="py-2 pr-4 font-medium">Month</th>
                <th className="py-2 pr-4 font-medium text-right">Stays</th>
                <th className="py-2 pr-4 font-medium text-right">Revenue</th>
                <th className="py-2 pr-4 font-medium text-right">Commission</th>
                <th className="py-2 pr-4 font-medium text-right">Cleaning fees</th>
                <th className="py-2 font-medium text-right" style={{ color: "var(--ink-2)" }}>
                  Coralux total
                </th>
              </tr>
            </thead>
            <tbody>
              {months.map((m, i) => (
                <tr key={m.month} className="border-t tabular-nums" style={{ borderColor: "var(--line)" }}>
                  <td className="py-2 pr-4">{MONTHS[i]}</td>
                  <td className="py-2 pr-4 text-right">{m.stays || "—"}</td>
                  <td className="py-2 pr-4 text-right">{m.stays ? cash(m.revenue, currency, true) : "—"}</td>
                  <td className="py-2 pr-4 text-right">{m.stays ? cash(m.commission, currency, true) : "—"}</td>
                  <td className="py-2 pr-4 text-right">{m.stays ? cash(m.cleaning, currency, true) : "—"}</td>
                  <td className="py-2 text-right font-medium">
                    {m.stays ? cash(m.commission + m.cleaning, currency, true) : "—"}
                  </td>
                </tr>
              ))}
              <tr className="border-t font-semibold tabular-nums" style={{ borderColor: "var(--line)" }}>
                <td className="py-2 pr-4">Total</td>
                <td className="py-2 pr-4 text-right">{totals.stays}</td>
                <td className="py-2 pr-4 text-right">{cash(totals.revenue, currency, true)}</td>
                <td className="py-2 pr-4 text-right">{cash(totals.commission, currency, true)}</td>
                <td className="py-2 pr-4 text-right">{cash(totals.cleaning, currency, true)}</td>
                <td className="py-2 text-right">{cash(earned, currency, true)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      {formulas.length > 0 && (
        <p className="text-xs mt-3" style={{ color: "var(--ink-3)" }}>
          Guesty works commission out as{" "}
          {formulas.map((f, i) => (
            <span key={f.formula} title={f.formula}>
              {i > 0 && " · "}
              <strong style={{ color: "var(--ink-2)" }}>{prettyFormula(f.formula)}</strong> on{" "}
              {f.stays} {f.stays === 1 ? "stay" : "stays"}
            </span>
          ))}
          .
        </p>
      )}

      <p className="text-xs mt-3" style={{ color: "var(--ink-3)" }}>
        {sync?.last_run_at ? `Last synced ${timeAgo(sync.last_run_at)}.` : "Not synced yet."}
      </p>
    </>
  );
}

/**
 * A headline figure in the app's plain sans-serif with even-width digits,
 * rather than the display serif the dashboard uses: easier to read as money.
 */
function Stat({
  label,
  value,
  note,
  strong,
}: {
  label: string;
  value: string;
  note: string;
  strong?: boolean;
}) {
  return (
    <div
      className="panel p-4"
      style={strong ? { background: "var(--good-bg)", borderColor: "var(--good-fg)" } : undefined}
    >
      <div className="eyebrow mb-1">{label}</div>
      <div
        className="tabular-nums"
        style={{
          fontSize: "1.75rem",
          fontWeight: 600,
          lineHeight: 1.15,
          color: strong ? "var(--good-fg)" : "var(--ink)",
        }}
      >
        {value}
      </div>
      <div className="text-xs mt-1" style={{ color: "var(--ink-3)" }}>{note}</div>
    </div>
  );
}
