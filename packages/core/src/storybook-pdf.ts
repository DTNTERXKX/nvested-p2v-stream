import fs from "node:fs";
import path from "node:path";
import PDFDocument from "pdfkit";
import { checkGeminiStatus, generateGeminiKeyframeStill } from "./gemini";
import { resolveTemplatePlateAssets } from "./plates";
import { ensureMediaDir, getShootJob, getSubjectCard } from "./store";
import { getTemplateById } from "./templates";
import { AnimationStyle, ShootJob, SubjectCard, TemplatePack } from "./types";

export interface GeneratedStorybookPdfs {
  digitalPdfPath: string;
  digitalPdfUrl: string;
  luluInteriorPdfPath: string;
  luluInteriorPdfUrl: string;
  luluCoverPdfPath: string;
  luluCoverPdfUrl: string;
  pageCount: number;
  usedDedicatedPrintArt: boolean;
}

export interface GeneratedColoringBookPdf {
  coloringPdfPath: string;
  coloringPdfUrl: string;
  pageCount: number;
  usedDedicatedLineArt: boolean;
}

interface PrintStoryBeat {
  chapterTitle: string;
  storyText: string;
  /** Chain 2: Dedicated 1:1 print picture-book art-direction brief */
  bookArtPrompt: string;
  /** Chain 3: Dedicated 3:4 pure B&W bold-outline children's coloring-book brief */
  coloringArtPrompt: string;
}

/**
 * ONE CREW Print-House Beat Bible:
 * Every page has its OWN art-directed illustration prompt (Chain 2) and its OWN
 * pure black-on-white coloring-book line-art prompt (Chain 3) — NEVER recycled video stills
 * and NEVER grayscale video filters.
 */
export const DEFAULT_GIFT_NOTE =
  "May this story remind you how deeply you are loved — tonight, this holiday season, and every year to come.";

export function formatGiftFromLine(relation?: string, name?: string): string {
  const rel = (relation || "").trim();
  const nm = (name || "").trim();

  if (!rel && !nm) return "";
  const cleanNm = nm.replace(/^from\s+/i, "").trim();

  if (!rel || rel.toLowerCase() === "custom" || rel.toLowerCase() === "other") {
    return cleanNm ? `From ${cleanNm}` : "";
  }
  if (!cleanNm) {
    return `From ${rel}`;
  }
  if (cleanNm.toLowerCase().startsWith(rel.toLowerCase())) {
    return `From ${cleanNm}`;
  }
  return `From ${rel} ${cleanNm}`;
}

const DROP_CAP_PALETTES = [
  { letter: "#b8282d", shadow: "#e8c474", tint: "#fdf1e6", border: "#dfa22d" }, // Holiday Crimson
  { letter: "#1b5e3a", shadow: "#e8c474", tint: "#eef7f1", border: "#dfa22d" }, // Pine Evergreen
  { letter: "#1d3d73", shadow: "#e8c474", tint: "#edf3fc", border: "#dfa22d" }, // Midnight Sapphire
  { letter: "#7a2c5a", shadow: "#e8c474", tint: "#f9eff5", border: "#dfa22d" }  // Royal Plum
];

/**
 * Renders a classic heirloom picture-book paragraph with a bare, oversized, stylized,
 * colored drop cap (no box, tight editorial spacing) and crisp 2-line wrap flowing around it.
 */
function drawStoryParagraphWithDropCap(
  doc: PDFKit.PDFDocument,
  rawText: string,
  x: number,
  y: number,
  width: number,
  opts: {
    fontSize: number;
    lineGap: number;
    boxSize: number;
    dropFontSize: number;
    paletteIndex: number;
  }
): void {
  const text = rawText.trim();
  if (!text) return;

  const palette = DROP_CAP_PALETTES[opts.paletteIndex % DROP_CAP_PALETTES.length];
  const firstLetter = text.charAt(0).toUpperCase();
  const remainder = text.slice(1);

  // Measure the exact bare glyph width of the oversized stylized letter (no box, tight spacing)
  doc.save();
  doc.font("Times-BoldItalic").fontSize(opts.dropFontSize);
  const glyphWidth = Math.ceil(doc.widthOfString(firstLetter));
  const dropTopY = y - Math.round(opts.dropFontSize * 0.08);

  // Subtle warm-gold editorial highlight shadow + rich jewel-colored stylized serif letter
  doc
    .fillColor(palette.shadow)
    .text(firstLetter, x + 1, dropTopY + 1, { lineBreak: false });
  doc
    .fillColor(palette.letter)
    .text(firstLetter, x, dropTopY, { lineBreak: false });
  doc.restore();

  // Tightly wrap the first 2 lines beside the bare drop cap, then full width right below
  doc.font("Times-Roman").fontSize(opts.fontSize).fillColor("#1a2030");
  const lineHeight = opts.fontSize + opts.lineGap + 2;
  const sideIndent = glyphWidth + 2;
  const sideWidth = width - sideIndent;
  const sideLineCount = 2;

  const words = remainder.split(/\s+/);
  const sideLines: string[] = [];
  let cursor = 0;

  for (let lineIdx = 0; lineIdx < sideLineCount && cursor < words.length; lineIdx += 1) {
    let line = "";
    while (cursor < words.length) {
      const candidate = line ? `${line} ${words[cursor]}` : words[cursor];
      if (doc.widthOfString(candidate) <= sideWidth || !line) {
        line = candidate;
        cursor += 1;
      } else {
        break;
      }
    }
    if (line) sideLines.push(line);
  }

  sideLines.forEach((line, idx) => {
    doc.text(line, x + sideIndent, y + idx * lineHeight, {
      width: sideWidth,
      align: "left",
      lineBreak: false
    });
  });

  const restParagraph = words.slice(cursor).join(" ").trim();
  if (restParagraph) {
    const belowY = y + sideLines.length * lineHeight;
    doc.text(restParagraph, x, belowY, {
      width,
      align: "left",
      lineGap: opts.lineGap
    });
  }
}

