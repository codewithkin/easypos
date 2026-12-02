"use client";

import Link from "next/link";
import Image from "next/image";
import { motion } from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  Bluetooth,
  Building2,
  Check,
  ChevronDown,
  CreditCard,
  Eye,
  NotebookPen,
  Printer,
  QrCode,
  ShieldCheck,
  Smartphone,
  Tags,
  UserCheck,
  Users,
  WifiOff,
  Zap,
} from "lucide-react";

import { DOWNLOAD_URL, PLANS, TRIAL_DAYS } from "@/lib/site";

const fadeUp = {
  hidden: { opacity: 0, y: 24 },
  visible: { opacity: 1, y: 0 },
};

const inView = {
  initial: "hidden",
  whileInView: "visible",
  viewport: { once: true, margin: "-80px" },
  variants: fadeUp,
  transition: { duration: 0.5 },
} as const;

// ── Content ─────────────────────────────────────────────────────────

const heroPoints = ["No card needed", "Works without network", "Set up in 10 minutes"];

const payments = [
  { icon: Banknote, label: "Cash" },
  { icon: Smartphone, label: "EcoCash" },
  { icon: Smartphone, label: "OneMoney" },
  { icon: CreditCard, label: "Swipe" },
  { icon: NotebookPen, label: "Credit / on account" },
];

const problems = [
  {
    icon: Eye,
    pain: "“Business was slow today.”",
    fix: "Every sale is logged against the cashier who made it, with time, items and payment method. Check today's takings from anywhere — before you even get to the shop.",
  },
  {
    icon: WifiOff,
    pain: "The network is down, so the till is down.",
    fix: "EasyPOS keeps selling offline. Sales queue safely on the phone and sync automatically the moment you're back online. Nothing gets lost.",
  },
  {
    icon: NotebookPen,
    pain: "Month-end means a weekend with the notebook.",
    fix: "Your sales history, totals and payment breakdown are already done. No more adding up exercise books or chasing missing receipts.",
  },
];

const features = [
  {
    icon: Zap,
    title: "Checkout in seconds",
    body: "Tap products, adjust quantities, take payment. Built for queues, not for accountants.",
  },
  {
    icon: Printer,
    title: "Prints on cheap Bluetooth printers",
    body: "Works with most 58mm/80mm ESC/POS printers. Pair once — EasyPOS remembers it for every sale after.",
  },
  {
    icon: QrCode,
    title: "Receipts that can't be faked",
    body: "Each receipt carries a QR code. Scan it to confirm the sale is real — perfect for returns and deliveries.",
  },
  {
    icon: UserCheck,
    title: "Staff accounts & roles",
    body: "Give cashiers their own login. Admins, managers and staff only see what they need to.",
  },
  {
    icon: Tags,
    title: "Retail & wholesale prices",
    body: "Set extra prices per product — wholesale, bulk, VIP — and pick the right one at checkout.",
  },
  {
    icon: Building2,
    title: "More than one shop",
    body: "Add branches, assign staff to each one, and run every location from the same account.",
  },
  {
    icon: Users,
    title: "Customers & credit",
    body: "Save regular customers, sell on credit, and know exactly who owes you what.",
  },
  {
    icon: ShieldCheck,
    title: "Backed up automatically",
    body: "Lose or break the phone? Log in on a new one and your products, sales and team are all there.",
  },
];

const steps = [
  {
    title: "Download & create your shop",
    body: "Install EasyPOS on any Android phone and register. Your free trial starts immediately.",
  },
  {
    title: "Add products & staff",
    body: "Add what you sell with prices and photos, then invite your cashiers with their own logins.",
  },
  {
    title: "Start selling",
    body: "Ring up sales, print receipts and watch your numbers update in real time.",
  },
];

const testimonials = [
  {
    quote:
      "EasyPOS completely transformed how I run my shop. I used to track everything in a notebook - now I get daily summaries right on my phone.",
    name: "Tatenda M.",
    business: "Grocery Store Owner, Harare",
  },
  {
    quote:
      "Setting up was so simple. I had my products loaded and was making sales on the same day. The team management feature is a game-changer.",
    name: "Blessing K.",
    business: "Fashion Boutique, Bulawayo",
  },
];

