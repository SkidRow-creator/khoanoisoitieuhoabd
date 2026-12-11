import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createDomStubs(overrides = {}) {
  const elMap = {};
  const makeStub = (id = '') => ({
    id,
    value: '',
    textContent: '',
    innerHTML: '',
    style: {},
    classList: { toggle() {}, add() {}, remove() {}, contains: () => false },
    addEventListener() {},
    querySelector: () => makeStub(),
    querySelectorAll: () => [],
  });
  const getEl = (id) => {
    if (overrides[id]) return overrides[id];
    if (!elMap[id]) elMap[id] = makeStub(id);
    return elMap[id];
  };
  return { elMap, getEl };
}

test('index.html includes viewport-fit=cover, 44px touch targets, 16px mobile inputs, bottom-sheet modals, bottom nav, and SVG icons', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assert.match(html, /viewport-fit=cover/);
  assert.match(html, /safe-area-inset-bottom/);
  assert.match(html, /touch-action:\s*manipulation/);
  assert.match(html, /overscroll-behavior:\s*contain/);
  assert.match(html, /prefers-reduced-motion/);
  assert.match(html, /#f1f5f9/);
  assert.match(html, /\.mobile-schedule-view\s*\{/);
  assert.match(html, /\.mobile-day-strip\s*\{/);
  assert.match(html, /\.mobile-bottom-nav\s*\{/);
  assert.match(html, /id="mobile-bottom-nav"/);
  assert.match(html, /id="mbnav-weekly"/);
  assert.match(html, /id="mbnav-doctors"/);
  assert.match(html, /id="mbnav-nurses"/);
  assert.match(html, /scroll-snap-type:\s*x mandatory/);
  assert.match(html, /min-height:\s*44px/);
  assert.match(html, /font-size:\s*16px/);
  assert.match(html, /align-items:\s*flex-end/);
  assert.match(html, /\.duty-edit-input/);

  // Action buttons should use crisp inline SVG icons instead of emoji symbols
  for (const emoji of ['➕', '📊', '📄', '📁']) {
    assert.ok(!html.includes(emoji), `Expected emoji icon ${emoji} to be replaced by inline SVG`);
  }
  assert.match(html, /<svg\s+[^>]*class="ui-icon"/);

  // #mobile-bottom-nav must live inside #portal-root so it stays hidden on #auth-gate
  const portalStart = html.indexOf('id="portal-root"');
  const bottomNavIdx = html.indexOf('id="mobile-bottom-nav"');
  const reportModalIdx = html.indexOf('id="report-modal"');
  assert.ok(portalStart > 0 && bottomNavIdx > portalStart && bottomNavIdx < reportModalIdx);
});

test('index.html renders mobile day-switcher cards for weekly schedule and duty rosters (including edit mode)', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const mainScript = scriptMatches[scriptMatches.length - 1][1];
  new vm.Script(mainScript);

  const scheduleContent = { innerHTML: '', style: {} };
  const scheduleStats = { innerHTML: '', style: {} };
  const weekLabel = { textContent: '', style: {} };
  const weekendNote = { innerHTML: '', style: {} };
  const methodFilter = { value: 'ALL' };
  const searchInput = { value: '' };

  const { getEl } = createDomStubs({
    'schedule-content': scheduleContent,
    'schedule-stats': scheduleStats,
    'schedule-week-label': weekLabel,
    'schedule-weekend-note': weekendNote,
    'schedule-method-filter': methodFilter,
    'schedule-search': searchInput,
  });

  const ctx = {
    console,
    Date,
    Math,
    JSON,
    Set,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    URL,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { getElementById: getEl, addEventListener() {} },
    window: { innerWidth: 390 },
  };

  vm.createContext(ctx);
  vm.runInContext(mainScript, ctx);

  // Set sample week and schedule items
  vm.runInContext(`
    scheduleWeekMondayYmd = '2026-12-14';
    scheduleViewMode = 'weekly';
    scheduleItems = [
      { ngayYmd: '2026-12-14', ngayDmy: '14/12/2026', ten: 'BENH NHAN T2', namsinh: '1980', mahs: 'HS01', khoa: 'TQ1', phuongPhap: 'ERCP', bacSi: 'Bs Sang' },
      { ngayYmd: '2026-12-16', ngayDmy: '16/12/2026', ten: 'BENH NHAN T4', namsinh: '1975', mahs: 'HS02', khoa: 'TQ2', phuongPhap: 'ESD', bacSi: 'Bs Khoi' }
    ];
    mobileScheduleDayIndex = 0;
    renderSchedule();
  `, ctx);

  assert.match(scheduleContent.innerHTML, /class="schedule-table weekly-grid"/);
  assert.match(scheduleContent.innerHTML, /class="mobile-schedule-view"/);
  assert.match(scheduleContent.innerHTML, /class="mobile-day-strip"/);
  assert.match(scheduleContent.innerHTML, /BENH NHAN T2/);
  assert.doesNotMatch(scheduleContent.innerHTML.split('class="mobile-schedule-view"')[1], /BENH NHAN T4/);

  // Switching mobile day to Wednesday (index 2) updates mobile cards
  vm.runInContext(`setMobileScheduleDay(2);`, ctx);
  const mobileHtmlWed = scheduleContent.innerHTML.split('class="mobile-schedule-view"')[1];
  assert.match(mobileHtmlWed, /BENH NHAN T4/);

  // Switching mobile day to 'all' renders all days in the week
  vm.runInContext(`setMobileScheduleDay('all');`, ctx);
  const mobileHtmlAll = scheduleContent.innerHTML.split('class="mobile-schedule-view"')[1];
  assert.match(mobileHtmlAll, /BENH NHAN T2/);
  assert.match(mobileHtmlAll, /BENH NHAN T4/);

  // Duty roster (nurses) renders mobile day-switcher cards + editable inputs when editing
  vm.runInContext(`
    scheduleWeekMondayYmd = '2026-11-30';
    scheduleViewMode = 'nurses';
    isDutyEditing = true;
    dutyDraftRows = cloneDutyRows(NURSE_DUTY_ROWS, DEFAULT_DUTY_SEED['2026-11-30'].nurses);
    mobileDutyDayIndex = 0;
    renderSchedule();
  `, ctx);

  assert.match(scheduleContent.innerHTML, /class="schedule-table duty-table"/);
  const mobileDutyHtml = scheduleContent.innerHTML.split('class="mobile-schedule-view"')[1];
  assert.match(mobileDutyHtml, /class="mobile-day-strip"/);
  assert.match(mobileDutyHtml, /class="duty-edit-input"/);
  assert.match(mobileDutyHtml, /Dạ Dày 1 — Chiều/);
  assert.match(mobileDutyHtml, /NGHỈ — BÙ/i);
  assert.match(mobileDutyHtml, /<span>T2<\/span>/);

  // Bottom navigation active state stays synchronized with setScheduleView()
  const mbWeeklyToggle = [];
  const mbDoctorsToggle = [];
  const mbNursesToggle = [];
  ctx.document = {
    getElementById: (id) => {
      if (id === 'mbnav-weekly') return { classList: { toggle: (cls, val) => mbWeeklyToggle.push([cls, val]) } };
      if (id === 'mbnav-doctors') return { classList: { toggle: (cls, val) => mbDoctorsToggle.push([cls, val]) } };
      if (id === 'mbnav-nurses') return { classList: { toggle: (cls, val) => mbNursesToggle.push([cls, val]) } };
      return getEl(id);
    },
    addEventListener() {},
  };
  vm.runInContext(`
    loadDutyWeek = () => {};
    setScheduleView('doctors');
  `, ctx);
  assert.deepEqual(mbDoctorsToggle.at(-1), ['active', true]);
  assert.deepEqual(mbWeeklyToggle.at(-1), ['active', false]);
  assert.deepEqual(mbNursesToggle.at(-1), ['active', false]);
});
