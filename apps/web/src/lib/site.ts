import { PLAN_LIMITS } from "@easypos/types";

export const SITE_URL = "https://easypos.co.zw";

export const API_URL = (
  process.env.NEXT_PUBLIC_SERVER_URL ?? "https://api.easypos.co.zw"
).replace(/\/$/, "");

/** Android download — an EAS build link when provided, else the Play Store listing. */
export const DOWNLOAD_URL =
  process.env.NEXT_PUBLIC_EXPO_PRODUCTION_BUILD_URL ||
  "https://play.google.com/store/apps/details?id=com.cvt.easypos";

export const TRIAL_DAYS = 3;

const n = (v: number) => v.toLocaleString("en-US");

export const PLANS = [
  {
    id: "starter",
    name: "Starter",
    tagline: "One shop, a small team",
    price: PLAN_LIMITS.starter.price,
    popular: false,
    features: [
      `${n(PLAN_LIMITS.starter.monthlyInvoices)} sales / month`,
      `${n(PLAN_LIMITS.starter.products)} products`,
      `${PLAN_LIMITS.starter.users} staff accounts`,
      "1 branch",
      "Bluetooth receipt printing",
      "Offline sales & auto-sync",
    ],
  },
  {
    id: "growth",
    name: "Growth",
    tagline: "Busy shops and second locations",
    price: PLAN_LIMITS.growth.price,
    popular: true,
    features: [
      `${n(PLAN_LIMITS.growth.monthlyInvoices)} sales / month`,
      `${n(PLAN_LIMITS.growth.products)} products`,
      `${PLAN_LIMITS.growth.users} staff accounts`,
      `${PLAN_LIMITS.growth.branches} branches`,
      "Everything in Starter",
    ],
  },
  {
    id: "enterprise",
    name: "Enterprise",
    tagline: "Chains and high-volume retail",
    price: PLAN_LIMITS.enterprise.price,
    popular: false,
    features: [
      `${n(PLAN_LIMITS.enterprise.monthlyInvoices)} sales / month`,
      `${n(PLAN_LIMITS.enterprise.products)} products`,
      `${PLAN_LIMITS.enterprise.users} staff accounts`,
      `${PLAN_LIMITS.enterprise.branches} branches`,
      "Everything in Growth",
    ],
  },
] as const;