function resolveGiftNote(job: ShootJob): string {
  return (job.giftNote || job.dedication || DEFAULT_GIFT_NOTE).trim();
}

function buildPrintStoryBeats(
  template: TemplatePack,
  heroName: string,
  familyCast: string
): PrintStoryBeat[] {
  if (template.id === "story-visit-santa") {
    return [
      {
        chapterTitle: "The Golden Invitation",
        storyText: `On Christmas Eve, silver bells chimed softly outside the frosted window as ${heroName} opened a glowing golden envelope sealed with North Pole wax.`,
        bookArtPrompt: `Warm full-bleed square children's picture-book illustration starring the exact family and child from the reference images (${familyCast}). ${heroName} stands beside a frosted cottage window glowing with twinkling fairy lights, holding open a shimmering golden North Pole invitation envelope with eyes wide in wonder while snow falls outside.`,
        coloringArtPrompt: `Cute expressive child and parent matching the reference characters (${familyCast}) standing happily by a snowy window decorated with holly and stars, holding a big ribbon-tied North Pole invitation envelope with sparkles around it.`
      },
      {
        chapterTitle: "Welcome to the Workshop",
        storyText: `Golden lantern light spilled across the snowy porch as Santa Claus swung open the heavy oak door and welcomed ${heroName} inside with a booming laugh.`,
        bookArtPrompt: `Enchanting square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). Cheerful classic Santa Claus in velvet red trim opens a grand snow-dusted wooden workshop door glowing with warm amber lantern light, warmly welcoming delighted ${heroName} and family on the snowy porch.`,
        coloringArtPrompt: `Friendly jolly Santa Claus waving beside a cozy wooden North Pole doorway with candy-cane pillars, evergreen garlands, hanging lantern, and ${heroName} smiling warmly in winter coat and hat.`
      },
      {
        chapterTitle: "The Toymaker's Wonder",
        storyText: `Inside the bustling workshop, painted wooden trains chugged along overhead tracks while ${heroName} marveled at spinning tops, teddy bears, and glittering ribbons.`,
        bookArtPrompt: `Rich storybook illustration starring the exact characters from the reference images (${familyCast}). Inside Santa's magical wooden toyshop, ${heroName} leans excitedly over a craftsman's workbench filled with a painted wooden locomotive, plush teddy bears, wrapped gifts, and twinkling workshop garlands.`,
        coloringArtPrompt: `${heroName} smiling joyfully next to a toy workbench with a cute toy train, stacked gift boxes with big bows, a smiling teddy bear, and wooden blocks.`
      },
      {
        chapterTitle: "The Nice List Secret",
        storyText: `With a twinkle in his eye, Santa unrolled the glowing Nice List parchment, pointed right at ${heroName}'s name in gold ink, and shared a special Christmas secret.`,
        bookArtPrompt: `Heartwarming close-up children's picture-book illustration starring the exact characters from the reference images (${familyCast}). Santa kneels warmly beside ${heroName}, unrolling an ornate parchment scroll glowing softly with golden magic as ${heroName} beams with pure joy.`,
        coloringArtPrompt: `Jolly Santa kneeling happily beside ${heroName} holding open a large decorative ribboned scroll surrounded by little stars and ornaments.`
      },
      {
        chapterTitle: "Cocoa by the Hearth",
        storyText: `Steaming mugs of marshmallow cocoa clinked beside the crackling stone fireplace while ${heroName} and family shared warm gingerbread cookies.`,
        bookArtPrompt: `Cozy square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} and family sit together on a plush hearth rug before a glowing Christmas tree and crackling stone fireplace, clinking ceramic cocoa mugs topped with marshmallows.`,
        coloringArtPrompt: `${heroName} and family sitting cozily by a brick fireplace with hanging stockings, a decorated Christmas tree with big ornaments, holding mugs of hot cocoa with marshmallows.`
      },
      {
        chapterTitle: "Starlight Sleigh Ride",
        storyText: `Under a velvet sky of swirling aurora stars, sleigh bells echoed across the snow as ${heroName} waved to Santa soaring off into Christmas night.`,
        bookArtPrompt: `Breathtaking finale square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). From the snowy courtyard outside the glowing cottage, ${heroName} and family wave happily up toward Santa's silhouette sleigh and reindeer soaring across a starry northern-lights sky.`,
        coloringArtPrompt: `${heroName} waving happily in a snowy yard with pine trees while Santa's sleigh pulled by smiling reindeer flies across a big crescent moon and twinkling stars.`
      }
    ];
  }

  if (template.id === "story-snowman-adventure") {
    return [
      {
        chapterTitle: "The Magic Scarf",
        storyText: `Fresh winter snow blanketed the yard as ${heroName} wrapped a bright striped scarf around a smiling snowman—and gasped as his eyes twinkled to life!`,
        bookArtPrompt: `Magical square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). In a moonlit snowy backyard with warm house lights behind, ${heroName} wraps a glowing striped winter scarf around a cheerful snowman whose coal eyes sparkle to life.`,
        coloringArtPrompt: `${heroName} in a puffy winter coat and beanie wrapping a striped scarf around a big friendly smiling snowman with a carrot nose and top hat in a snowy yard.`
      },
      {
        chapterTitle: "A Joyful Winter Hello",
        storyText: `With a happy wiggle of his carrot nose and a sweep of his twig arms, the snowman bowed to ${heroName} and invited everyone on a midnight snow adventure.`,
        bookArtPrompt: `Playful square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). The animated snowman tips his cozy hat playfully while ${heroName} laughs with outstretched arms amidst softly swirling golden snow flurries.`,
        coloringArtPrompt: `Happy snowman tipping his top hat and waving twig arms while ${heroName} laughs and claps mittens with snowflakes falling all around.`
      },
      {
        chapterTitle: "The Lantern Pine Trail",
        storyText: `Tiny boot prints wound past frosted evergreen trees strung with glowing golden lanterns as ${heroName} led the snowman deeper into the winter wonderland.`,
        bookArtPrompt: `Enchanting square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} walks hand-in-twig with the friendly snowman down a sparkling snow path lined with towering frosted pine trees hung with warm glowing holiday lanterns.`,
        coloringArtPrompt: `${heroName} walking happily alongside the smiling snowman down a path bordered by decorated evergreen trees and hanging stars.`
      },
      {
        chapterTitle: "The Snowball Giggle Dance",
        storyText: `Flurries danced under the silver moon as ${heroName} and the snowman twirled, giggled, and tossed fluffy snowballs across the glistening meadow.`,
        bookArtPrompt: `Dynamic, joyful square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} and the snowman spin together in a snowy clearing as shimmering snow sparkles fly through the moonlit air.`,
        coloringArtPrompt: `${heroName} and the cheerful snowman dancing and tossing puffy snowballs under a smiling moon and big fluffy snowflakes.`
      },
      {
        chapterTitle: "The Starlight Snow Castle",
        storyText: `Together they built a grand sparkling snow castle crowned with icicle spires and warm glowing snow-lanterns under the constellations.`,
        bookArtPrompt: `Wonder-filled square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} and family admire a whimsical miniature snow castle glowing warmly from within beside their proud snowman friend.`,
        coloringArtPrompt: `${heroName} and the friendly snowman standing proudly beside a whimsical snow castle with flags, arched doorway, and twinkling stars above.`
      },
      {
        chapterTitle: "Sweet Dreams Until Morning",
        storyText: `As bedtime called from the warm porch, the snowman gave ${heroName} one last cozy wave—promising new winter magic tomorrow morning.`,
        bookArtPrompt: `Tender closing square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). Looking back from the warm glowing doorway of home, ${heroName} waves goodnight to the smiling snowman standing peacefully under falling snow.`,
        coloringArtPrompt: `Cozy house porch with a warm wreath on the door as ${heroName} waves goodnight to the smiling snowman standing under a starry sky.`
      }
    ];
  }

  return [
    {
      chapterTitle: "The Journey Begins",
      storyText: `Excitement sparkled in the air as ${heroName} stepped forward into ${template.title}, ready for an unforgettable family adventure.`,
      bookArtPrompt: `Lush square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} and family arrive excitedly at the threshold of ${template.title} under ${template.lightingRig}, bursting with wonder and warmth.`,
      coloringArtPrompt: `${heroName} smiling excitedly at the start of a grand ${template.title} adventure with playful storybook scenery around them.`
    },
    {
      chapterTitle: "A World of Wonder",
      storyText: `Every corner shimmered with surprises as ${heroName} explored the magical sights and sounds of ${template.title}.`,
      bookArtPrompt: `Detailed square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} points in joyful discovery at the most magical landmark of ${template.title}.`,
      coloringArtPrompt: `${heroName} pointing happily at amazing storybook wonders and friendly creatures from ${template.title}.`
    },
    {
      chapterTitle: "Courage & Laughter",
      storyText: `With a fearless grin and a burst of laughter, ${heroName} led the whole family right into the heart of the action.`,
      bookArtPrompt: `Energetic square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} leads the family through an exciting, joyful action moment inside ${template.title}.`,
      coloringArtPrompt: `${heroName} laughing joyfully in an action-packed playful moment inside ${template.title} with stars and motion swirls.`
    },
    {
      chapterTitle: "The Secret Discovery",
      storyText: `Around the very next bend, ${heroName} uncovered a dazzling treasure that made everyone cheer in amazement.`,
      bookArtPrompt: `Glowing square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} discovers a sparkling magical centerpiece inside ${template.title} as golden light illuminates happy faces.`,
      coloringArtPrompt: `${heroName} discovering a sparkling storybook treasure chest or magical relic inside ${template.title}.`
    },
    {
      chapterTitle: "Together Forever",
      storyText: `Side by side under golden storybook skies, ${heroName} and family celebrated the best day ever.`,
      bookArtPrompt: `Heartwarming square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} and family share a joyful group hug celebrating inside ${template.title}.`,
      coloringArtPrompt: `${heroName} and family sharing a big happy celebration hug surrounded by stars, ribbons, and scenery from ${template.title}.`
    },
    {
      chapterTitle: "Happily Ever After",
      storyText: `As the stars came out, ${heroName} smiled warmly—knowing this personalized keepsake story would live in their hearts forever.`,
      bookArtPrompt: `Dreamy finale square children's picture-book illustration starring the exact characters from the reference images (${familyCast}). ${heroName} waves warmly under a glowing twilight sky closing out ${template.title}.`,
      coloringArtPrompt: `${heroName} waving happily under a big crescent moon and twinkling stars at the end of ${template.title}.`
    }
  ];
}

