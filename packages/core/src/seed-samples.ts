import fs from "node:fs";
import path from "node:path";
import {
  approveShootKeyframes,
  createSubjectCard,
  generateMockStillPng,
  getDataRoot,
  renderAndAssembleShoot,
  startKeyframeShoot
} from "./index";

interface SamplePhotoSpec {
  folder: string;
  filename: string;
  accentHex: string;
  title: string;
  subjectName: string;
  angleLabel: string;
}

const SAMPLE_UPLOAD_PHOTOS: SamplePhotoSpec[] = [
  // 1. Pet Cinema
  {
    folder: "01_pet_cinema",
    filename: "mochi_front.png",
    accentHex: "#c97b4b",
    title: "SAMPLE UPLOAD · PET",
    subjectName: "Mochi the Corgi",
    angleLabel: "Front Eye-Level Phone Photo"
  },
  {
    folder: "01_pet_cinema",
    filename: "mochi_side.png",
    accentHex: "#b86b3d",
    title: "SAMPLE UPLOAD · PET",
    subjectName: "Mochi the Corgi",
    angleLabel: "Side Profile Coat Markings"
  },
  {
    folder: "01_pet_cinema",
    filename: "mochi_sitting.png",
    accentHex: "#a85d32",
    title: "SAMPLE UPLOAD · PET",
    subjectName: "Mochi the Corgi",
    angleLabel: "Living Room Sitting Shot"
  },
  // 2. Couples Keepsake
  {
    folder: "02_couples_keepsake",
    filename: "maya_portrait.png",
    accentHex: "#b5836b",
    title: "SAMPLE UPLOAD · COUPLE",
    subjectName: "Maya (Partner A)",
    angleLabel: "Natural Daylight Portrait"
  },
  {
    folder: "02_couples_keepsake",
    filename: "jordan_portrait.png",
    accentHex: "#7c8ea6",
    title: "SAMPLE UPLOAD · COUPLE",
    subjectName: "Jordan (Partner B)",
    angleLabel: "Natural Daylight Portrait"
  },
  {
    folder: "02_couples_keepsake",
    filename: "maya_jordan_duo.png",
    accentHex: "#9b7b72",
    title: "SAMPLE UPLOAD · COUPLE",
    subjectName: "Maya & Jordan",
    angleLabel: "Candid Park Duo Photo"
  },
  // 3. Kids Story Maker
  {
    folder: "03_kids_story",
    filename: "leo_smile.png",
    accentHex: "#5d8aa8",
    title: "SAMPLE UPLOAD · KIDS",
    subjectName: "Leo (Age 5)",
    angleLabel: "Warm Window Light Smile"
  },
  {
    folder: "03_kids_story",
    filename: "blue_bunny_plush.png",
    accentHex: "#6c8ebf",
    title: "SAMPLE UPLOAD · TOY",
    subjectName: "Barnaby Blue Plush Bunny",
    angleLabel: "Worn Velvet Stuffed Toy"
  },
  // 4. RPG & Cosplay Lore
  {
    folder: "04_rpg_cosplay",
    filename: "lyra_cosplay_front.png",
    accentHex: "#6d4c93",
    title: "SAMPLE UPLOAD · COSPLAY",
    subjectName: "Lyra the Wood-Elf Ranger",
    angleLabel: "Bedroom Mirror Cosplay Shot"
  },
  {
    folder: "04_rpg_cosplay",
    filename: "lyra_bow_prop.png",
    accentHex: "#4e396b",
    title: "SAMPLE UPLOAD · PROP",
    subjectName: "Carved Ash Longbow",
    angleLabel: "Prop Detail Reference"
  },
  // 5. B2B Lookbook Studio
  {
    folder: "05_b2b_lookbook",
    filename: "sku_hoodie_flatlay.png",
    accentHex: "#334155",
    title: "SAMPLE UPLOAD · FLAT-LAY",
    subjectName: "SKU-HD-480-SLT Boxy Hoodie",
    angleLabel: "Overhead Flat-Lay Garment"
  },
  {
    folder: "05_b2b_lookbook",
    filename: "sku_hoodie_stitch_macro.png",
    accentHex: "#475569",
    title: "SAMPLE UPLOAD · DETAIL",
    subjectName: "SKU-HD-480-SLT Crest + Weave",
    angleLabel: "480gsm French Terry Macro"
  },
  {
    folder: "05_b2b_lookbook",
    filename: "talent_marcus_editorial.png",
    accentHex: "#0f172a",
    title: "SAMPLE UPLOAD · TALENT",
    subjectName: "Marcus (Brand Talent Card)",
    angleLabel: "Full-Length Studio Reference"
  }
];

