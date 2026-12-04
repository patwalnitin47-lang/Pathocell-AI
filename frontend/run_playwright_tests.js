import { chromium } from 'playwright';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const SCREENSHOT_DIR = path.join(__dirname, 'screenshots');
const ARTIFACT_DIR = process.env.PATHOCELL_ARTIFACT_DIR;

if (!fs.existsSync(SCREENSHOT_DIR)) {
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
}

const VIEWPORTS = {
  phone: { name: 'Phone', width: 360, height: 800 },
  tablet: { name: 'Tablet', width: 768, height: 1024 },
  desktop: { name: 'Desktop', width: 1440, height: 900 }
};

const BASE_URL = 'http://127.0.0.1:5173';

const DEMO_USER = {
  id: 1,
  name: 'Dr. Sanket Kumar Tiwari',
  initials: 'SKT',
  role: 'Pathologist',
  email: 'dr.tiwari@pathocell.ai'
};

async function copyToArtifacts(filename) {
  if (!ARTIFACT_DIR) return;

  const src = path.join(SCREENSHOT_DIR, filename);
  const dest = path.join(ARTIFACT_DIR, filename);
  try {
    fs.copyFileSync(src, dest);
  } catch (err) {
    console.warn(`Could not copy screenshot to artifacts dir: ${err.message}`);
  }
}