const faqs = [
  {
    q: "Do I need special hardware?",
    a: "No. EasyPOS runs on the Android phone you already have. A Bluetooth thermal receipt printer is optional — most 58mm/80mm models sold locally work.",
  },
  {
    q: "What happens when there's no network?",
    a: "Keep selling. Sales are stored on the phone and sync to your account automatically once the connection is back.",
  },
  {
    q: "Can my cashiers see my profits or change prices?",
    a: "Only if you let them. Staff accounts can make sales; managers and admins control products, prices, team and reports.",
  },
  {
    q: "What happens after the free trial?",
    a: `Your ${TRIAL_DAYS}-day trial includes everything on the plan you pick. After that, choose a monthly plan to keep selling. Your data stays safe either way.`,
  },
  {
    q: "Can I use it in more than one shop?",
    a: "Yes. Growth and Enterprise plans support multiple branches, each with its own staff and sales.",
  },
];

// ── Small building blocks ─────────────────────────────────────────

function DownloadButton({ variant = "dark" }: { variant?: "dark" | "light" }) {
  return (
    <a
      href={DOWNLOAD_URL}
      target="_blank"
      rel="noopener noreferrer"
      className={
        variant === "dark"
          ? "inline-flex h-[52px] items-center gap-3 rounded-xl bg-foreground px-6 text-background shadow-lg transition hover:opacity-90"
          : "inline-flex h-[52px] items-center gap-3 rounded-xl bg-white px-6 text-foreground shadow-lg transition hover:bg-white/90"
      }
    >
      <Smartphone className="h-5 w-5" />
      <span className="text-left leading-none">
        <span className="block text-[10px] font-normal opacity-60">Free {TRIAL_DAYS}-day trial</span>
        <span className="block text-sm font-bold">Get it on Android</span>
      </span>
    </a>
  );
}

function Eyebrow({ children }: { children: React.ReactNode }) {
  return (
    <span className="inline-flex rounded-full bg-primary/10 px-3 py-1 text-xs font-semibold text-primary">
      {children}
    </span>
  );
}

