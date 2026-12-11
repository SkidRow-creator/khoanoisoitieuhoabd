import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

test('index.html includes title, favicon, cursor:pointer on .proc-card, :focus-visible, sticky table col, print stylesheet, and removes dead media rules', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assert.match(html, /<title>[^<]*Khoa Nội soi Tiêu hóa[^<]*<\/title>/);
  assert.match(html, /<link rel="icon" href="data:image\/svg\+xml,/);
  assert.match(html, /:focus-visible/);
  assert.match(html, /@media print\s*\{/);
  assert.match(html, /grid-template-columns:\s*minmax\(118px,\s*38%\)\s*1fr/);

  const procCardMatch = html.match(/\.proc-card\s*\{[\s\S]*?\}/);
  assert.ok(procCardMatch);
  assert.match(procCardMatch[0], /cursor:\s*pointer/);

  const methodCellMatch = html.match(/\.method-cell\s*\{[\s\S]*?\}/);
  assert.ok(methodCellMatch);
  assert.match(methodCellMatch[0], /position:\s*sticky/);
  assert.match(methodCellMatch[0], /left:\s*0/);

  // Ensure dead @media (max-width: 480px) { .procedure-grid ... } rule is gone
  assert.doesNotMatch(html, /@media \(max-width:\s*480px\)\s*\{\s*\.procedure-grid/);
});

test('index.html renders day case counts on mobile day pills and skeleton loading markup', () => {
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

  const elMap = {
    'schedule-content': scheduleContent,
    'schedule-stats': scheduleStats,
    'schedule-week-label': weekLabel,
    'schedule-weekend-note': weekendNote,
    'schedule-method-filter': methodFilter,
    'schedule-search': searchInput,
  };

  const ctx = {
    console, Date, Math, JSON, Set, Array, Object, String, Number, Boolean, Error, URL,
    localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
    document: { getElementById: (id) => elMap[id] || makeStub(id), addEventListener() {} },
    window: {},
  };

  vm.createContext(ctx);
  vm.runInContext(mainScript, ctx);

  // Skeleton helper check
  const skelHtml = vm.runInContext('buildScheduleSkeletonHtml()', ctx);
  assert.match(skelHtml, /class="schedule-skeleton"/);
  assert.match(skelHtml, /skeleton-line/);

  // Day pill counts check
  vm.runInContext(`
    scheduleWeekMondayYmd = '2026-12-14';
    scheduleViewMode = 'weekly';
    scheduleItems = [
      { ngayYmd: '2026-12-14', ngayDmy: '14/12/2026', ten: 'BN 1', namsinh: '1980', mahs: '01', khoa: 'TQ1', phuongPhap: 'ERCP', bacSi: 'Bs Sang' },
      { ngayYmd: '2026-12-14', ngayDmy: '14/12/2026', ten: 'BN 2', namsinh: '1981', mahs: '02', khoa: 'TQ2', phuongPhap: 'ESD', bacSi: 'Bs Khoi' },
      { ngayYmd: '2026-12-16', ngayDmy: '16/12/2026', ten: 'BN 3', namsinh: '1982', mahs: '03', khoa: 'TQ1', phuongPhap: 'Nong', bacSi: 'Bs Danh' }
    ];
    mobileScheduleDayIndex = 0;
    renderSchedule();
  `, ctx);

  const mobileView = scheduleContent.innerHTML.split('class="mobile-schedule-view"')[1];
  assert.match(mobileView, /14\/12[\s\S]*?2 ca/);
  assert.match(mobileView, /15\/12[\s\S]*?0 ca/);
  assert.match(mobileView, /16\/12[\s\S]*?1 ca/);
  assert.match(mobileView, /Cả tuần[\s\S]*?3 ca/);
});