function resolveReferenceImages(subject: SubjectCard | undefined, templateId: string, includePlate: boolean): string[] {
  const refs: string[] = [];
  if (subject?.characterSheetPath && fs.existsSync(subject.characterSheetPath)) {
    refs.push(subject.characterSheetPath);
  } else if (subject?.photos) {
    for (const p of subject.photos) {
      if (p.storedPath && fs.existsSync(p.storedPath)) {
        refs.push(p.storedPath);
      }
      if (refs.length >= 2) break;
    }
  }
  if (includePlate) {
    const plates = resolveTemplatePlateAssets(templateId);
    if (plates.plates[0] && fs.existsSync(plates.plates[0])) {
      refs.push(plates.plates[0]);
    }
  }
  return refs;
}

function buildPictureBookStyleDirective(style?: AnimationStyle): string {
  if (style === "2d_storybook") {
    return (
      "STYLE LOCK: Museum-grade hand-painted 2D children's picture-book illustration in warm watercolor and gouache " +
      "on textured cotton rag paper, expressive storybook faces faithful to the reference photos, soft gilded lighting, " +
      "Caldecott-medal print composition, zero text, zero watermarks, zero borders."
    );
  }
  return (
    "STYLE LOCK: Theatrical Pixar/Disney Little Golden Book deluxe 3D illustrated print artwork, lush painterly lighting, " +
    "rich tactile wool/wood/snow textures, expressive heartwarming faces faithful to the reference photos, " +
    "square 1:1 children's book spread composition, zero text, zero watermarks, zero UI."
  );
}

