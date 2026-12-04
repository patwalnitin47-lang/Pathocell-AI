import { chromium } from 'playwright';

const BASE_URL = 'http://127.0.0.1:5173';
const API_URL = 'http://127.0.0.1:8000';

async function runDeleteTests() {
  console.log('====================================================');
  console.log(' Testing Patient Deletion End-to-End Workflow');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition, message) {
    if (condition) {
      passed++;
      console.log(`  ✓ PASS: ${message}`);
    } else {
      failed++;
      console.error(`  ✗ FAIL: ${message}`);
    }
  }

  // 1. Create a test slide via API
  console.log('1. Creating a temporary patient slide via API...');
  const initialSlidesRes = await fetch(`${API_URL}/api/slides`);
  if (!initialSlidesRes.ok) throw new Error('Could not fetch initial slides');
  const initialSlideCount = (await initialSlidesRes.json()).length;

  const formData = new FormData();
  // Simple 100x100 PNG blob
  const pngHeader = new Uint8Array([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
    0x00, 0x00, 0x00, 0x0d, 0x49, 0x48, 0x44, 0x52,
    0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
    0x08, 0x02, 0x00, 0x00, 0x00, 0x90, 0x77, 0x53,
    0xde, 0x00, 0x00, 0x00, 0x0c, 0x49, 0x44, 0x41,
    0x54, 0x08, 0xd7, 0x63, 0xf8, 0xcf, 0xc0, 0x00,
    0x00, 0x03, 0x01, 0x01, 0x00, 0x18, 0xdd, 0x8d,
    0xb0, 0x00, 0x00, 0x00, 0x00, 0x49, 0x45, 0x4e,
    0x44, 0xae, 0x42, 0x60, 0x82
  ]);
  const blob = new Blob([pngHeader], { type: 'image/png' });
  formData.append('file', blob, 'kavita_biopsy.png');
  formData.append('patient_name', 'Kavita Rao');
  formData.append('patient_id', 'PAT-KAVITA-99');
  formData.append('age', '45');
  formData.append('sex', 'Female');
  formData.append('analysis_mode', 'Fast preview');

  const createRes = await fetch(`${API_URL}/api/slides`, {
    method: 'POST',
    body: formData
  });
  assert(createRes.ok, 'Temporary test patient slide created via POST /api/slides');
  const createdSlide = await createRes.json();
  const testSlideId = createdSlide.id;
  console.log(`     Created Slide ID: ${testSlideId}`);

  // 2. Launch browser and verify in UI
  const browser = await chromium.launch({ headless: true });
  const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const page = await context.newPage();

  // Set logged-in persona
  await page.addInitScript(() => {
    localStorage.setItem('pathocell_user', JSON.stringify({
      id: 1,
      name: 'Dr. Sanket Kumar Tiwari',
      initials: 'SKT',
      role: 'Pathologist',
      email: 'dr.tiwari@pathocell.ai'
    }));
  });

  await page.goto(BASE_URL, { waitUntil: 'networkidle' });
  await page.waitForTimeout(1000);

  // Verify the new slide increases the count by one.
  const slideCountText = await page.locator('#patient-slide-count').textContent();
  const countAfterCreate = initialSlideCount + 1;
  const countAfterCreateText = countAfterCreate === 1 ? '1 slide' : `${countAfterCreate} slides`;
  assert(slideCountText.includes(countAfterCreateText), `Patient count updated to ${countAfterCreateText} (Actual: "${slideCountText}")`);

  // Verify Kavita Rao's card is visible
  const kavitaCard = page.locator(`#patient-card-${testSlideId}`);
  assert(await kavitaCard.isVisible(), 'Kavita Rao patient card is visible in sidebar');

  // Verify delete button exists on Kavita Rao's card
  const deleteBtn = page.locator(`#btn-delete-patient-${testSlideId}`);
  assert(await deleteBtn.isVisible(), 'Delete button (Trash2) is visible on patient card');

  // 3. Test Cancel deletion
  console.log('\n2. Testing Cancel button in Delete Confirmation Modal...');
  await deleteBtn.click();
  await page.waitForSelector('#delete-patient-title', { state: 'visible' });

  const modalTitle = await page.locator('#delete-patient-title').textContent();
  assert(modalTitle.includes('Delete Patient Record'), `Confirmation modal displayed with title "${modalTitle}"`);

  // Verify patient info inside modal
  const modalContent = await page.locator('[role="dialog"]').textContent();
  assert(modalContent.includes('Kavita Rao') && modalContent.includes('PAT-KAVITA-99'), 'Modal accurately displays patient name and ID');

  // Click cancel
  await page.locator('#btn-cancel-delete').click();
  await page.waitForSelector('#delete-patient-title', { state: 'hidden' });
  assert(await kavitaCard.isVisible(), 'Patient card still exists after cancelling deletion');

  // 4. Test Confirm deletion
  console.log('\n3. Testing Confirm Delete action...');
  await deleteBtn.click();
  await page.waitForSelector('#delete-patient-title', { state: 'visible' });
  await page.locator('#btn-confirm-delete').click();

  // Wait for modal to close and card to disappear
  await page.waitForSelector(`#patient-card-${testSlideId}`, { state: 'detached', timeout: 5000 });
  assert(true, 'Patient card removed from UI after confirming deletion');

  // Verify patient count returns to its initial value.
  await page.waitForTimeout(500);
  const updatedCountText = await page.locator('#patient-slide-count').textContent();
  const initialCountText = initialSlideCount === 1 ? '1 slide' : `${initialSlideCount} slides`;
  assert(updatedCountText.includes(initialCountText), `Patient count returned to ${initialCountText} (Actual: "${updatedCountText}")`);

  // 5. Verify the 3 demo patients remain completely intact
  console.log('\n4. Verifying retained demo patients...');
  const pageContent = await page.content();
  assert(pageContent.includes('Anita Sharma'), 'Demo patient Anita Sharma is retained');
  assert(pageContent.includes('Rahul Verma'), 'Demo patient Rahul Verma is retained');
  assert(pageContent.includes('Meera Iyer'), 'Demo patient Meera Iyer is retained');

  // 6. Verify audit log entry via API
  console.log('\n5. Verifying Audit Log recorded deletion...');
  const auditRes = await fetch(`${API_URL}/api/audit-log?limit=10`);
  const auditLogs = await auditRes.json();
  const deleteLog = auditLogs.find(l => l.action === 'DELETE_SLIDE' && l.slide_id === testSlideId);
  assert(deleteLog !== undefined, `Audit log entry recorded for DELETE_SLIDE with slide ID ${testSlideId}`);

  await browser.close();

  console.log('\n====================================================');
  console.log(` PATIENT DELETION TEST SUMMARY: ${passed} PASSED, ${failed} FAILED`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  }
}

runDeleteTests().catch(err => {
  console.error('Test execution error:', err);
  process.exit(1);
});
