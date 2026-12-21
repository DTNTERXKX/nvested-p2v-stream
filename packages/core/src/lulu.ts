import fs from "node:fs";

const DISTRO_HUB_LULU_B64_PATH =
  "C:\\Users\\booba\\Downloads\\distro_hub\\lulu_api_bas264_api_key.txt";
const DISTRO_HUB_LULU_PAIR_PATH =
  "C:\\Users\\booba\\Downloads\\distro_hub\\lulu_api_client_secret_api_keys.txt";

// 8.5x8.5" Full Color Premium, Casewrap Hardcover (CW), 80# Coated White, Matte Finish (verified live on Lulu API)
export const LULU_HARDCOVER_POD_PACKAGE_ID = "0850X0850FCPRECW080CW444MXX";
export const LULU_CONTACT_EMAIL =
  process.env.LULU_CONTACT_EMAIL?.trim() || "admin@nvestedreality.com";
const LULU_USER_AGENT = "NVESTED-Reality-PrintClient/1.0";

export interface LuluStatus {
  available: boolean;
  sandbox: boolean;
  contactEmail: string;
  podPackageId: string;
  keySource: "env" | "distro_hub" | "none";
}

export interface LuluShippingAddress {
  name: string;
  street1: string;
  street2?: string;
  city: string;
  state_code: string;
  postal_code: string;
  country_code: string;
  phone_number: string;
}

export interface LuluPrintJobResult {
  mode: "lulu_live" | "lulu_sandbox" | "queued_for_credentials";
  printJobId: string;
  status: string;
  contactEmail: string;
  podPackageId: string;
  note: string;
}

function getLuluBaseUrl(): { baseUrl: string; sandbox: boolean } {
  const sandbox = process.env.LULU_USE_SANDBOX === "true";
  return {
    baseUrl: sandbox ? "https://api.sandbox.lulu.com" : "https://api.lulu.com",
    sandbox
  };
}

function cleanBasicToken(raw: string): string {
  const lines = raw
    .split(/\r?\n/)
    .map((ln) => ln.trim())
    .filter(Boolean);
  let token = lines[lines.length - 1] || "";
  if (token.toLowerCase().startsWith("basic ")) {
    token = token.slice(6).trim();
  }
  if (token.includes(":") && !token.endsWith("=")) {
    token = token.split(":").slice(1).join(":").trim();
  }
  return token;
}

/**
 * Resolves Lulu Print API Basic Auth token strictly at runtime.
 * Priority: LULU_API_BASE64 env -> LULU_CLIENT_KEY+LULU_CLIENT_SECRET env -> distro_hub files.
 */
function resolveLuluBasicAuth(): { basicToken?: string; source: LuluStatus["keySource"] } {
  const envB64 = process.env.LULU_API_BASE64?.trim();
  if (envB64) {
    return { basicToken: cleanBasicToken(envB64), source: "env" };
  }

  const envKey = process.env.LULU_CLIENT_KEY?.trim();
  const envSecret = process.env.LULU_CLIENT_SECRET?.trim();
  if (envKey && envSecret) {
    return {
      basicToken: Buffer.from(`${envKey}:${envSecret}`).toString("base64"),
      source: "env"
    };
  }

  const b64Path = process.env.LULU_API_BASE64_FILE || DISTRO_HUB_LULU_B64_PATH;
  if (fs.existsSync(b64Path)) {
    const token = cleanBasicToken(fs.readFileSync(b64Path, "utf8"));
    if (token) {
      return { basicToken: token, source: "distro_hub" };
    }
  }

  if (fs.existsSync(DISTRO_HUB_LULU_PAIR_PATH)) {
    const raw = fs.readFileSync(DISTRO_HUB_LULU_PAIR_PATH, "utf8").trim();
    const lines = raw
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    if (lines.length >= 2) {
      const k = lines[0].includes(":") ? lines[0].split(":").slice(1).join(":").trim() : lines[0];
      const s = lines[1].includes(":") ? lines[1].split(":").slice(1).join(":").trim() : lines[1];
      if (k && s) {
        return { basicToken: Buffer.from(`${k}:${s}`).toString("base64"), source: "distro_hub" };
      }
    }
  }

  return { source: "none" };
}

export function checkLuluStatus(): LuluStatus {
  const resolved = resolveLuluBasicAuth();
  const { sandbox } = getLuluBaseUrl();
  return {
    available: Boolean(resolved.basicToken),
    sandbox,
    contactEmail: LULU_CONTACT_EMAIL,
    podPackageId: LULU_HARDCOVER_POD_PACKAGE_ID,
    keySource: resolved.source
  };
}