/**
 * CHAIN 2: Generates dedicated 1:1 print picture-book illustrations for every story beat
 * via Nano Banana 3 (cached on disk per job so re-downloads are instant and $0).
 */
async function ensureDedicatedStorybookArt(params: {
  job: ShootJob;
  subject: SubjectCard | undefined;
  template: TemplatePack;
  beats: PrintStoryBeat[];
  outDir: string;
  forceRegenerate?: boolean;
}): Promise<{ paths: string[]; usedDedicatedPrintArt: boolean }> {
  const artDir = path.join(params.outDir, "print_storybook_art");
  fs.mkdirSync(artDir, { recursive: true });
  const expectedPaths = params.beats.map((_, idx) => path.join(artDir, `page_${idx + 1}.png`));

  const allCached = !params.forceRegenerate && expectedPaths.every((p) => fs.existsSync(p) && fs.statSync(p).size > 20_000);
  if (allCached) {
    return { paths: expectedPaths, usedDedicatedPrintArt: true };
  }

  const gemini = checkGeminiStatus();
  if (!gemini.available) {
    // Fallback only if Gemini key is absent
    const fallback = params.beats.map((_, idx) => params.job.candidateStills[idx % params.job.candidateStills.length]?.filePath || "");
    return { paths: fallback, usedDedicatedPrintArt: false };
  }

  const refs = resolveReferenceImages(params.subject, params.template.id, true);
  const styleDirective = buildPictureBookStyleDirective(params.job.animationStyle);

  // Generate Page 1 first as the book's visual anchor, then Pages 2-6 in parallel anchored to Page 1 + Character Sheet
  const firstPrompt = [
    params.beats[0].bookArtPrompt,
    styleDirective,
    "IDENTITY LOCK: Keep exact facial features, hair, skin tone, and likeness of every person from the reference image(s)."
  ].join(" ");

  await generateGeminiKeyframeStill({
    prompt: firstPrompt,
    referenceImagePaths: refs,
    aspectRatio: "1:1",
    outputPath: expectedPaths[0],
    rawPrompt: true
  });

  const chainRefs = [refs[0], expectedPaths[0]].filter((p): p is string => Boolean(p && fs.existsSync(p)));

  await Promise.all(
    params.beats.slice(1).map((beat, idx) =>
      generateGeminiKeyframeStill({
        prompt: [
          beat.bookArtPrompt,
          styleDirective,
          "CONTINUITY LOCK: Match the exact same illustrated character designs, outfits, and painterly palette as the attached Page 1 reference illustration."
        ].join(" "),
        referenceImagePaths: chainRefs,
        aspectRatio: "1:1",
        outputPath: expectedPaths[idx + 1],
        rawPrompt: true
      })
    )
  );

  return { paths: expectedPaths, usedDedicatedPrintArt: true };
}

/**
 * CHAIN 3: Generates dedicated 3:4 pure black-on-white children's coloring-book line art
 * via Nano Banana 3 (ZERO FFmpeg grayscale hacks, ZERO shading, bold marker outlines on pure white).
 */
async function ensureDedicatedColoringLineArt(params: {
  job: ShootJob;
  subject: SubjectCard | undefined;
  beats: PrintStoryBeat[];
  outDir: string;
  forceRegenerate?: boolean;
}): Promise<{ paths: string[]; usedDedicatedLineArt: boolean }> {
  const artDir = path.join(params.outDir, "print_coloring_art");
  fs.mkdirSync(artDir, { recursive: true });
  const expectedPaths = params.beats.map((_, idx) => path.join(artDir, `coloring_page_${idx + 1}.png`));

  const allCached = !params.forceRegenerate && expectedPaths.every((p) => fs.existsSync(p) && fs.statSync(p).size > 20_000);
  if (allCached) {
    return { paths: expectedPaths, usedDedicatedLineArt: true };
  }

  const gemini = checkGeminiStatus();
  if (!gemini.available) {
    throw new Error("Gemini API key is required to generate print-quality coloring book line art.");
  }

  const refs = resolveReferenceImages(params.subject, params.job.templateId, false);
  const coloringStyleLock =
    "STRICT CHILDREN'S COLORING BOOK PRINT SPECIFICATION: Pure crisp jet-black (#000000) clean vector-style ink outlines " +
    "on a pure solid flat white (#FFFFFF) background. ABSOLUTELY ZERO gray shading, ZERO gradients, ZERO shadows, ZERO crosshatching, " +
    "ZERO solid black fills, ZERO photographic textures, ZERO color. Bold, smooth, uniform marker-weight line art with large open white areas " +
    "easy for kids ages 3-8 to color with crayons or markers. Friendly, adorable cartoon likeness preserving the child's/family's hair, smiles, " +
    "and distinctive features from the attached reference photo(s). Vertical 3:4 full-page printable layout with clean margins, zero text, zero letters.";

  await Promise.all(
    params.beats.map((beat, idx) =>
      generateGeminiKeyframeStill({
        prompt: `${beat.coloringArtPrompt} ${coloringStyleLock}`,
        referenceImagePaths: refs,
        aspectRatio: "3:4",
        outputPath: expectedPaths[idx],
        rawPrompt: true
      })
    )
  );

  return { paths: expectedPaths, usedDedicatedLineArt: true };
}