async function runTests() {
  console.log('====================================================');
  console.log(' Starting PathoCell AI Playwright Verification Tests');
  console.log('====================================================\n');

  const browser = await chromium.launch({ headless: true });
  let totalTests = 0;
  let passedTests = 0;
  let failedTests = 0;

  function assert(condition, message) {
    totalTests++;
    if (condition) {
      passedTests++;
      console.log(`  ✓ PASS: ${message}`);
    } else {
      failedTests++;
      console.error(`  ✗ FAIL: ${message}`);
    }
  }

  try {
    // ----------------------------------------------------
    // TEST SUITE 1: Removed Patients Verification
    // ----------------------------------------------------
    console.log('\n--- 1. Testing Removed Demo Patients & Slide Count ---');
    {
      const context = await browser.newContext({ viewport: VIEWPORTS.desktop });
      const page = await context.newPage();
      await page.addInitScript((u) => {
        localStorage.setItem('pathocell_user', JSON.stringify(u));
      }, DEMO_USER);
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });

      // Wait for patient cards to load
      await page.waitForSelector('#patient-slide-count', { timeout: 8000 });
      const countText = await page.locator('#patient-slide-count').textContent();
      const expectedSlideCount = await page.evaluate(async () => {
        const response = await fetch('/api/slides');
        return response.ok ? (await response.json()).length : null;
      });
      const expectedCountText = expectedSlideCount === 1 ? '1 slide' : `${expectedSlideCount} slides`;
      assert(expectedSlideCount !== null && countText.includes(expectedCountText), `Patient count displays "${expectedCountText}" (Actual: "${countText}")`);

      const bodyText = await page.textContent('body');
      assert(!bodyText.includes('Ishaan'), 'Removed patient "Ishaan" does NOT appear anywhere on page');
      assert(!bodyText.includes('Karan Singh'), 'Removed patient "Karan Singh" does NOT appear anywhere on page');
      assert(!bodyText.includes('PAT-39B5FE'), 'Removed patient ID "PAT-39B5FE" does NOT appear anywhere on page');
      assert(!bodyText.includes('PAT-CB2F99'), 'Removed patient ID "PAT-CB2F99" does NOT appear anywhere on page');

      // Verify retained demo patients exist
      assert(bodyText.includes('Meera Iyer'), 'Retained patient "Meera Iyer" is present');
      assert(bodyText.includes('Rahul Verma'), 'Retained patient "Rahul Verma" is present');
      assert(bodyText.includes('Anita Sharma'), 'Retained patient "Anita Sharma" is present');

      await context.close();
    }

    // ----------------------------------------------------
    // TEST SUITE 2: Theme Persistence & Switcher
    // ----------------------------------------------------
    console.log('\n--- 2. Testing Theme Switcher & Persistence ---');
    {
      const context = await browser.newContext({ viewport: VIEWPORTS.desktop });
      const page = await context.newPage();
      await page.addInitScript((u) => {
        localStorage.setItem('pathocell_user', JSON.stringify(u));
      }, DEMO_USER);
      await page.goto(BASE_URL, { waitUntil: 'networkidle' });

      // Open theme dropdown
      await page.click('#header-theme-toggle');
      await page.waitForSelector('#theme-dropdown-menu');

      // Select Dark
      await page.click('#theme-opt-dark');
      await page.waitForTimeout(200);

      const darkThemeAttr = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      const darkPref = await page.evaluate(() => localStorage.getItem('pathocell_theme_preference'));
      assert(darkThemeAttr === 'dark', `Data-theme set to dark on HTML element (Actual: "${darkThemeAttr}")`);
      assert(darkPref === 'dark', `Theme preference saved in localStorage as "dark" (Actual: "${darkPref}")`);

      // Reload page to verify persistence before first paint
      await page.reload({ waitUntil: 'networkidle' });
      const reloadedTheme = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      assert(reloadedTheme === 'dark', `Dark theme persisted after page reload (Actual: "${reloadedTheme}")`);

      // Switch back to Light
      await page.click('#header-theme-toggle');
      await page.waitForSelector('#theme-dropdown-menu');
      await page.click('#theme-opt-light');
      await page.waitForTimeout(200);

      const lightThemeAttr = await page.evaluate(() => document.documentElement.getAttribute('data-theme'));
      assert(lightThemeAttr === 'light', `Switched back to light theme (Actual: "${lightThemeAttr}")`);

      await context.close();
    }

    // ----------------------------------------------------
    // TEST SUITE 3: Multi-Viewport Tests & Screenshots
    // Phone (360x800), Tablet (768x1024), Desktop (1440x900)
    // ----------------------------------------------------
    for (const [vpKey, vp] of Object.entries(VIEWPORTS)) {
      for (const theme of ['light', 'dark']) {
        console.log(`\n--- 3. Testing ${vp.name} (${vp.width}x${vp.height}) in ${theme.toUpperCase()} theme ---`);

        // ==========================================
        // Part A: Workspace View Testing & Screenshot
        // ==========================================
        const wsContext = await browser.newContext({
          viewport: { width: vp.width, height: vp.height }
        });
        const wsPage = await wsContext.newPage();
        await wsPage.addInitScript(({ th, u }) => {
          localStorage.setItem('pathocell_theme_preference', th);
          localStorage.setItem('pathocell_user', JSON.stringify(u));
        }, { th: theme, u: DEMO_USER });

        await wsPage.goto(BASE_URL, { waitUntil: 'networkidle' });
        await wsPage.waitForTimeout(400);

        // Verify correct data-theme on workspace
        const appliedTheme = await wsPage.evaluate(() => document.documentElement.getAttribute('data-theme'));
        assert(appliedTheme === theme, `Workspace theme correctly applied as "${theme}"`);

        // Verify NO horizontal scrollbar on workspace
        const wsNoHorizScroll = await wsPage.evaluate(() => {
          return document.documentElement.scrollWidth <= window.innerWidth;
        });
        assert(wsNoHorizScroll, `No horizontal scroll on Workspace ${vp.name} in ${theme} mode (scrollWidth <= innerWidth)`);

        // Check key buttons reachable by viewport
        if (vpKey === 'phone') {
          // Mobile list view: FAB visible
          const fabVisible = await wsPage.isVisible('#btn-mobile-fab-upload');
          assert(fabVisible, 'Mobile Floating Action Button (FAB) is visible');

          // Select first patient card to test mobile detail view
          const firstCard = wsPage.locator('[id^="patient-card-"]').first();
          await firstCard.click();
          await wsPage.waitForTimeout(300);

          // Verify back button is visible
          const backVisible = await wsPage.isVisible('#btn-mobile-back-to-slides');
          assert(backVisible, 'Mobile Back to Slides button is reachable');

          // Verify bottom navigation tabs are present
          const tabSlide = await wsPage.isVisible('#tab-mobile-slide');
          const tabHeatmap = await wsPage.isVisible('#tab-mobile-heatmap');
          const tabResult = await wsPage.isVisible('#tab-mobile-result');
          const tabReview = await wsPage.isVisible('#tab-mobile-review');
          assert(tabSlide && tabHeatmap && tabResult && tabReview, 'All 4 mobile bottom tabs (Slide, Heatmap, Result, Review) are reachable');

          // Click Review tab and check sticky save decision button
          await wsPage.click('#tab-mobile-review');
          await wsPage.waitForTimeout(200);
          const saveBtnVisible = await wsPage.isVisible('#btn-save-decision');
          assert(saveBtnVisible, 'Sticky "Save Doctor\'s Decision" button is visible and reachable');

          // Return to Slide view for clean screenshot
          await wsPage.click('#tab-mobile-slide');
          await wsPage.waitForTimeout(200);
        } else if (vpKey === 'tablet') {
          // Tablet drawer toggle buttons
          const tabletSlidesBtn = await wsPage.isVisible('#btn-tablet-open-slides');
          const tabletResultsBtn = await wsPage.isVisible('#btn-tablet-open-results');
          assert(tabletSlidesBtn && tabletResultsBtn, 'Tablet Patient Slides and Results drawer buttons are reachable');

          // Open Results slide-over
          await wsPage.click('#btn-tablet-open-results');
          await wsPage.waitForTimeout(200);
          const saveDecisionVisible = await wsPage.isVisible('#btn-save-decision');
          assert(saveDecisionVisible, 'Doctor Review Save button reachable in tablet slide-over');
          // Close slide-over
          await wsPage.click('#btn-close-results-slideover');
          await wsPage.waitForTimeout(200);
        } else {
          // Desktop: 3-column workstation
          const uploadBtn = await wsPage.isVisible('#btn-upload-slide');
          const auditBtn = await wsPage.isVisible('#btn-audit-log');
          const saveBtn = await wsPage.isVisible('#btn-save-decision');
          assert(uploadBtn && auditBtn && saveBtn, 'Desktop Upload, Audit Log, and Save Doctor\'s Decision buttons reachable');
        }

        // Capture Workspace Screenshot
        const wsScreenshotName = `workspace-${vpKey}-${theme}.png`;
        const wsScreenshotPath = path.join(SCREENSHOT_DIR, wsScreenshotName);
        await wsPage.screenshot({ path: wsScreenshotPath, fullPage: false });
        await copyToArtifacts(wsScreenshotName);
        console.log(`  📸 Screenshot saved: ${wsScreenshotName}`);

        await wsContext.close();

        // ==========================================
        // Part B: Landing / Login Page Testing & Screenshot
        // ==========================================
        const landingContext = await browser.newContext({
          viewport: { width: vp.width, height: vp.height }
        });
        const landingPage = await landingContext.newPage();
        await landingPage.addInitScript((th) => {
          localStorage.setItem('pathocell_theme_preference', th);
          localStorage.setItem('pathocell_user', 'logged_out');
        }, theme);

        await landingPage.goto(BASE_URL, { waitUntil: 'networkidle' });
        await landingPage.waitForTimeout(400);

        // Verify Landing page has no horizontal scroll
        const landingNoHorizScroll = await landingPage.evaluate(() => {
          return document.documentElement.scrollWidth <= window.innerWidth;
        });
        assert(landingNoHorizScroll, `Landing page has no horizontal scroll on ${vp.name} in ${theme} mode`);

        // Check key landing buttons
        const signInBtnLocator = landingPage.locator('#btn-sign-in');
        await signInBtnLocator.scrollIntoViewIfNeeded();
        const signInBtn = await signInBtnLocator.isVisible();
        const viewDemoBtn = await landingPage.isVisible('#btn-view-demo');
        assert(signInBtn && viewDemoBtn, 'Sign In and View Demo buttons are visible and reachable');

        // Capture Landing Page Screenshot
        const landingScreenshotName = `landing-${vpKey}-${theme}.png`;
        const landingScreenshotPath = path.join(SCREENSHOT_DIR, landingScreenshotName);
        await landingPage.screenshot({ path: landingScreenshotPath, fullPage: false });
        await copyToArtifacts(landingScreenshotName);
        console.log(`  📸 Screenshot saved: ${landingScreenshotName}`);

        await landingContext.close();
      }
    }

  } catch (error) {
    console.error('Fatal error during test run:', error);
  } finally {
    await browser.close();
  }

  console.log('\n====================================================');
  console.log(` TEST SUMMARY: ${passedTests}/${totalTests} PASSED (${failedTests} FAILED)`);
  console.log('====================================================\n');

  if (failedTests > 0) {
    process.exit(1);
  }
}

runTests();