function Phone({ src, alt, className = "" }: { src: string; alt: string; className?: string }) {
  return (
    <div
      className={`overflow-hidden rounded-[2.2rem] border-[7px] border-foreground/90 bg-foreground shadow-2xl ${className}`}
    >
      <div className="relative aspect-[9/19.5] bg-white">
        <Image src={src} alt={alt} fill sizes="280px" className="object-cover object-top" />
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────

export default function Home() {
  return (
    <div className="overflow-hidden">
      {/* ── Hero ── */}
      <section className="relative bg-gradient-to-b from-primary/[0.07] via-background to-background">
        <div className="mx-auto grid max-w-7xl items-center gap-12 px-4 pt-14 pb-16 sm:px-6 sm:pt-20 lg:grid-cols-[1.15fr_1fr] lg:px-8 lg:pb-24">
          <motion.div initial="hidden" animate="visible" variants={fadeUp} transition={{ duration: 0.5 }}>
            <Eyebrow>Built in Zimbabwe, for Zimbabwean shops</Eyebrow>
            <h1 className="mt-5 text-4xl font-extrabold leading-[1.05] tracking-tight text-foreground sm:text-5xl lg:text-6xl">
              Know every sale.
              <br />
              <span className="text-primary">Even when you're not in the shop.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg text-muted-foreground">
              EasyPOS turns your Android phone into a complete till. Ring up sales in seconds,
              print receipts on any Bluetooth printer, and see exactly what every cashier sold —
              in real time, from anywhere.
            </p>

            <div className="mt-8 flex flex-col gap-3 sm:flex-row sm:items-center">
              <DownloadButton />
              <Link
                href="/pricing"
                className="inline-flex h-[52px] items-center justify-center gap-2 rounded-xl border border-border bg-background px-6 text-sm font-semibold text-foreground transition hover:bg-secondary"
              >
                See pricing — from ${PLANS[0].price}/mo
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>

            <ul className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-muted-foreground">
              {heroPoints.map((p) => (
                <li key={p} className="flex items-center gap-1.5">
                  <Check className="h-4 w-4 text-primary" />
                  {p}
                </li>
              ))}
            </ul>
          </motion.div>

          <motion.div
            className="relative mx-auto flex w-full max-w-md justify-center"
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6, delay: 0.15 }}
          >
            <div className="absolute inset-x-6 top-10 bottom-0 -z-10 rounded-[3rem] bg-primary/15 blur-3xl" />
            <Phone
              src="/screenshots/dashboard/sales-list.jpg"
              alt="EasyPOS home screen with today's revenue and recent sales"
              className="w-[230px] sm:w-[260px]"
            />
            <Phone
              src="/screenshots/dashboard/dashboard-home.jpg"
              alt="Sales list showing each sale with payment method and cashier"
              className="absolute -right-2 top-16 hidden w-[180px] rotate-6 sm:block"
            />
            <div className="absolute -left-2 bottom-10 hidden rounded-2xl border border-border bg-background/95 p-4 shadow-xl backdrop-blur sm:block">
              <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
                <WifiOff className="h-3.5 w-3.5" /> Offline
              </div>
              <div className="mt-1 text-sm font-bold text-foreground">3 sales saved</div>
              <div className="text-xs text-primary">Will sync automatically</div>
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Payments strip ── */}
      <section className="border-y border-border bg-background">
        <div className="mx-auto flex max-w-7xl flex-col items-center gap-4 px-4 py-6 sm:px-6 md:flex-row md:justify-between lg:px-8">
          <span className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
            Take every way your customers pay
          </span>
          <ul className="flex flex-wrap items-center justify-center gap-x-6 gap-y-2">
            {payments.map(({ icon: Icon, label }) => (
              <li key={label} className="flex items-center gap-1.5 text-sm font-semibold text-foreground/70">
                <Icon className="h-4 w-4 text-primary" />
                {label}
              </li>
            ))}
          </ul>
        </div>
      </section>

      {/* ── Problems → fixes ── */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <motion.div {...inView} className="mx-auto max-w-2xl text-center">
          <Eyebrow>Why shop owners switch</Eyebrow>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Stop losing money you can't see
          </h2>
          <p className="mt-4 text-lg text-muted-foreground">
            Most shops don't lose money on big mistakes. They lose it a few dollars at a time —
            unrecorded sales, lost receipts, and guesswork at month-end.
          </p>
        </motion.div>

        <div className="mt-14 grid gap-6 md:grid-cols-3">
          {problems.map(({ icon: Icon, pain, fix }, i) => (
            <motion.div
              key={pain}
              {...inView}
              transition={{ duration: 0.5, delay: i * 0.08 }}
              className="flex flex-col rounded-2xl border border-border bg-card p-6"
            >
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-primary/10">
                <Icon className="h-5 w-5 text-primary" />
              </div>
              <p className="mt-5 text-lg font-bold text-foreground">{pain}</p>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{fix}</p>
            </motion.div>
          ))}
        </div>
      </section>

      {/* ── Feature showcase ── */}
      <section className="bg-secondary/40">
        <div className="mx-auto grid max-w-7xl items-center gap-14 px-4 py-20 sm:px-6 lg:grid-cols-2 lg:px-8 lg:py-28">
          <motion.div {...inView} className="order-2 flex justify-center gap-5 lg:order-1">
            <Phone
              src="/screenshots/sales/sale-receipt.jpg"
              alt="Completed sale with tendered amount, change and a one-tap Print button"
              className="w-[200px] sm:w-[230px]"
            />
            <Phone
              src="/screenshots/products/products-list.jpg"
              alt="Product editor with selling price, cost price and extra wholesale prices"
              className="mt-12 hidden w-[200px] sm:block sm:w-[230px]"
            />
          </motion.div>

          <motion.div {...inView} className="order-1 lg:order-2">
            <Eyebrow>Made for the counter</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              A sale in three taps. A receipt in three seconds.
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Pick the products, choose how the customer paid, print. EasyPOS remembers your
              printer, so there's nothing to set up between customers.
            </p>
            <ul className="mt-8 space-y-4">
              {[
                ["Bluetooth printing that just works", "Pair once. Every receipt after goes straight to your printer."],
                ["QR-verified receipts", "Customers and staff can scan any receipt to confirm it's genuine."],
                ["Change calculated for you", "Enter what the customer handed over — EasyPOS does the maths."],
              ].map(([title, body]) => (
                <li key={title} className="flex gap-3">
                  <BadgeCheck className="mt-0.5 h-5 w-5 shrink-0 text-primary" />
                  <div>
                    <p className="font-semibold text-foreground">{title}</p>
                    <p className="text-sm text-muted-foreground">{body}</p>
                  </div>
                </li>
              ))}
            </ul>
          </motion.div>
        </div>
      </section>

      {/* ── Feature grid ── */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <motion.div {...inView} className="mx-auto max-w-2xl text-center">
          <Eyebrow>Everything in one app</Eyebrow>
          <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
            Everything a shop needs. Nothing it doesn't.
          </h2>
        </motion.div>
        <div className="mt-14 grid gap-x-8 gap-y-10 sm:grid-cols-2 lg:grid-cols-4">
          {features.map(({ icon: Icon, title, body }, i) => (
            <motion.div key={title} {...inView} transition={{ duration: 0.5, delay: (i % 4) * 0.06 }}>
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
                <Icon className="h-5 w-5" />
              </div>
              <h3 className="mt-4 font-bold text-foreground">{title}</h3>
              <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{body}</p>
            </motion.div>
          ))}
        </div>
        <div className="mt-12 text-center">
          <Link href="/features" className="inline-flex items-center gap-1.5 text-sm font-semibold text-primary hover:underline">
            See all features <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>

      {/* ── How it works ── */}
      <section className="bg-foreground text-background">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-24">
          <motion.div {...inView} className="max-w-2xl">
            <span className="inline-flex rounded-full bg-primary/20 px-3 py-1 text-xs font-semibold text-primary">
              Up and running today
            </span>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-4xl">
              From download to first sale in under 10 minutes
            </h2>
          </motion.div>
          <ol className="mt-12 grid gap-6 md:grid-cols-3">
            {steps.map((s, i) => (
              <motion.li
                key={s.title}
                {...inView}
                transition={{ duration: 0.5, delay: i * 0.08 }}
                className="rounded-2xl border border-background/10 bg-background/5 p-6"
              >
                <span className="text-sm font-bold text-primary">Step {i + 1}</span>
                <h3 className="mt-2 text-lg font-bold">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-background/70">{s.body}</p>
              </motion.li>
            ))}
          </ol>
        </div>
      </section>

      {/* ── Testimonials ── */}
      <section className="mx-auto max-w-5xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <motion.h2
          {...inView}
          className="text-center text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
        >
          Shop owners sleep better
        </motion.h2>
        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {testimonials.map((t) => (
            <motion.figure key={t.name} {...inView} className="rounded-2xl border border-border bg-card p-7">
              <blockquote className="text-lg leading-relaxed text-foreground">“{t.quote}”</blockquote>
              <figcaption className="mt-6 flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-full bg-primary/10 text-sm font-bold text-primary">
                  {t.name[0]}
                </span>
                <span>
                  <span className="block text-sm font-semibold text-foreground">{t.name}</span>
                  <span className="block text-xs text-muted-foreground">{t.business}</span>
                </span>
              </figcaption>
            </motion.figure>
          ))}
        </div>
      </section>

      {/* ── Pricing ── */}
      <section className="bg-secondary/40">
        <div className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
          <motion.div {...inView} className="mx-auto max-w-2xl text-center">
            <Eyebrow>Pricing</Eyebrow>
            <h2 className="mt-4 text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl">
              Less than a day's lost sales
            </h2>
            <p className="mt-4 text-lg text-muted-foreground">
              Try any plan free for {TRIAL_DAYS} days. No card, no contract — pay monthly, cancel anytime.
            </p>
          </motion.div>
          <div className="mt-14 grid gap-6 lg:grid-cols-3">
            {PLANS.map((plan) => (
              <motion.div
                key={plan.id}
                {...inView}
                className={`relative flex flex-col rounded-2xl border bg-card p-7 ${
                  plan.popular ? "border-primary shadow-xl shadow-primary/10 ring-1 ring-primary" : "border-border"
                }`}
              >
                {plan.popular && (
                  <span className="absolute -top-3 left-7 rounded-full bg-primary px-3 py-1 text-xs font-bold text-primary-foreground">
                    Most popular
                  </span>
                )}
                <h3 className="text-lg font-bold text-foreground">{plan.name}</h3>
                <p className="text-sm text-muted-foreground">{plan.tagline}</p>
                <p className="mt-5">
                  <span className="text-4xl font-extrabold text-foreground">${plan.price}</span>
                  <span className="text-sm text-muted-foreground"> / month</span>
                </p>
                <ul className="mt-6 flex-1 space-y-3">
                  {plan.features.map((f) => (
                    <li key={f} className="flex items-start gap-2.5 text-sm text-foreground">
                      <Check className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
                      {f}
                    </li>
                  ))}
                </ul>
                <a
                  href={DOWNLOAD_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={`mt-8 inline-flex h-11 items-center justify-center rounded-xl text-sm font-semibold transition ${
                    plan.popular
                      ? "bg-primary text-primary-foreground hover:bg-primary/90"
                      : "border border-border bg-background text-foreground hover:bg-secondary"
                  }`}
                >
                  Start free trial
                </a>
              </motion.div>
            ))}
          </div>
          <p className="mt-8 text-center text-sm text-muted-foreground">
            <Link href="/pricing" className="font-semibold text-primary hover:underline">
              Compare plans in detail →
            </Link>
          </p>
        </div>
      </section>

      {/* ── FAQ ── */}
      <section id="faq" className="mx-auto max-w-3xl scroll-mt-20 px-4 py-20 sm:px-6 lg:px-8 lg:py-28">
        <motion.h2
          {...inView}
          className="text-center text-3xl font-extrabold tracking-tight text-foreground sm:text-4xl"
        >
          Questions shop owners ask
        </motion.h2>
        <div className="mt-10 divide-y divide-border rounded-2xl border border-border bg-card">
          {faqs.map((f) => (
            <details key={f.q} className="group px-6 py-5 [&_summary::-webkit-details-marker]:hidden">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-semibold text-foreground">
                {f.q}
                <ChevronDown className="h-4 w-4 shrink-0 text-muted-foreground transition group-open:rotate-180" />
              </summary>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
            </details>
          ))}
        </div>
        <p className="mt-6 text-center text-sm text-muted-foreground">
          Still unsure?{" "}
          <Link href="/contact" className="font-semibold text-primary hover:underline">
            Talk to us
          </Link>
          .
        </p>
      </section>

      {/* ── Final CTA ── */}
      <section className="px-4 pb-20 sm:px-6 lg:px-8">
        <motion.div
          {...inView}
          className="relative mx-auto max-w-6xl overflow-hidden rounded-3xl bg-primary px-6 py-14 text-center text-primary-foreground sm:px-12"
        >
          <div className="pointer-events-none absolute -right-20 -top-20 h-72 w-72 rounded-full bg-white/10 blur-2xl" />
          <Bluetooth className="mx-auto h-8 w-8 opacity-80" />
          <h2 className="mx-auto mt-4 max-w-2xl text-3xl font-extrabold tracking-tight sm:text-4xl">
            Your next sale could be on EasyPOS in 10 minutes
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-primary-foreground/85">
            Download the app, add a few products and ring up your first sale today. Free for{" "}
            {TRIAL_DAYS} days.
          </p>
          <div className="mt-8 flex justify-center">
            <DownloadButton variant="light" />
          </div>
        </motion.div>
      </section>
    </div>
  );
}
