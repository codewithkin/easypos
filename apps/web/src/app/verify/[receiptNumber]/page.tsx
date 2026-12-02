import type { Metadata } from "next";
import Link from "next/link";
import { BadgeCheck, CircleX, ShieldAlert } from "lucide-react";

import { API_URL } from "@/lib/site";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Verify receipt",
  robots: { index: false, follow: false },
};

interface VerifiedSale {
  receiptNumber: string;
  status: "COMPLETED" | "VOIDED" | "REFUNDED";
  total: number;
  paymentMethod: string;
  createdAt: string;
  branch: { name: string } | null;
  items: { productName: string; quantity: number; total: number }[];
}

const PAYMENT_LABELS: Record<string, string> = {
  CASH: "Cash",
  MOBILE_MONEY: "Mobile money",
  SWIPE: "Swipe",
  CREDIT: "Credit",
};

async function fetchSale(receiptNumber: string): Promise<VerifiedSale | null | "error"> {
  try {
    const res = await fetch(`${API_URL}/api/sales/verify/${encodeURIComponent(receiptNumber)}`, {
      cache: "no-store",
    });
    if (res.status === 404) return null;
    if (!res.ok) return "error";
    return (await res.json()) as VerifiedSale;
  } catch {
    return "error";
  }
}

const money = (n: number) =>
  n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });

export default async function VerifyReceiptPage({
  params,
}: {
  params: Promise<{ receiptNumber: string }>;
}) {
  const { receiptNumber } = await params;
  const sale = await fetchSale(receiptNumber);

  return (
    <section className="mx-auto max-w-lg px-4 py-16 sm:py-24">
      {sale === "error" ? (
        <Result
          icon={<ShieldAlert className="h-8 w-8 text-warning" />}
          title="Couldn't check this receipt"
          body="We couldn't reach EasyPOS just now. Please try again in a moment."
        />
      ) : sale === null ? (
        <Result
          icon={<CircleX className="h-8 w-8 text-destructive" />}
          title="Receipt not found"
          body={`No EasyPOS sale matches receipt #${receiptNumber}. If someone gave you this receipt, ask the shop to confirm it.`}
        />
      ) : (
        <div className="overflow-hidden rounded-3xl border border-border bg-card shadow-sm">
          <div
            className={`flex items-center gap-3 px-6 py-5 ${
              sale.status === "COMPLETED" ? "bg-primary text-primary-foreground" : "bg-destructive text-white"
            }`}
          >
            {sale.status === "COMPLETED" ? <BadgeCheck className="h-7 w-7" /> : <CircleX className="h-7 w-7" />}
            <div>
              <p className="text-lg font-bold">
                {sale.status === "COMPLETED" ? "Genuine receipt" : `This sale was ${sale.status.toLowerCase()}`}
              </p>
              <p className="text-sm opacity-85">Receipt #{sale.receiptNumber}</p>
            </div>
          </div>

          <dl className="grid grid-cols-2 gap-4 px-6 py-5 text-sm">
            <div>
              <dt className="text-muted-foreground">Date</dt>
              <dd className="font-medium text-foreground">
                {new Date(sale.createdAt).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Branch</dt>
              <dd className="font-medium text-foreground">{sale.branch?.name ?? "—"}</dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Paid by</dt>
              <dd className="font-medium text-foreground">
                {PAYMENT_LABELS[sale.paymentMethod] ?? sale.paymentMethod}
              </dd>
            </div>
            <div>
              <dt className="text-muted-foreground">Total</dt>
              <dd className="text-lg font-extrabold text-foreground">{money(sale.total)}</dd>
            </div>
          </dl>

          <ul className="divide-y divide-border border-t border-border px-6">
            {sale.items.map((item, i) => (
              <li key={i} className="flex justify-between gap-4 py-3 text-sm">
                <span className="text-foreground">
                  {item.quantity} × {item.productName}
                </span>
                <span className="font-medium text-foreground">{money(item.total)}</span>
              </li>
            ))}
          </ul>
        </div>
      )}

      <p className="mt-8 text-center text-sm text-muted-foreground">
        Receipts verified by{" "}
        <Link href="/" className="font-semibold text-primary hover:underline">
          EasyPOS
        </Link>{" "}
        — the phone POS for Zimbabwean shops.
      </p>
    </section>
  );
}

function Result({ icon, title, body }: { icon: React.ReactNode; title: string; body: string }) {
  return (
    <div className="rounded-3xl border border-border bg-card p-8 text-center">
      <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-secondary">{icon}</div>
      <h1 className="mt-4 text-xl font-bold text-foreground">{title}</h1>
      <p className="mt-2 text-sm text-muted-foreground">{body}</p>
    </div>
  );
}