async function fetchLuluAccessToken(): Promise<string> {
  const resolved = resolveLuluBasicAuth();
  if (!resolved.basicToken) {
    throw new Error(
      "Lulu Print API credentials not configured. Set LULU_API_BASE64 (or LULU_CLIENT_KEY + LULU_CLIENT_SECRET)."
    );
  }
  const { baseUrl } = getLuluBaseUrl();
  const tokenUrl = `${baseUrl}/auth/realms/glasstree/protocol/openid-connect/token`;

  const res = await fetch(tokenUrl, {
    method: "POST",
    headers: {
      Authorization: `Basic ${resolved.basicToken}`,
      "Content-Type": "application/x-www-form-urlencoded",
      "User-Agent": LULU_USER_AGENT
    },
    body: "grant_type=client_credentials"
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Lulu OAuth token request failed (${res.status}): ${errText.slice(0, 260)}`);
  }

  const data = (await res.json()) as { access_token?: string };
  if (!data.access_token) {
    throw new Error("Lulu OAuth response did not include an access_token.");
  }
  return data.access_token;
}

/**
 * Submits a real 8.5x8.5" Casewrap Hardcover print job to Lulu Print API
 * under contact_email admin@nvestedreality.com.
 */
export async function submitLuluHardcoverPrintJob(params: {
  externalId: string;
  title: string;
  interiorPdfUrl: string;
  coverPdfUrl: string;
  shippingAddress: LuluShippingAddress;
  shippingLevel?: "MAIL" | "PRIORITY_MAIL" | "GROUND_HD" | "EXPEDITED" | "EXPRESS";
  quantity?: number;
}): Promise<LuluPrintJobResult> {
  const resolved = resolveLuluBasicAuth();
  const { baseUrl, sandbox } = getLuluBaseUrl();

  if (!resolved.basicToken) {
    return {
      mode: "queued_for_credentials",
      printJobId: `lulu_pending_${params.externalId}`,
      status: "awaiting_lulu_api_keys",
      contactEmail: LULU_CONTACT_EMAIL,
      podPackageId: LULU_HARDCOVER_POD_PACKAGE_ID,
      note:
        "Print-ready 24-page interior & hardcover wrap PDFs are generated and saved. Add LULU_API_BASE64 (or LULU_CLIENT_KEY + LULU_CLIENT_SECRET) in environment variables to auto-dispatch to Lulu Print API."
    };
  }

  const accessToken = await fetchLuluAccessToken();
  const payload = {
    contact_email: LULU_CONTACT_EMAIL,
    external_id: params.externalId,
    shipping_level: params.shippingLevel || "MAIL",
    shipping_address: {
      name: params.shippingAddress.name,
      street1: params.shippingAddress.street1,
      street2: params.shippingAddress.street2 || undefined,
      city: params.shippingAddress.city,
      state_code: params.shippingAddress.state_code,
      postal_code: params.shippingAddress.postal_code,
      country_code: params.shippingAddress.country_code || "US",
      phone_number: params.shippingAddress.phone_number
    },
    line_items: [
      {
        external_id: `${params.externalId}_book_1`,
        title: params.title,
        quantity: Math.max(1, Math.round(params.quantity || 1)),
        printable_normalization: {
          pod_package_id: LULU_HARDCOVER_POD_PACKAGE_ID,
          interior: { source_url: params.interiorPdfUrl },
          cover: { source_url: params.coverPdfUrl }
        }
      }
    ]
  };

  const res = await fetch(`${baseUrl}/print-jobs/`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${accessToken}`,
      "Content-Type": "application/json",
      "User-Agent": LULU_USER_AGENT
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => "");
    throw new Error(`Lulu print-jobs submit failed (${res.status}): ${errText.slice(0, 320)}`);
  }

  const data = (await res.json()) as {
    id?: string | number;
    status?: { name?: string };
  };

  return {
    mode: sandbox ? "lulu_sandbox" : "lulu_live",
    printJobId: String(data.id || params.externalId),
    status: data.status?.name || "CREATED",
    contactEmail: LULU_CONTACT_EMAIL,
    podPackageId: LULU_HARDCOVER_POD_PACKAGE_ID,
    note: `Submitted to Lulu ${sandbox ? "Sandbox" : "Live"} Print API (${LULU_CONTACT_EMAIL}).`
  };
}
