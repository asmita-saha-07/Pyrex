import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright-core';

const BASE_URL = process.env.PYREX_FRONTEND_URL || 'http://localhost:5173';
const SCREENSHOT_DIR = process.env.PYREX_AUDIT_SCREENSHOTS || '';

const BROWSER_CANDIDATES = [
  process.env.CHROME_PATH,
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe',
  'C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe',
].filter(Boolean);

function findBrowserExecutable() {
  for (const p of BROWSER_CANDIDATES) {
    if (fs.existsSync(p)) return p;
  }
  throw new Error('No Chrome or Edge browser executable found on this machine.');
}

async function runDomDivAudit(page, routeLabel, themeMode) {
  return page.evaluate(
    ({ routeLabel: label, themeMode: mode }) => {
      const colorCanvas = document.createElement('canvas');
      colorCanvas.width = 1;
      colorCanvas.height = 1;
      const colorCtx = colorCanvas.getContext('2d', { willReadFrequently: true });

      function parseRgba(str) {
        if (!str || str === 'transparent') return { r: 0, g: 0, b: 0, a: 0 };
        const m = str.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)(?:[\s,/]+([\d.]+))?\s*\)/i);
        if (m) {
          return {
            r: Number(m[1]),
            g: Number(m[2]),
            b: Number(m[3]),
            a: m[4] === undefined ? 1 : Number(m[4]),
          };
        }
        // Fallback via 2D canvas resolves oklch(), lab(), color-mix(), hsl(), etc. natively
        if (colorCtx) {
          colorCtx.clearRect(0, 0, 1, 1);
          colorCtx.fillStyle = 'rgba(0,0,0,0)';
          colorCtx.fillStyle = str;
          colorCtx.fillRect(0, 0, 1, 1);
          const data = colorCtx.getImageData(0, 0, 1, 1).data;
          return { r: data[0], g: data[1], b: data[2], a: data[3] / 255 };
        }
        return { r: 0, g: 0, b: 0, a: 0 };
      }

      function blendOver(fg, bg) {
        const a = fg.a;
        return {
          r: fg.r * a + bg.r * (1 - a),
          g: fg.g * a + bg.g * (1 - a),
          b: fg.b * a + bg.b * (1 - a),
          a: 1,
        };
      }

      function relativeLuminance({ r, g, b }) {
        const toLin = (c) => {
          const v = c / 255;
          return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
        };
        return 0.2126 * toLin(r) + 0.7152 * toLin(g) + 0.0722 * toLin(b);
      }

      function contrastRatio(c1, c2) {
        const l1 = relativeLuminance(c1);
        const l2 = relativeLuminance(c2);
        const lighter = Math.max(l1, l2);
        const darker = Math.min(l1, l2);
        return (lighter + 0.05) / (darker + 0.05);
      }

      function effectiveBg(el) {
        // Base canvas Minecraft sky-blue color in light mode vs midnight in dark mode
        const base =
          mode === 'light'
            ? { r: 112, g: 184, b: 255, a: 1 }
            : { r: 0, g: 0, b: 24, a: 1 };
        const stack = [];
        let cur = el;
        while (cur && cur.nodeType === 1) {
          const style = getComputedStyle(cur);
          const bg = parseRgba(style.backgroundColor);
          if (bg.a > 0.01) {
            stack.push(bg);
            if (bg.a >= 0.99) break;
          }
          // Check light-mode gradient banners so gradient cards aren't mistaken for transparent sky
          if (style.backgroundImage && style.backgroundImage.includes('gradient')) {
            const firstRgb = style.backgroundImage.match(/rgb\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*\)/i);
            if (firstRgb) {
              stack.push(parseRgba(firstRgb[0]));
              break;
            }
          }
          cur = cur.parentElement;
        }
        let acc = base;
        for (let i = stack.length - 1; i >= 0; i -= 1) {
          acc = blendOver(stack[i], acc);
        }
        return acc;
      }

      function isVisible(el) {
        const style = getComputedStyle(el);
        if (
          style.display === 'none' ||
          style.visibility === 'hidden' ||
          Number(style.opacity) < 0.05
        ) {
          return false;
        }
        if (el.classList.contains('sr-only')) return false;
        const rect = el.getBoundingClientRect();
        return rect.width > 0.5 && rect.height > 0.5;
      }

      const vw = window.innerWidth;
      const docOverflow = document.documentElement.scrollWidth - vw;

      // 1. Check all divs for horizontal overflow and stray dark backgrounds in Light Mode
      const allDivs = Array.from(document.querySelectorAll('div'));
      const overflowingDivs = [];
      const strayDarkDivs = [];

      for (const div of allDivs) {
        if (!isVisible(div)) continue;
        if (div.closest('[aria-hidden="true"]')) continue;
        const style = getComputedStyle(div);
        if (style.pointerEvents === 'none') continue;
        const rect = div.getBoundingClientRect();

        // Check if inside an intentional horizontal scroller
        let insideScroller = false;
        let p = div.parentElement;
        while (p) {
          const ps = getComputedStyle(p);
          if (ps.overflowX === 'auto' || ps.overflowX === 'scroll' || ps.overflowX === 'hidden' || ps.overflowX === 'clip') {
            insideScroller = true;
            break;
          }
          p = p.parentElement;
        }

        if (!insideScroller && rect.right > vw + 4) {
          overflowingDivs.push({
            right: Math.round(rect.right),
            vw,
            classes: String(div.className || '').slice(0, 120),
            text: (div.innerText || '').trim().slice(0, 50),
          });
        }

        if (mode === 'light') {
          const inDarkSurface = Boolean(div.closest('[data-surface="dark-code"]'));
          if (!inDarkSurface) {
            const bg = parseRgba(style.backgroundColor);
            if (bg.a > 0.65 && rect.width >= 36 && rect.height >= 24) {
              const lum = relativeLuminance(bg);
              if (lum < 0.1) {
                strayDarkDivs.push({
                  bg: style.backgroundColor,
                  lum: Number(lum.toFixed(3)),
                  size: `${Math.round(rect.width)}x${Math.round(rect.height)}`,
                  classes: String(div.className || '').slice(0, 120),
                  text: (div.innerText || '').trim().slice(0, 50),
                });
              }
            }
          }
        }
      }

      // 2. Check WCAG contrast of visible leaf text elements
      const contrastIssues = [];
      const seenKeys = new Set();
      const textEls = Array.from(
        document.querySelectorAll('h1,h2,h3,h4,p,span,a,button,label,li,code,pre,input,textarea,select')
      );

      for (const el of textEls) {
        if (!isVisible(el)) continue;
        if (el.closest('[aria-hidden="true"]')) continue;
        // Skip elements whose text is purely from child elements unless direct text exists
        const directText = Array.from(el.childNodes)
          .filter((n) => n.nodeType === 3)
          .map((n) => (n.textContent || '').trim())
          .join(' ')
          .trim();
        if (!directText) continue;

        const style = getComputedStyle(el);
        const fgRaw = parseRgba(style.color);
        const bg = effectiveBg(el);
        const fg = fgRaw.a < 1 ? blendOver(fgRaw, bg) : fgRaw;
        const ratio = contrastRatio(fg, bg);

        const fontSize = parseFloat(style.fontSize) || 14;
        const fontWeight = parseInt(style.fontWeight, 10) || 400;
        const isLarge = fontSize >= 24 || (fontSize >= 18.66 && fontWeight >= 700);
        const minRatio = isLarge ? 3.0 : 4.5;

        if (ratio < minRatio) {
          const key = `${el.tagName}|${style.color}|rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)})|${directText.slice(0, 24)}`;
          if (!seenKeys.has(key)) {
            seenKeys.add(key);
            contrastIssues.push({
              tag: el.tagName.toLowerCase(),
              text: directText.slice(0, 55),
              ratio: Number(ratio.toFixed(2)),
              minRatio,
              fontSize: Math.round(fontSize),
              fg: style.color,
              bg: `rgb(${Math.round(bg.r)}, ${Math.round(bg.g)}, ${Math.round(bg.b)})`,
              inDarkSurface: Boolean(el.closest('[data-surface="dark-code"]')),
              classes: String(el.className || '').slice(0, 120),
            });
          }
        }
      }

      // 3. Check Cloud Backdrop Aesthetics & Transparent Page Wrapper
      const backdrop = document.querySelector('[data-testid="animated-pixel-backdrop"]');
      const clouds = Array.from(document.querySelectorAll('[data-cloud-layer="backdrop"]'));
      const backdropNonInteractive =
        backdrop !== null &&
        getComputedStyle(backdrop).pointerEvents === 'none' &&
        backdrop.getAttribute('aria-hidden') === 'true';
      const gridWrapper = document.querySelector('.bg-pixel-grid');
      const skyVisibleThroughGrid =
        gridWrapper === null || parseRgba(getComputedStyle(gridWrapper).backgroundColor).a < 0.05;

      return {
        route: label,
        theme: document.documentElement.dataset.theme,
        viewport: `${vw}x${window.innerHeight}`,
        divCount: allDivs.length,
        docOverflowPx: docOverflow,
        overflowingDivs: overflowingDivs.slice(0, 10),
        strayDarkDivs: strayDarkDivs.slice(0, 10),
        contrastIssueCount: contrastIssues.length,
        contrastIssues: contrastIssues.slice(0, 20),
        cloudCount: clouds.length,
        backdropNonInteractive,
        skyVisibleThroughGrid,
      };
    },
    { routeLabel, themeMode }
  );
}