function writePdfToFile(doc: PDFKit.PDFDocument, outPath: string): Promise<void> {
  return new Promise((resolve, reject) => {
    fs.mkdirSync(path.dirname(outPath), { recursive: true });
    const stream = fs.createWriteStream(outPath);
    stream.on("finish", () => resolve());
    stream.on("error", reject);
    doc.on("error", reject);
    doc.pipe(stream);
    doc.end();
  });
}

function safeDrawImage(
  doc: PDFKit.PDFDocument,
  imagePath: string,
  x: number,
  y: number,
  width: number,
  height: number
) {
  if (!imagePath || !fs.existsSync(imagePath)) return;
  try {
    doc.image(imagePath, x, y, { fit: [width, height], align: "center", valign: "center" });
  } catch {
    // Skip unreadable image format gracefully
  }
}

/**
 * CHAIN 2 PDF COMPILER:
 * 1) Instant Downloadable Keepsake Picture Book PDF (8.5x8.5" square, 612x612 pt)
 * 2) Lulu Print-Ready 24-Page Interior PDF (8.75x8.75" with 0.125" bleed = 630x630 pt)
 * 3) Lulu Print-Ready Casewrap Hardcover Wrap Cover PDF (19.0x10.25" = 1368x738 pt)
 */
export async function generateStorybookPdfs(
  jobId: string,
  mediaUrlPrefix = "/api/media",
  options?: { forceRegenerate?: boolean }
): Promise<GeneratedStorybookPdfs> {
  const job = getShootJob(jobId);
  if (!job) throw new Error(`Story job not found: ${jobId}`);
  const template = getTemplateById(job.templateId);
  if (!template) throw new Error(`Template not found: ${job.templateId}`);
  const subject = getSubjectCard(job.subjectCardId);

  const childName = job.childName?.trim();
  const starName = childName || subject?.name || "Our Family";
  const familyCast = subject?.name || starName;
  const giftNote = resolveGiftNote(job);
  const giftFromLine = formatGiftFromLine(job.giftFromRelation, job.giftFromName);
  const beats = buildPrintStoryBeats(template, starName, familyCast);
  const outDir = ensureMediaDir(path.join("jobs", job.id));
  const publicBase = `${mediaUrlPrefix}/jobs/${job.id}`;

  const { paths: artPaths, usedDedicatedPrintArt } = await ensureDedicatedStorybookArt({
    job,
    subject,
    template,
    beats,
    outDir,
    forceRegenerate: options?.forceRegenerate
  });

  // 1. Instant Downloadable Keepsake Picture Book PDF (8.5x8.5")
  const digitalName = `${job.id}_keepsake_storybook.pdf`;
  const digitalPath = path.join(outDir, digitalName);
  const digitalDoc = new PDFDocument({ size: [612, 612], margin: 0, autoFirstPage: true });

  // Cover page
  digitalDoc.rect(0, 0, 612, 612).fill("#11192b");
  digitalDoc.rect(20, 20, 572, 572).lineWidth(2).stroke("#dfa22d");
  digitalDoc.rect(26, 26, 560, 560).lineWidth(0.75).stroke("#f5d08a");
  digitalDoc
    .fillColor("#f5d08a")
    .font("Helvetica-Bold")
    .fontSize(10.5)
    .text("CASUALMEMORIES  ·  PERSONALIZED KEEPSAKE PICTURE BOOK", 40, 40, { width: 532, align: "center" });
  digitalDoc
    .fillColor("#fffdf8")
    .font("Times-Bold")
    .fontSize(31)
    .text(template.title, 48, 62, { width: 516, align: "center" });
  digitalDoc
    .fillColor("#f5d08a")
    .font("Times-Italic")
    .fontSize(17)
    .text(`Starring ${starName}`, 48, 100, { width: 516, align: "center" });

  // Square 1:1 framed cover artwork
  digitalDoc.rect(108, 134, 396, 396).lineWidth(2).stroke("#dfa22d");
  safeDrawImage(digitalDoc, artPaths[0], 112, 138, 388, 388);

  digitalDoc
    .fillColor("#d9dfec")
    .font("Helvetica")
    .fontSize(10)
    .text("Christmas 2026 Collector's Edition · An NVESTED REALITY LLC product", 48, 554, {
      width: 516,
      align: "center"
    });

  // Inside Front Dedication & Gift Plate (Page 2)
  digitalDoc.addPage({ size: [612, 612], margin: 0 });
  digitalDoc.rect(0, 0, 612, 612).fill("#fffaf1");
  digitalDoc.rect(24, 24, 564, 564).lineWidth(1.5).stroke("#dfa22d");
  digitalDoc.rect(32, 32, 548, 548).lineWidth(0.75).stroke("#e2d2b5");
  digitalDoc
    .fillColor("#b83333")
    .font("Helvetica-Bold")
    .fontSize(10.5)
    .text("A SPECIAL KEEPSAKE GIFT", 56, 150, { width: 500, align: "center" });
  digitalDoc
    .fillColor("#131b2e")
    .font("Times-Bold")
    .fontSize(26)
    .text(`For ${starName}`, 56, 180, { width: 500, align: "center" });
  digitalDoc.moveTo(236, 226).lineTo(376, 226).lineWidth(1.25).stroke("#dfa22d");
  digitalDoc
    .fillColor("#1a2030")
    .font("Times-Italic")
    .fontSize(18)
    .text(`"${giftNote}"`, 78, 254, { width: 456, align: "center", lineGap: 7 });
  if (giftFromLine) {
    digitalDoc
      .fillColor("#b83333")
      .font("Times-Bold")
      .fontSize(18)
      .text(`— ${giftFromLine}`, 56, 372, { width: 500, align: "center" });
  }
  digitalDoc
    .fillColor("#8a7e6c")
    .font("Helvetica")
    .fontSize(9.5)
    .text("Christmas 2026 · CasualMemories", 56, 536, { width: 500, align: "center" });

  // 6 Beat-Matched Picture-Book Pages (Square artwork + matching story chapter!)
  beats.forEach((beat, idx) => {
    digitalDoc.addPage({ size: [612, 612], margin: 0 });
    digitalDoc.rect(0, 0, 612, 612).fill("#fffaf1");
    digitalDoc.rect(18, 18, 576, 576).lineWidth(1).stroke("#e2d2b5");

    digitalDoc
      .fillColor("#b83333")
      .font("Helvetica-Bold")
      .fontSize(9.5)
      .text(`CHAPTER ${idx + 1}  ·  ${beat.chapterTitle.toUpperCase()}`, 44, 32, {
        width: 524,
        align: "center"
      });

    // Crisp 1:1 square illustration centered cleanly
    digitalDoc.rect(116, 54, 380, 380).lineWidth(1.5).stroke("#d8c39e");
    safeDrawImage(digitalDoc, artPaths[idx], 118, 56, 376, 376);

    // Ornamental divider
    digitalDoc.moveTo(236, 448).lineTo(376, 448).lineWidth(1).stroke("#dfa22d");

    drawStoryParagraphWithDropCap(digitalDoc, beat.storyText, 76, 466, 460, {
      fontSize: 15,
      lineGap: 4,
      boxSize: 42,
      dropFontSize: 44,
      paletteIndex: idx
    });

    digitalDoc
      .fillColor("#8a7e6c")
      .font("Helvetica")
      .fontSize(9.5)
      .text(`${idx + 1}`, 44, 566, { width: 524, align: "center" });
  });

  // Closing Dedication Page
  digitalDoc.addPage({ size: [612, 612], margin: 0 });
  digitalDoc.rect(0, 0, 612, 612).fill("#11192b");
  digitalDoc.rect(24, 24, 564, 564).lineWidth(2).stroke("#dfa22d");
  digitalDoc
    .fillColor("#f5d08a")
    .font("Times-Bold")
    .fontSize(30)
    .text("The End", 48, 200, { width: 516, align: "center" });
  digitalDoc
    .fillColor("#fffdf8")
    .font("Times-Italic")
    .fontSize(17)
    .text(`"${giftNote}"`, 64, 250, { width: 484, align: "center", lineGap: 6 });
  if (giftFromLine) {
    digitalDoc
      .fillColor("#f5d08a")
      .font("Times-Bold")
      .fontSize(17)
      .text(`— ${giftFromLine}`, 64, 342, { width: 484, align: "center" });
  }
  digitalDoc
    .fillColor("#c9d3e8")
    .font("Helvetica")
    .fontSize(10.5)
    .text("CasualMemories · An NVESTED REALITY LLC product", 48, 536, { width: 516, align: "center" });

  await writePdfToFile(digitalDoc, digitalPath);

  // 2. Lulu Print-Ready 24-Page Interior PDF (8.75x8.75" with 0.125" bleed = 630x630 pt)
  const luluInteriorName = `${job.id}_lulu_interior_24p.pdf`;
  const luluInteriorPath = path.join(outDir, luluInteriorName);
  const interiorDoc = new PDFDocument({ size: [630, 630], margin: 0, autoFirstPage: true });

  // Page 1: Title Page
  interiorDoc.rect(0, 0, 630, 630).fill("#fffaf1");
  interiorDoc.rect(36, 36, 558, 558).lineWidth(1.5).stroke("#dfa22d");
  interiorDoc
    .fillColor("#131b2e")
    .font("Times-Bold")
    .fontSize(34)
    .text(template.title, 60, 210, { width: 510, align: "center" });
  interiorDoc
    .fillColor("#b83333")
    .font("Times-Italic")
    .fontSize(19)
    .text(`Starring ${starName}`, 60, 270, { width: 510, align: "center" });
  interiorDoc
    .fillColor("#6c665c")
    .font("Helvetica")
    .fontSize(11)
    .text("Christmas 2026 Collector's Edition · CasualMemories", 60, 520, { width: 510, align: "center" });

  // Page 2: Dedication
  interiorDoc.addPage({ size: [630, 630], margin: 0 });
  interiorDoc.rect(0, 0, 630, 630).fill("#fffaf1");
  interiorDoc.rect(36, 36, 558, 558).lineWidth(1.25).stroke("#dfa22d");
  interiorDoc
    .fillColor("#b83333")
    .font("Helvetica-Bold")
    .fontSize(11)
    .text(`A SPECIAL GIFT FOR ${starName.toUpperCase()}`, 72, 190, { width: 486, align: "center" });
  interiorDoc
    .fillColor("#1a2030")
    .font("Times-Italic")
    .fontSize(19)
    .text(`"${giftNote}"`, 78, 240, {
      width: 474,
      align: "center",
      lineGap: 7
    });
  if (giftFromLine) {
    interiorDoc
      .fillColor("#b83333")
      .font("Times-Bold")
      .fontSize(19)
      .text(`— ${giftFromLine}`, 72, 368, { width: 486, align: "center" });
  }

  // Pages 3..22: 10 spreads (left story page + right full-bleed square art page)
  for (let spread = 0; spread < 10; spread += 1) {
    const beat = beats[spread % beats.length];
    const art = artPaths[spread % artPaths.length];

    interiorDoc.addPage({ size: [630, 630], margin: 0 });
    interiorDoc.rect(0, 0, 630, 630).fill("#fffaf1");
    interiorDoc.rect(36, 36, 558, 558).lineWidth(1).stroke("#e5d5b7");
    interiorDoc
      .fillColor("#b83333")
      .font("Helvetica-Bold")
      .fontSize(11)
      .text(`CHAPTER ${spread + 1}  ·  ${beat.chapterTitle.toUpperCase()}`, 72, 188, {
        width: 486,
        align: "center"
      });
    interiorDoc.moveTo(240, 214).lineTo(390, 214).lineWidth(1).stroke("#dfa22d");
    drawStoryParagraphWithDropCap(interiorDoc, beat.storyText, 82, 240, 466, {
      fontSize: 19,
      lineGap: 7,
      boxSize: 54,
      dropFontSize: 56,
      paletteIndex: spread
    });

    interiorDoc.addPage({ size: [630, 630], margin: 0 });
    interiorDoc.rect(0, 0, 630, 630).fill("#11192b");
    safeDrawImage(interiorDoc, art, 0, 0, 630, 630);
  }

  // Page 23: The End
  interiorDoc.addPage({ size: [630, 630], margin: 0 });
  interiorDoc.rect(0, 0, 630, 630).fill("#fffaf1");
  interiorDoc
    .fillColor("#131b2e")
    .font("Times-Bold")
    .fontSize(28)
    .text("The End", 60, 265, { width: 510, align: "center" });

  // Page 24: Colophon
  interiorDoc.addPage({ size: [630, 630], margin: 0 });
  interiorDoc.rect(0, 0, 630, 630).fill("#fffaf1");
  interiorDoc
    .fillColor("#6c665c")
    .font("Helvetica")
    .fontSize(10.5)
    .text(
      "Printed on demand via CasualMemories · An NVESTED REALITY LLC product\nSupport: admin@nvestedreality.com",
      60,
      520,
      { width: 510, align: "center", lineGap: 4 }
    );

  await writePdfToFile(interiorDoc, luluInteriorPath);

  // 3. Lulu Casewrap Hardcover Wrap Cover PDF (19.0 x 10.25" = 1368 x 738 pt)
  const luluCoverName = `${job.id}_lulu_cover_casewrap.pdf`;
  const luluCoverPath = path.join(outDir, luluCoverName);
  const coverDoc = new PDFDocument({ size: [1368, 738], margin: 0, autoFirstPage: true });
  coverDoc.rect(0, 0, 1368, 738).fill("#11192b");

  // Back cover
  coverDoc.rect(68, 68, 560, 602).lineWidth(2).stroke("#dfa22d");
  coverDoc
    .fillColor("#f5d08a")
    .font("Times-Bold")
    .fontSize(24)
    .text(template.title, 96, 250, { width: 504, align: "center" });
  coverDoc
    .fillColor("#fffdf8")
    .font("Times-Italic")
    .fontSize(15)
    .text(`A personalized Christmas 2026 keepsake picture book starring ${starName}.`, 108, 298, {
      width: 480,
      align: "center",
      lineGap: 5
    });
  coverDoc
    .fillColor("#c9d3e8")
    .font("Helvetica")
    .fontSize(10.5)
    .text("CasualMemories · An NVESTED REALITY LLC product", 96, 610, { width: 504, align: "center" });

  // Front cover
  coverDoc.rect(740, 68, 560, 602).lineWidth(2.5).stroke("#dfa22d");
  coverDoc
    .fillColor("#f5d08a")
    .font("Helvetica-Bold")
    .fontSize(11.5)
    .text("CHRISTMAS 2026 COLLECTOR'S EDITION", 764, 92, { width: 512, align: "center" });
  coverDoc
    .fillColor("#fffdf8")
    .font("Times-Bold")
    .fontSize(30)
    .text(template.title, 764, 118, { width: 512, align: "center" });
  coverDoc
    .fillColor("#f5d08a")
    .font("Times-Italic")
    .fontSize(16)
    .text(`Starring ${starName}`, 764, 158, { width: 512, align: "center" });
  safeDrawImage(coverDoc, artPaths[0], 816, 198, 408, 408);
  coverDoc
    .fillColor("#d9dfec")
    .font("Helvetica")
    .fontSize(10.5)
    .text("CasualMemories · NVESTED REALITY LLC", 764, 628, { width: 512, align: "center" });

  await writePdfToFile(coverDoc, luluCoverPath);

  return {
    digitalPdfPath: digitalPath,
    digitalPdfUrl: `${publicBase}/${digitalName}`,
    luluInteriorPdfPath: luluInteriorPath,
    luluInteriorPdfUrl: `${publicBase}/${luluInteriorName}`,
    luluCoverPdfPath: luluCoverPath,
    luluCoverPdfUrl: `${publicBase}/${luluCoverName}`,
    pageCount: 24,
    usedDedicatedPrintArt
  };
}