async function seedAllSamples() {
  process.env.P2V_PROVIDER = "mock";
  const repoRoot = path.resolve(__dirname, "../../..");
  const uploadRoot = path.join(repoRoot, "sample_pack", "upload_photos");
  fs.mkdirSync(uploadRoot, { recursive: true });

  console.log(`1) Generating ${SAMPLE_UPLOAD_PHOTOS.length} ready-to-upload test PNGs in ${uploadRoot}...`);
  for (let i = 0; i < SAMPLE_UPLOAD_PHOTOS.length; i += 1) {
    const spec = SAMPLE_UPLOAD_PHOTOS[i];
    const outPath = path.join(uploadRoot, spec.folder, spec.filename);
    await generateMockStillPng({
      outputPath: outPath,
      accentHex: spec.accentHex,
      title: spec.title,
      angleLabel: spec.angleLabel,
      subjectName: spec.subjectName,
      watermarked: false,
      index: i
    });
  }

  // Reset local store cleanly before seeding fresh sample records
  const dataRoot = getDataRoot();
  fs.rmSync(dataRoot, { recursive: true, force: true });
  fs.mkdirSync(dataRoot, { recursive: true });

  console.log("2) Seeding 5 Subject Cards across all niches...");
  const demoDir = path.join(repoRoot, "sample_pack", "demo_photos");
  const toDataUrl = (filePath: string) => {
    if (!fs.existsSync(filePath)) return undefined;
    return `data:image/jpeg;base64,${fs.readFileSync(filePath).toString("base64")}`;
  };

  const petCard = createSubjectCard({
    surface: "b2c",
    niche: "pet_cinema",
    name: "Mochi the Corgi",
    identityLock: "Tri-color Pembroke Welsh Corgi, crisp white forehead blaze, upright rounded ears, tan cheeks, fluffy white chest",
    photos: [
      {
        filename: "mochi_pet_detective.jpg",
        mimeType: "image/jpeg",
        dataUrl: toDataUrl(path.join(demoDir, "mochi_pet_detective.jpg")),
        role: "primary_subject"
      },
      {
        filename: "mochi_upload.jpg",
        mimeType: "image/jpeg",
        dataUrl: toDataUrl(path.join(demoDir, "mochi_upload.jpg")),
        role: "primary_subject"
      }
    ]
  });

  createSubjectCard({
    surface: "b2c",
    niche: "couples_keepsake",
    name: "Maya & Jordan",
    identityLock: "Maya: warm brown skin, shoulder-length curly black hair, linen cream sundress",
    secondaryLock: "Jordan: athletic build, short fade, tailored navy linen jacket over white tee",
    photos: [
      { filename: "maya_portrait.png", mimeType: "image/png", role: "primary_subject" },
      { filename: "jordan_portrait.png", mimeType: "image/png", role: "secondary_subject" },
      { filename: "maya_jordan_duo.png", mimeType: "image/png", role: "primary_subject" }
    ]
  });

  createSubjectCard({
    surface: "b2c",
    niche: "kids_story",
    name: "Leo & Barnaby Bunny",
    identityLock: "Stylized 3D animated 5-year-old boy with curly dark hair, freckles, yellow striped pajama set",
    secondaryLock: "Worn dusty-blue velvet floppy-eared plush bunny with stitched button nose",
    photos: [
      { filename: "leo_smile.png", mimeType: "image/png", role: "primary_subject" },
      { filename: "blue_bunny_plush.png", mimeType: "image/png", role: "prop_or_toy" }
    ]
  });

  createSubjectCard({
    surface: "b2c",
    niche: "rpg_cosplay",
    name: "Lyra the Wood-Elf Ranger",
    identityLock: "Forest-green hooded leather mantle, braided auburn hair, silver leaf clasp, weathered leather bracers",
    secondaryLock: "Carved ash longbow slung across shoulder",
    photos: [
      { filename: "lyra_cosplay_front.png", mimeType: "image/png", role: "primary_subject" },
      { filename: "lyra_bow_prop.png", mimeType: "image/png", role: "prop_or_toy" }
    ]
  });

  const skuCard = createSubjectCard({
    surface: "b2b",
    niche: "lookbook_studio",
    workspaceId: "ws_streetwear_demo",
    name: "Heavyweight Boxy Hoodie — Washed Slate",
    skuCode: "SKU-HD-480-SLT",
    brandTalentName: "Marcus · 6'1 Athletic Editorial",
    identityLock: "480gsm washed slate French terry boxy hoodie, drop shoulder, tonal embroidered chest crest, brushed gunmetal aglets",
    photos: [
      {
        filename: "marcus_crosswalk_lookbook.jpg",
        mimeType: "image/jpeg",
        dataUrl: toDataUrl(path.join(demoDir, "marcus_crosswalk_lookbook.jpg")),
        role: "brand_model"
      },
      {
        filename: "hoodie_flatlay.jpg",
        mimeType: "image/jpeg",
        dataUrl: toDataUrl(path.join(demoDir, "hoodie_flatlay.jpg")),
        role: "garment_flatlay"
      }
    ]
  });

  console.log("3) Running 1 complete ReelCast (B2C) sample shoot + FFmpeg assembly...");
  const b2cJob = await startKeyframeShoot({
    surface: "b2c",
    subjectCardId: petCard.id,
    templateId: "b2c-pet-detective",
    tier: "paid_pack"
  });
  approveShootKeyframes(b2cJob.id, [
    b2cJob.candidateStills[0].id,
    b2cJob.candidateStills[2].id
  ]);
  await renderAndAssembleShoot(b2cJob.id);

  console.log("4) Running 1 complete Lookbook Studio (B2B) 3-Hook Matrix shoot + FFmpeg assembly...");
  const b2bJob = await startKeyframeShoot({
    surface: "b2b",
    subjectCardId: skuCard.id,
    templateId: "b2b-3hook-matrix",
    tier: "growth"
  });
  approveShootKeyframes(b2bJob.id, [
    b2bJob.candidateStills[0].id,
    b2bJob.candidateStills[1].id,
    b2bJob.candidateStills[3].id
  ]);
  await renderAndAssembleShoot(b2bJob.id);

  // Write a clean manifest JSON for quick test inspection
  const manifestPath = path.join(repoRoot, "sample_pack", "sample_manifest.json");
  fs.writeFileSync(
    manifestPath,
    JSON.stringify(
      {
        seededAt: new Date().toISOString(),
        dataDir: dataRoot,
        uploadPhotosDir: uploadRoot,
        uploadPhotoCount: SAMPLE_UPLOAD_PHOTOS.length,
        seededJobs: {
          reelcastB2C: b2cJob.id,
          lookbookB2B: b2bJob.id
        }
      },
      null,
      2
    ),
    "utf8"
  );

  console.log(`DONE: Seeded 5 Subject Cards, 2 assembled shoots, and ${SAMPLE_UPLOAD_PHOTOS.length} upload PNGs.`);
}

seedAllSamples().catch((err) => {
  console.error("Seed failed:", err);
  process.exit(1);
});
