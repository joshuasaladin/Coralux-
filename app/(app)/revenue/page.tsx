import GuestySyncButton from "@/components/GuestySyncButton";
import AutoSubmitForm from "@/components/AutoSubmitForm";
import { Card, PageHeader } from "@/components/ui";
import { lastSync, listGuestyListings, moneyCurrency, revenueByMonth, revenueYears } from "@/lib/guesty";
import { requireSection } from "@/lib/permissions";
import { compactMoney, money, timeAgo } from "@/lib/format";

export const dynamic = "force-dynamic";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export default async function RevenuePage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  await requireSection("revenue", "manager");

  const query = await searchParams;
  const years = revenueYears();
  const year = Number(typeof query.year === "string" ? query.year : years[0]) || years[0];
  const listings = listGuestyListings();
  const listingId = typeof query.listing === "string" && query.listing ? query.listing : undefined;
  const currency = moneyCurrency();
  const months = revenueByMonth(year, listingId);
  const sync = lastSync();

  const sum = (f: (m: (typeof months)[number]) => number) => months.reduce((a, m) => a + f(m), 0);
  const totals = {
    revenue: sum((m) => m.revenue),
    commission: sum((m) => m.commission),
    cleaning: sum((m) => m.cleaning),
    stays: sum((m) => m.stays),
    missing: sum((m) => m.missingCommission),
  };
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

      <div className="grid sm:grid-cols-3 gap-3 mb-5">
        <Stat label="Revenue" value={compactMoney(totals.revenue, currency)} note={`${totals.stays} stays`} />
        <Stat
          label="Commission"
          value={compactMoney(totals.commission, currency)}
          note={totals.missing ? `${totals.missing} stays with no commission from Guesty` : "Coralux management commission"}
        />
        <Stat label="Cleaning fees" value={compactMoney(totals.cleaning, currency)} note="collected from guests" />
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
                <th className="py-2 font-medium text-right">Cleaning fees</th>
              </tr>
            </thead>
            <tbody>
              {months.map((m, i) => (
                <tr key={m.month} className="border-t" style={{ borderColor: "var(--line)" }}>
                  <td className="py-2 pr-4">{MONTHS[i]}</td>
                  <td className="py-2 pr-4 text-right">{m.stays || "—"}</td>
                  <td className="py-2 pr-4 text-right">{m.stays ? money(m.revenue, currency) : "—"}</td>
                  <td className="py-2 pr-4 text-right">{m.stays ? money(m.commission, currency) : "—"}</td>
                  <td className="py-2 text-right">{m.stays ? money(m.cleaning, currency) : "—"}</td>
                </tr>
              ))}
              <tr className="border-t font-semibold" style={{ borderColor: "var(--line)" }}>
                <td className="py-2 pr-4">Total</td>
                <td className="py-2 pr-4 text-right">{totals.stays}</td>
                <td className="py-2 pr-4 text-right">{money(totals.revenue, currency)}</td>
                <td className="py-2 pr-4 text-right">{money(totals.commission, currency)}</td>
                <td className="py-2 text-right">{money(totals.cleaning, currency)}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <p className="text-xs mt-3" style={{ color: "var(--ink-3)" }}>
        {sync?.last_run_at ? `Last synced ${timeAgo(sync.last_run_at)}.` : "Not synced yet."}
      </p>
    </>
  );
}

function Stat({ label, value, note }: { label: string; value: string; note: string }) {
  return (
    <div className="panel p-4">
      <div className="eyebrow mb-1">{label}</div>
      <div className="stat-value">{value}</div>
      <div className="text-xs mt-1" style={{ color: "var(--ink-3)" }}>{note}</div>
    </div>
  );
}