/**
 * CHAIN 3 PDF COMPILER:
 * Generates a print-house 8.5x11" US Letter Children's Coloring & Activity Book PDF
 * using dedicated Nano Banana 3 pure black-on-white bold ink line art (ZERO grayscale video filters).
 */
export async function generateColoringBookPdf(
  jobId: string,
  mediaUrlPrefix = "/api/media",
  options?: { forceRegenerate?: boolean }
): Promise<GeneratedColoringBookPdf> {
  const job = getShootJob(jobId);
  if (!job) throw new Error(`Story job not found: ${jobId}`);
  const template = getTemplateById(job.templateId);
  if (!template) throw new Error(`Template not found: ${job.templateId}`);
  const subject = getSubjectCard(job.subjectCardId);

  const childName = job.childName?.trim();
  const starName = childName || subject?.name || "Our Family";
  const familyCast = subject?.name || starName;
  const giftNote = resolveGiftNote(job);
  const giftFromLine = formatGiftFromLine(job.giftFromRelation, job.giftFromName);
  const beats = buildPrintStoryBeats(template, starName, familyCast);
  const outDir = ensureMediaDir(path.join("jobs", job.id));
  const publicBase = `${mediaUrlPrefix}/jobs/${job.id}`;
  const pdfName = `${job.id}_coloring_book.pdf`;
  const pdfPath = path.join(outDir, pdfName);

  const { paths: lineArtPaths, usedDedicatedLineArt } = await ensureDedicatedColoringLineArt({
    job,
    subject,
    beats,
    outDir,
    forceRegenerate: options?.forceRegenerate
  });

  // US Letter 8.5 x 11" (612 x 792 pt) — crisp print-house coloring book layout
  const doc = new PDFDocument({ size: [612, 792], margin: 0, autoFirstPage: true });

  // Cover page
  doc.rect(0, 0, 612, 792).fill("#ffffff");
  doc.rect(26, 26, 560, 740).lineWidth(3).stroke("#111111");
  doc.rect(34, 34, 544, 724).lineWidth(1).stroke("#111111");
  doc
    .fillColor("#111111")
    .font("Helvetica-Bold")
    .fontSize(12)
    .text("CASUALMEMORIES  ·  PERSONALIZED COLORING & ACTIVITY BOOK", 48, 56, {
      width: 516,
      align: "center"
    });
  doc
    .font("Times-Bold")
    .fontSize(34)
    .text(childName ? `${childName}'s ${template.title}` : template.title, 48, 86, {
      width: 516,
      align: "center"
    });

  if (lineArtPaths[0]) {
    doc.rect(111, 146, 390, 444).lineWidth(2).stroke("#111111");
    safeDrawImage(doc, lineArtPaths[0], 117, 152, 378, 432);
  }

  doc
    .font("Helvetica-Bold")
    .fontSize(12)
    .text("This Coloring Book Belongs To:", 48, 604, { width: 516, align: "center" });
  if (childName) {
    doc
      .font("Times-BoldItalic")
      .fontSize(22)
      .text(childName, 48, 622, { width: 516, align: "center" });
  }
  doc.moveTo(156, 650).lineTo(456, 650).lineWidth(1.5).stroke("#111111");
  doc
    .font("Times-Italic")
    .fontSize(11.5)
    .text(`"${giftNote}"`, 68, 660, { width: 476, align: "center", lineGap: 2 });
  if (giftFromLine) {
    doc
      .font("Helvetica-Bold")
      .fontSize(12.5)
      .text(`— ${giftFromLine}`, 48, 698, { width: 516, align: "center" });
  }
  doc
    .font("Helvetica")
    .fontSize(9.5)
    .text("© 2026 NVESTED REALITY LLC · CasualMemories", 48, 732, { width: 516, align: "center" });

  // 6 True Bold-Outline Coloring Pages
  beats.forEach((beat, i) => {
    doc.addPage({ size: [612, 792], margin: 0 });
    doc.rect(0, 0, 612, 792).fill("#ffffff");
    doc.rect(26, 26, 560, 740).lineWidth(2).stroke("#111111");
    doc
      .fillColor("#111111")
      .font("Helvetica-Bold")
      .fontSize(12)
      .text(`PAGE ${i + 1}  ·  ${beat.chapterTitle.toUpperCase()}`, 48, 46, {
        width: 516,
        align: "center"
      });

    // Large 3:4 portrait coloring canvas
    doc.rect(66, 74, 480, 560).lineWidth(2).stroke("#111111");
    safeDrawImage(doc, lineArtPaths[i], 72, 80, 468, 548);

    doc
      .font("Times-Roman")
      .fontSize(14)
      .text(beat.storyText, 56, 652, { width: 500, align: "center", lineGap: 3 });
    doc
      .font("Helvetica")
      .fontSize(9.5)
      .text(`Color ${starName}'s Adventure · Page ${i + 1} of ${beats.length + 1}`, 48, 738, {
        width: 516,
        align: "center"
      });
  });

  // Bonus "Draw Your Own Magical Ending!" activity page
  doc.addPage({ size: [612, 792], margin: 0 });
  doc.rect(0, 0, 612, 792).fill("#ffffff");
  doc.rect(26, 26, 560, 740).lineWidth(2).stroke("#111111");
  doc
    .fillColor("#111111")
    .font("Times-Bold")
    .fontSize(26)
    .text("Draw Your Own Magical Ending!", 48, 56, { width: 516, align: "center" });
  doc
    .font("Helvetica")
    .fontSize(13)
    .text(`What happens next for ${starName}? Sketch and color your favorite moment below!`, 48, 96, {
      width: 516,
      align: "center"
    });
  doc.rect(56, 134, 500, 560).lineWidth(2).dash(6, { space: 4 }).stroke("#111111");
  doc.undash();
  doc
    .font("Helvetica")
    .fontSize(9.5)
    .text("CasualMemories · Print as many copies as you like for your family!", 48, 728, {
      width: 516,
      align: "center"
    });

  await writePdfToFile(doc, pdfPath);

  return {
    coloringPdfPath: pdfPath,
    coloringPdfUrl: `${publicBase}/${pdfName}`,
    pageCount: beats.length + 2,
    usedDedicatedLineArt
  };
}
