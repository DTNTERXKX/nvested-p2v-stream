import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import {
  approveShootKeyframes,
  createPlanCheckout,
  createSubjectCard,
  renderAndAssembleShoot,
  startKeyframeShoot
} from "./index";

async function runSmokeTest() {
  process.env.P2V_PROVIDER = "mock";
  process.env.P2V_DATA_DIR = path.resolve(__dirname, "../../.p2v-test-data");
  fs.rmSync(process.env.P2V_DATA_DIR, { recursive: true, force: true });

  console.log("1) Testing ReelCast (B2C) 4-stage pipeline...");
  const petCard = createSubjectCard({
    surface: "b2c",
    niche: "pet_cinema",
    name: "Mochi the Corgi",
    identityLock: "Tri-color Pembroke Welsh Corgi, white blaze on forehead, upright rounded ears",
    photos: [
      { filename: "mochi_front.jpg", mimeType: "image/jpeg", role: "primary_subject" },
      { filename: "mochi_side.jpg", mimeType: "image/jpeg", role: "primary_subject" }
    ]
  });

  const b2cShoot = await startKeyframeShoot({
    surface: "b2c",
    subjectCardId: petCard.id,
    templateId: "b2c-pet-detective",
    tier: "paid_pack"
  });
  assert.equal(b2cShoot.candidateStills.length, 6, "Expected 6 candidate stills for Pet Detective");
  assert.ok(fs.existsSync(b2cShoot.candidateStills[0].filePath), "Candidate still PNG should exist");

  // Verify Still-First Approval Gate blocks unapproved motion render
  let gateBlocked = false;
  try {
    await renderAndAssembleShoot(b2cShoot.id);
  } catch {
    gateBlocked = true;
  }
  assert.ok(gateBlocked, "Still-First Approval Gate must block unapproved motion render");

  const b2cApproved = approveShootKeyframes(b2cShoot.id, [
    b2cShoot.candidateStills[0].id,
    b2cShoot.candidateStills[2].id
  ]);
  assert.equal(b2cApproved.status, "stills_approved");

  const b2cFinal = await renderAndAssembleShoot(b2cShoot.id);
  assert.equal(b2cFinal.status, "assembled");
  assert.ok(b2cFinal.assembly && fs.existsSync(b2cFinal.assembly.filePath), "Final B2C MP4 must exist");
  assert.ok(fs.statSync(b2cFinal.assembly.filePath).size > 10_000, "Final B2C MP4 must be non-trivial");

  console.log("2) Testing Lookbook Studio (B2B) 3-Hook Paid Social Matrix...");
  const skuCard = createSubjectCard({
    surface: "b2b",
    niche: "lookbook_studio",
    name: "Heavyweight Boxy Hoodie — Slate",
    identityLock: "480gsm washed slate boxy hoodie, drop shoulder, tonal embroidered chest crest",
    brandTalentName: "Marcus — 6ft1 Athletic Editorial",
    skuCode: "SKU-HD-480-SLT",
    photos: [
      { filename: "hoodie_flatlay.png", mimeType: "image/png", role: "garment_flatlay" },
      { filename: "marcus_ref.jpg", mimeType: "image/jpeg", role: "brand_model" }
    ]
  });

  const b2bShoot = await startKeyframeShoot({
    surface: "b2b",
    subjectCardId: skuCard.id,
    templateId: "b2b-3hook-matrix",
    tier: "growth"
  });
  assert.equal(b2bShoot.candidateStills.length, 6);

  approveShootKeyframes(b2bShoot.id, [
    b2bShoot.candidateStills[0].id,
    b2bShoot.candidateStills[1].id,
    b2bShoot.candidateStills[3].id
  ]);

  const b2bFinal = await renderAndAssembleShoot(b2bShoot.id);
  assert.equal(b2bFinal.status, "assembled");
  assert.ok(b2bFinal.assembly?.hookVariants?.length === 3, "3-Hook Matrix must export 3 separate hook MP4s");
  for (const variant of b2bFinal.assembly.hookVariants) {
    assert.ok(fs.existsSync(variant.filePath), `Hook variant missing: ${variant.filePath}`);
  }

  console.log("3) Testing Stripe stub checkout for both surfaces...");
  const b2cCheckout = await createPlanCheckout({
    planId: "b2c-pack-standard",
    successUrl: "http://localhost:3081/checkout/success",
    cancelUrl: "http://localhost:3081"
  });
  assert.equal(b2cCheckout.mode, "local_stub");

  const b2bCheckout = await createPlanCheckout({
    planId: "b2b-growth",
    successUrl: "http://localhost:3082/checkout/success",
    cancelUrl: "http://localhost:3082"
  });
  assert.equal(b2bCheckout.mode, "local_stub");

  console.log("PASS: Both B2C ReelCast and B2B Lookbook Studio passed all 4 stages + FFmpeg assembly.");
  fs.rmSync(process.env.P2V_DATA_DIR, { recursive: true, force: true });
}

runSmokeTest().catch((err) => {
  console.error("FAIL:", err);
  process.exit(1);
});
