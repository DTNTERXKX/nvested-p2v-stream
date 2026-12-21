import fs from "node:fs";
import path from "node:path";
import { AppSurface, PaidOrder, PreviewLead, ShootJob, SubjectCard } from "./types";

interface StoreSchema {
  subjectCards: SubjectCard[];
  shootJobs: ShootJob[];
  orders: PaidOrder[];
  leads: PreviewLead[];
}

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
    return { subjectCards: [], shootJobs: [], orders: [], leads: [] };
  }
  try {
    const raw = fs.readFileSync(dbPath, "utf8");
    const parsed = JSON.parse(raw) as Partial<StoreSchema>;
    return {
      subjectCards: Array.isArray(parsed.subjectCards) ? parsed.subjectCards : [],
      shootJobs: Array.isArray(parsed.shootJobs) ? parsed.shootJobs : [],
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      leads: Array.isArray(parsed.leads) ? parsed.leads : []
    };
  } catch {
    return { subjectCards: [], shootJobs: [], orders: [], leads: [] };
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
