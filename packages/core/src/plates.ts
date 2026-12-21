import fs from "node:fs";
import path from "node:path";

export interface TemplatePlateAssets {
  templateId: string;
  plates: string[];
  props: string[];
  hasPremadeAssets: boolean;
}

export function getPlatesRootDir(): string {
  const candidates = [
    path.resolve(process.cwd(), "assets", "plates"),
    path.resolve(process.cwd(), "../../assets", "plates"),
    path.resolve(__dirname, "../../../assets/plates")
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return candidates[0];
}

export function resolveTemplatePlateAssets(templateId: string): TemplatePlateAssets {
  const root = getPlatesRootDir();
  const dir = path.join(root, templateId);
  if (!fs.existsSync(dir)) {
    return { templateId, plates: [], props: [], hasPremadeAssets: false };
  }

  const files = fs
    .readdirSync(dir)
    .filter((f) => /\.(png|jpg|jpeg|webp)$/i.test(f))
    .sort();

  const plates = files
    .filter((f) => !f.toLowerCase().startsWith("prop_"))
    .map((f) => path.join(dir, f));
  const props = files
    .filter((f) => f.toLowerCase().startsWith("prop_"))
    .map((f) => path.join(dir, f));

  return {
    templateId,
    plates,
    props,
    hasPremadeAssets: plates.length > 0 || props.length > 0
  };
}

export function listTemplatePlateMap(templateIds: string[]): Record<string, boolean> {
  const out: Record<string, boolean> = {};
  for (const id of templateIds) {
    out[id] = resolveTemplatePlateAssets(id).hasPremadeAssets;
  }
  return out;
}