async function main() {
  const executablePath = findBrowserExecutable();
  if (SCREENSHOT_DIR) {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  }

  const browser = await chromium.launch({
    executablePath,
    headless: true,
    args: ['--no-sandbox', '--disable-gpu-sandbox'],
  });

  const allReports = [];
  const consoleErrors = [];

  try {
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();

    page.on('console', (msg) => {
      if (msg.type() === 'error') {
        const txt = msg.text();
        // Ignore offline external font requests when running in sandboxed CI
        if (!txt.includes('ERR_NAME_NOT_RESOLVED')) {
          consoleErrors.push(txt);
        }
      }
    });
    page.on('pageerror', (err) => {
      consoleErrors.push(err.message);
    });

    // Enable Light Mode before navigating
    await page.addInitScript(() => {
      window.localStorage.setItem('pyrex-theme', 'light');
    });

    const desktopRoutes = [
      { path: '/', name: 'landing-light' },
      { path: '/dashboard', name: 'roadmap-light' },
      { path: '/practice', name: 'practice-light' },
      { path: '/leaderboard', name: 'leaderboard-light' },
      { path: '/events', name: 'events-light' },
      { path: '/community', name: 'community-light' },
      { path: '/login', name: 'auth-light' },
    ];

    for (const r of desktopRoutes) {
      await page.goto(`${BASE_URL}${r.path}`, { waitUntil: 'networkidle', timeout: 25000 });
      await page.waitForTimeout(700);
      const report = await runDomDivAudit(page, r.name, 'light');
      allReports.push(report);

      if (SCREENSHOT_DIR) {
        await page.screenshot({
          path: path.join(SCREENSHOT_DIR, `${r.name}.png`),
          fullPage: r.path === '/' || r.path === '/dashboard',
        });
      }
    }

    // Also audit interactive Study / Actual PDF Preview modal in Light Mode on /dashboard
    await page.goto(`${BASE_URL}/dashboard`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.waitForTimeout(600);
    const theoryBtn = page.getByRole('button', { name: /Learn Theory First|Explore Theory/i }).first();
    if (await theoryBtn.isVisible()) {
      await theoryBtn.click();
      await page.waitForTimeout(1600);
      const modalReport = await runDomDivAudit(page, 'study-pdf-modal-light', 'light');
      allReports.push(modalReport);
      if (SCREENSHOT_DIR) {
        await page.screenshot({ path: path.join(SCREENSHOT_DIR, 'study-pdf-modal-light.png') });
      }
    }

    // Interactive CodeMirror 6 IDE feature checks on /practice
    await page.goto(`${BASE_URL}/practice`, { waitUntil: 'networkidle', timeout: 25000 });
    await page.waitForTimeout(500);
    await page.getByRole('button', { name: /Clear/i }).click();
    const cmContent = page.locator('[data-testid="pyrex-code-editor"] .cm-content').first();
    await cmContent.click();

    // Test 1: Auto-closing parentheses & quotes
    await page.keyboard.type('print("Pyrex');
    const afterParenQuote = await cmContent.innerText();
    const autoCloseParenQuoteOk = afterParenQuote.includes('print("Pyrex")');

    // Test 2: Auto-closing brackets & braces
    await page.getByRole('button', { name: /Clear/i }).click();
    await cmContent.click();
    await page.keyboard.type('a = [1, {"k": 2');
    const afterBrackets = await cmContent.innerText();
    const autoCloseBracketsOk = afterBrackets.includes('a = [1, {"k": 2}]');

    // Test 3: Smart Python 4-space auto-indent after colon
    await page.getByRole('button', { name: /Clear/i }).click();
    await cmContent.click();
    await page.keyboard.type('def hero():');
    await page.keyboard.press('Enter');
    await page.keyboard.type('return 1');
    const afterIndent = await cmContent.innerText();
    const autoIndentOk = afterIndent.includes('def hero():') && afterIndent.includes('    return 1');

    // Test 4: Run preset code in live backend sandbox
    await page.getByRole('button', { name: /Owl Greeting/i }).click();
    await page.getByRole('button', { name: /Run Python/i }).click();
    await page.waitForTimeout(1200);
    const bodyTextAfterRun = await page.locator('pre').first().innerText().catch(() => '');
    const liveRunOk = bodyTextAfterRun.includes('Pyrex Quest Level 1!');

    const editorChecks = {
      autoCloseParenQuoteOk,
      autoCloseBracketsOk,
      autoIndentOk,
      liveRunOk,
      samples: { afterParenQuote, afterBrackets, afterIndent },
    };

    // Mobile responsive div overflow audit (390x844) in Light Mode
    const mobileCtx = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const mobilePage = await mobileCtx.newPage();
    await mobilePage.addInitScript(() => {
      window.localStorage.setItem('pyrex-theme', 'light');
    });
    for (const r of [
      { path: '/', name: 'landing-mobile-light' },
      { path: '/dashboard', name: 'roadmap-mobile-light' },
    ]) {
      await mobilePage.goto(`${BASE_URL}${r.path}`, { waitUntil: 'networkidle', timeout: 25000 });
      await mobilePage.waitForTimeout(600);
      const mReport = await runDomDivAudit(mobilePage, r.name, 'light');
      allReports.push(mReport);
      if (SCREENSHOT_DIR) {
        await mobilePage.screenshot({ path: path.join(SCREENSHOT_DIR, `${r.name}.png`) });
      }
    }
    await mobileCtx.close();

    // Quick Dark Mode regression check on / and /dashboard
    const darkCtx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const darkPage = await darkCtx.newPage();
    await darkPage.addInitScript(() => {
      window.localStorage.setItem('pyrex-theme', 'dark');
    });
    for (const r of [
      { path: '/', name: 'landing-dark' },
      { path: '/dashboard', name: 'roadmap-dark' },
    ]) {
      await darkPage.goto(`${BASE_URL}${r.path}`, { waitUntil: 'networkidle', timeout: 25000 });
      await darkPage.waitForTimeout(600);
      const dReport = await runDomDivAudit(darkPage, r.name, 'dark');
      allReports.push(dReport);
      if (SCREENSHOT_DIR) {
        await darkPage.screenshot({ path: path.join(SCREENSHOT_DIR, `${r.name}.png`) });
      }
    }
    await darkCtx.close();

    console.log(JSON.stringify({ consoleErrors, editorChecks, reports: allReports }, null, 2));

    const editorFailed =
      !editorChecks.autoCloseParenQuoteOk ||
      !editorChecks.autoCloseBracketsOk ||
      !editorChecks.autoIndentOk ||
      !editorChecks.liveRunOk;

    const totalFailures =
      (editorFailed ? 1 : 0) +
      allReports.reduce(
        (sum, r) =>
          sum +
          (r.docOverflowPx > 2 ? 1 : 0) +
          r.overflowingDivs.length +
          r.strayDarkDivs.length +
          r.contrastIssueCount +
          (r.cloudCount < 6 || !r.backdropNonInteractive || !r.skyVisibleThroughGrid ? 1 : 0),
        0
      );

    if (totalFailures > 0 || consoleErrors.length > 0) {
      process.exitCode = 1;
    }
  } finally {
    await browser.close();
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
