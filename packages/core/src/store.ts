import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import {
  AnalyticsEvent,
  AnalyticsEventType,
  AnalyticsSummary,
  AppSurface,
  PaidOrder,
  PreviewLead,
  ShootJob,
  SubjectCard
} from "./types";

interface StoreSchema {
  subjectCards: SubjectCard[];
  shootJobs: ShootJob[];
  orders: PaidOrder[];
  leads: PreviewLead[];
  analyticsEvents: AnalyticsEvent[];
}

const MAX_ANALYTICS_EVENTS = 10000;

export function getDataRoot(): string {
  const configured = process.env.P2V_DATA_DIR;
  if (configured && configured.trim().length > 0) {
    return path.resolve(configured);
  }
  // Anchor inside _APPS/p2v-stream/.p2v-data regardless of which workspace app calls it
  const candidates = [
    path.resolve(process.cwd(), ".p2v-data"),
    path.resolve(process.cwd(), "../../.p2v-data")
  ];
  for (const candidate of candidates) {
    const parent = path.dirname(candidate);
    if (fs.existsSync(path.join(parent, "LOCKS.md"))) {
      return candidate;
    }
  }
  return candidates[0];
}

export function ensureMediaDir(subdir: string): string {
  const full = path.join(getDataRoot(), "media", subdir);
  fs.mkdirSync(full, { recursive: true });
  return full;
}

function getDbPath(): string {
  const root = getDataRoot();
  fs.mkdirSync(root, { recursive: true });
  return path.join(root, "store.json");
}

