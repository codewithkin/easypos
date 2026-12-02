import Link from "next/link";
import { DOWNLOAD_URL } from "@/lib/site";

const downloadUrl = DOWNLOAD_URL;

const productLinks = [
  { href: "/features" as const, label: "Features" },
  { href: "/pricing" as const, label: "Pricing" },
];

const companyLinks = [
  { href: "/about" as const, label: "About" },
  { href: "/contact" as const, label: "Contact" },
];

const helpLinks = [
  { href: "/#faq", label: "FAQ" },
  { href: "/contact", label: "Contact support" },
];

export default function Footer() {
  return (
    <footer>
      {/* ── Links grid ── */}
      <div className="bg-card">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-10 md:flex-row md:justify-between">
            {/* Brand */}
            <div className="max-w-xs">
              <Link href="/" className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary shadow-sm">
                  <span className="text-sm font-extrabold text-primary-foreground">E</span>
                </div>
                <span className="text-base font-extrabold tracking-tight text-foreground">EasyPOS</span>
              </Link>
              <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
                The phone point-of-sale for Zimbabwean shops. Know every sale,
                print every receipt, keep selling when the network drops.
              </p>
            </div>

            {/* Link columns */}
            <div className="flex flex-wrap gap-10 sm:gap-14">
              <div>
                <h4 className="text-sm font-semibold text-foreground">Product</h4>
                <ul className="mt-3 space-y-2.5">
                  {productLinks.map(({ href, label }) => (
                    <li key={label}>
                      <Link
                        href={href}
                        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                  <li>
                    <a
                      href={downloadUrl}
                      className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                    >
                      Download App
                    </a>
                  </li>
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">Company</h4>
                <ul className="mt-3 space-y-2.5">
                  {companyLinks.map(({ href, label }) => (
                    <li key={label}>
                      <Link
                        href={href}
                        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {label}
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h4 className="text-sm font-semibold text-foreground">Help</h4>
                <ul className="mt-3 space-y-2.5">
                  {helpLinks.map(({ href, label }) => (
                    <li key={label}>
                      <a
                        href={href}
                        className="text-sm text-muted-foreground transition-colors hover:text-foreground"
                      >
                        {label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── Bottom bar ── */}
      <div className="border-t border-border bg-card">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-2 px-4 py-4 sm:flex-row sm:px-6 lg:px-8">
          <p className="text-xs text-muted-foreground">
            © {new Date().getFullYear()} Christus Veritas Technologies. All rights reserved.
          </p>
        </div>
      </div>
    </footer>
  );
}