function readStore(): StoreSchema {
  const dbPath = getDbPath();
  if (!fs.existsSync(dbPath)) {
    return { subjectCards: [], shootJobs: [], orders: [], leads: [], analyticsEvents: [] };
  }
  try {
    const raw = fs.readFileSync(dbPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    return {
      subjectCards: Array.isArray(parsed.subjectCards) ? parsed.subjectCards : [],
      shootJobs: Array.isArray(parsed.shootJobs) ? parsed.shootJobs : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      leads: Array.isArray(parsed.leads) ? parsed.leads : [],
      analyticsEvents: Array.isArray(parsed.analyticsEvents) ? parsed.analyticsEvents : []
    };
  } catch {
    return { subjectCards: [], shootJobs: [], orders: [], leads: [], analyticsEvents: [] };
  }
}

function writeStore(data: StoreSchema): void {
  const dbPath = getDbPath();
  const tmpPath = `${dbPath}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), "utf8");
  fs.renameSync(tmpPath, dbPath);
}

export function listSubjectCards(surface?: AppSurface): SubjectCard[] {
  const store = readStore();
  const list = surface
    ? store.subjectCards.filter((c) => c.surface === surface)
    : store.subjectCards;
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getSubjectCard(id: string): SubjectCard | undefined {
  return readStore().subjectCards.find((c) => c.id === id);
}

export function saveSubjectCard(card: SubjectCard): SubjectCard {
  const store = readStore();
  const idx = store.subjectCards.findIndex((c) => c.id === card.id);
  if (idx >= 0) {
    store.subjectCards[idx] = card;
  } else {
    store.subjectCards.push(card);
  }
  writeStore(store);
  return card;
}

export function listShootJobs(surface?: AppSurface): ShootJob[] {
  const store = readStore();
  const list = surface
    ? store.shootJobs.filter((j) => j.surface === surface)
    : store.shootJobs;
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getShootJob(id: string): ShootJob | undefined {
  return readStore().shootJobs.find((j) => j.id === id);
}

export function saveShootJob(job: ShootJob): ShootJob {
  const store = readStore();
  const idx = store.shootJobs.findIndex((j) => j.id === job.id);
  if (idx >= 0) {
    store.shootJobs[idx] = job;
  } else {
    store.shootJobs.push(job);
  }
  writeStore(store);
  return job;
}

export function listOrders(surface?: AppSurface): PaidOrder[] {
  const store = readStore();
  const list = surface ? store.orders.filter((o) => o.surface === surface) : store.orders;
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function getOrder(id: string): PaidOrder | undefined {
  return readStore().orders.find((o) => o.id === id);
}

export function saveOrder(order: PaidOrder): PaidOrder {
  const store = readStore();
  const idx = store.orders.findIndex((o) => o.id === order.id);
  if (idx >= 0) {
    store.orders[idx] = order;
  } else {
    store.orders.push(order);
  }
  writeStore(store);
  return order;
}

export function listPreviewLeads(surface?: AppSurface): PreviewLead[] {
  const store = readStore();
  const list = surface ? store.leads.filter((l) => l.surface === surface) : store.leads;
  return [...list].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function savePreviewLead(lead: PreviewLead): PreviewLead {
  const store = readStore();
  const idx = store.leads.findIndex((l) => l.id === lead.id);
  if (idx >= 0) {
    store.leads[idx] = lead;
  } else {
    store.leads.push(lead);
  }
  writeStore(store);
  return lead;
}

export interface RecordAnalyticsInput {
  surface: AppSurface;
  event: AnalyticsEventType;
  visitorId: string;
  path?: string;
  referrer?: string;
  utmSource?: string;
  utmMedium?: string;
  utmCampaign?: string;
  meta?: Record<string, string | number>;
}

function normalizeReferrerHost(referrer?: string): string {
  if (!referrer || !referrer.trim()) return "Direct";
  try {
    const u = new URL(referrer);
    return u.hostname.replace(/^www\./, "") || "Direct";
  } catch {
    return referrer.slice(0, 64);
  }
}

export function recordAnalyticsEvent(input: RecordAnalyticsInput): AnalyticsEvent {
  const store = readStore();
  const cleanEvent: AnalyticsEvent = {
    id: `evt_${crypto.randomBytes(6).toString("hex")}`,
    surface: input.surface,
    event: input.event,
    visitorId: (input.visitorId || "anon").slice(0, 64),
    path: (input.path || "/").slice(0, 180),
    referrer: input.referrer ? input.referrer.slice(0, 240) : undefined,
    utmSource: input.utmSource ? input.utmSource.slice(0, 80) : undefined,
    utmMedium: input.utmMedium ? input.utmMedium.slice(0, 80) : undefined,
    utmCampaign: input.utmCampaign ? input.utmCampaign.slice(0, 120) : undefined,
    meta: input.meta,
    createdAt: new Date().toISOString()
  };

  store.analyticsEvents.push(cleanEvent);
  if (store.analyticsEvents.length > MAX_ANALYTICS_EVENTS) {
    store.analyticsEvents = store.analyticsEvents.slice(-MAX_ANALYTICS_EVENTS);
  }
  writeStore(store);
  return cleanEvent;
}

export function getAnalyticsSummary(surface?: AppSurface): AnalyticsSummary {
  const store = readStore();
  const events = surface
    ? store.analyticsEvents.filter((e) => e.surface === surface)
    : store.analyticsEvents;
  const orders = surface ? store.orders.filter((o) => o.surface === surface) : store.orders;
  const shoots = surface ? store.shootJobs.filter((j) => j.surface === surface) : store.shootJobs;

  const now = Date.now();
  const dayMs = 24 * 60 * 60 * 1000;
  const cutoff24h = now - dayMs;
  const cutoff7d = now - 7 * dayMs;

  const allVisitors = new Set<string>();
  const visitors24h = new Set<string>();
  const visitors7d = new Set<string>();
  const lookVisitors = new Set<string>();
  const checkoutVisitors = new Set<string>();

  let totalPageViews = 0;
  let pageViews24h = 0;
  let pageViews7d = 0;
  let checkoutStarts = 0;
  let shootsCreatedEvents = 0;
  let rendersStartedEvents = 0;

  const refCounts = new Map<string, number>();
  const utmCounts = new Map<string, number>();

  // Prepare last 7 UTC dates for daily series
  const dailyMap = new Map<string, { views: number; visitors: Set<string>; checkouts: number }>();
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(now - i * dayMs).toISOString().slice(0, 10);
    dailyMap.set(d, { views: 0, visitors: new Set<string>(), checkouts: 0 });
  }

  for (const ev of events) {
    const ts = Date.parse(ev.createdAt);
    const dayKey = ev.createdAt.slice(0, 10);
    const bucket = dailyMap.get(dayKey);

    allVisitors.add(ev.visitorId);
    if (ts >= cutoff24h) visitors24h.add(ev.visitorId);
    if (ts >= cutoff7d) visitors7d.add(ev.visitorId);

    if (ev.event === "page_view") {
      totalPageViews += 1;
      if (ts >= cutoff24h) pageViews24h += 1;
      if (ts >= cutoff7d) pageViews7d += 1;
      if (bucket) {
        bucket.views += 1;
        bucket.visitors.add(ev.visitorId);
      }
      const refHost = normalizeReferrerHost(ev.referrer);
      refCounts.set(refHost, (refCounts.get(refHost) || 0) + 1);
      if (ev.utmCampaign || ev.utmSource) {
        const label = [ev.utmSource, ev.utmCampaign].filter(Boolean).join(" / ");
        utmCounts.set(label, (utmCounts.get(label) || 0) + 1);
      }
    } else if (ev.event === "look_select") {
      lookVisitors.add(ev.visitorId);
    } else if (ev.event === "checkout_start") {
      checkoutStarts += 1;
      checkoutVisitors.add(ev.visitorId);
      if (bucket) bucket.checkouts += 1;
    } else if (ev.event === "shoot_created") {
      shootsCreatedEvents += 1;
    } else if (ev.event === "render_started") {
      rendersStartedEvents += 1;
    }
  }

  const paidOrders = orders.filter((o) => o.status === "paid" || o.status === "consumed").length;
  const shootsCreated = Math.max(shootsCreatedEvents, shoots.length);
  const rendersStarted = Math.max(
    rendersStartedEvents,
    shoots.filter((j) => ["rendering_motion", "motion_ready", "assembled"].includes(j.status)).length
  );

  const uniqueVisitors = allVisitors.size;
  const pct = (num: number, den: number) => (den > 0 ? Math.round((num / den) * 1000) / 10 : 0);

  const topReferrers = Array.from(refCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([source, count]) => ({ source, count }));

  const topUtmCampaigns = Array.from(utmCounts.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 8)
    .map(([campaign, count]) => ({ campaign, count }));

  const dailySeries = Array.from(dailyMap.entries()).map(([date, d]) => ({
    date,
    views: d.views,
    visitors: d.visitors.size,
    checkouts: d.checkouts
  }));

  return {
    totalPageViews,
    uniqueVisitors,
    pageViews24h,
    uniqueVisitors24h: visitors24h.size,
    pageViews7d,
    uniqueVisitors7d: visitors7d.size,
    funnel: {
      visitors: uniqueVisitors,
      lookInteractions: lookVisitors.size,
      checkoutStarts,
      paidOrders,
      shootsCreated,
      rendersStarted
    },
    conversionRates: {
      visitorToCheckoutPct: pct(checkoutVisitors.size, uniqueVisitors),
      checkoutToPaidPct: pct(paidOrders, checkoutStarts),
      visitorToPaidPct: pct(paidOrders, uniqueVisitors)
    },
    topReferrers,
    topUtmCampaigns,
    dailySeries,
    recentEvents: [...events].slice(-25).reverse()
  };
}
