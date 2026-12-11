import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createExportTestContext() {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const scriptMatches = [...html.matchAll(/<script>([\s\S]*?)<\/script>/g)];
  const mainScript = scriptMatches[scriptMatches.length - 1][1];
  new vm.Script(mainScript);

  const elements = {};
  const makeEl = (id = '') => ({
    id,
    src: '',
    href: '',
    download: '',
    textContent: '',
    innerHTML: '',
    value: '',
    style: {},
    _classes: new Set(),
    classList: {
      add(c) { this._owner._classes.add(c); },
      remove(c) { this._owner._classes.delete(c); },
      toggle(c, f) {
        if (f === undefined) {
          if (this._owner._classes.has(c)) this._owner._classes.delete(c);
          else this._owner._classes.add(c);
        } else if (f) {
          this._owner._classes.add(c);
        } else {
          this._owner._classes.delete(c);
        }
      },
      contains(c) { return this._owner._classes.has(c); },
    },
    addEventListener() {},
    querySelector() { return makeEl(); },
    querySelectorAll() { return []; },
  });
  const getEl = (id) => {
    if (!elements[id]) {
      elements[id] = makeEl(id);
      elements[id].classList._owner = elements[id];
    }
    return elements[id];
  };

  const drawOps = [];
  let pendingRect = null;
  let pendingLine = null;
  const fake2dCtx = {
    font: '',
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    textAlign: 'left',
    textBaseline: 'top',
    save() {},
    restore() {},
    scale() {},
    beginPath() {
      pendingRect = null;
      pendingLine = null;
    },
    closePath() {},
    moveTo(x, y) {
      pendingLine = { x1: x, y1: y };
    },
    lineTo(x, y) {
      if (pendingLine && pendingLine.x2 === undefined) {
        pendingLine.x2 = x;
        pendingLine.y2 = y;
      }
    },
    quadraticCurveTo() {},
    arcTo() {},
    rect(x, y, w, h) {
      pendingRect = { x, y, w, h };
    },
    roundRect() {},
    fill() {
      if (pendingRect) {
        drawOps.push({ op: 'fillRect', ...pendingRect, style: this.fillStyle });
        pendingRect = null;
      }
    },
    stroke() {
      if (pendingLine && pendingLine.x2 !== undefined) {
        drawOps.push({ op: 'line', ...pendingLine });
        pendingLine = null;
      }
    },
    fillRect(x, y, w, h) {
      drawOps.push({ op: 'fillRect', x, y, w, h, style: this.fillStyle });
    },
    strokeRect() {},
    fillText(text, x, y) {
      drawOps.push({ op: 'fillText', text: String(text), x, y, style: this.fillStyle });
    },
    createLinearGradient() {
      return { addColorStop() {} };
    },
    measureText(txt) {
      return { width: String(txt || '').length * 8.2 };
    },
  };

  const createdCanvases = [];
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
    window: {},
    document: {
      getElementById: getEl,
      addEventListener() {},
      createElement(tag) {
        if (tag === 'canvas') {
          const c = {
            width: 0,
            height: 0,
            getContext: () => fake2dCtx,
            toDataURL: () => 'data:image/png;base64,FAKE_PNG_DATA',
          };
          createdCanvases.push(c);
          return c;
        }
        return makeEl(tag);
      },
    },
  };

  vm.createContext(ctx);
  vm.runInContext(mainScript, ctx);
  return { html, ctx, elements, createdCanvases, drawOps };
}

test('index.html has duty image export button and #duty-image-modal preview dialog', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');

  assert.match(html, /id="btn-export-duty-image"/);
  assert.match(html, /id="duty-image-modal"/);
  assert.match(html, /id="duty-image-preview"/);
  assert.match(html, /id="duty-image-download-btn"/);
  assert.match(html, /openDutyImageModal\(\)/);
  assert.match(html, /closeDutyImageModal\(\)/);
});

test('index.html enables Lưu ảnh only on doctors/nurses tabs, builds Template 2 model, and renders PNG preview in modal', () => {
  const { ctx, elements, createdCanvases } = createExportTestContext();

  // Hidden on weekly procedure schedule tab
  vm.runInContext(`
    scheduleViewMode = 'weekly';
    syncDutyToolbarControls();
  `, ctx);
  assert.equal(elements['btn-export-duty-image'].style.display, 'none');

  // Calling openDutyImageModal on weekly view must not open modal
  vm.runInContext(`openDutyImageModal();`, ctx);
  assert.equal(elements['duty-image-modal'].classList.contains('open'), false);

  // Shown on doctors tab and generates Retina 2x PNG preview
  vm.runInContext(`
    scheduleWeekMondayYmd = '2026-11-30';
    scheduleViewMode = 'doctors';
    syncDutyToolbarControls();
    openDutyImageModal();
  `, ctx);
  assert.notEqual(elements['btn-export-duty-image'].style.display, 'none');
  assert.equal(elements['duty-image-modal'].classList.contains('open'), true);
  assert.equal(elements['duty-image-preview'].src, 'data:image/png;base64,FAKE_PNG_DATA');
  assert.equal(elements['duty-image-download-btn'].download, 'Lich-cong-tac-Bac-si_30-11-2026.png');
  assert.ok(createdCanvases.length >= 1);
  assert.equal(createdCanvases[0].width, 3120);

  // Nurses tab reflects active draft edits and preserves group spans / highlights
  const modelJson = vm.runInContext(`
    scheduleViewMode = 'nurses';
    isDutyEditing = true;
    dutyDraftRows = cloneDutyRows(NURSE_DUTY_ROWS, DEFAULT_DUTY_SEED['2026-11-30'].nurses);
    dutyDraftRows.dd1_sang[0] = 'L.TUẤN, TÂM (SỬA)';
    openDutyImageModal();
    JSON.stringify(buildDutyImageModel('nurses', '2026-11-30'));
  `, ctx);

  const model = JSON.parse(modelJson);
  assert.equal(model.title, 'LỊCH CÔNG TÁC ĐIỀU DƯỠNG');
  assert.equal(model.fileName, 'Lich-cong-tac-Dieu-duong_30-11-2026.png');
  assert.equal(model.rows.length, 14);
  assert.equal(model.rows[0].values[0], 'L.TUẤN, TÂM (SỬA)');
  assert.equal(model.rows[0].groupSpan, 2);
  assert.equal(model.rows[0].rowBg, 'yellow');
  assert.equal(model.rows[13].rowBg, 'green');
});

test('renderDutyScheduleCanvas does not paint over merged groupSpan=2 column-1 labels or split header line', () => {
  const { ctx, drawOps } = createExportTestContext();

  vm.runInContext(`
    scheduleWeekMondayYmd = '2026-11-30';
    scheduleViewMode = 'nurses';
    isDutyEditing = false;
    openDutyImageModal();
  `, ctx);

  // Check each groupSpan=2 text label is never occluded by a subsequent rect fill
  const groupLabels = ['Dạ Dày 1', 'Trực tràng', 'ĐẠI TRÀNG 1'];
  for (const lbl of groupLabels) {
    const idx = drawOps.findIndex(o => o.op === 'fillText' && o.text.includes(lbl));
    assert.ok(idx !== -1, `Missing fillText for ${lbl}`);
    const t = drawOps[idx];
    const laterCover = drawOps.slice(idx + 1).find(o =>
      o.op === 'fillRect' &&
      o.x <= t.x && (o.x + o.w) >= t.x &&
      o.y < (t.y + 15) && (o.y + o.h) > t.y
    );
    assert.equal(laterCover, undefined, `Label "${lbl}" at (${t.x}, ${t.y}) was covered by ${JSON.stringify(laterCover)}`);
  }

  // First horizontal border below header (y = 28 + 108 + 20 + 56 = 212) must span full table from x=52 to x=1508
  const headerBottomLine = drawOps.find(o => o.op === 'line' && o.y1 === 212 && o.y2 === 212);
  assert.ok(headerBottomLine, 'Missing horizontal border directly below table header');
  assert.equal(headerBottomLine.x1, 52);
  assert.equal(headerBottomLine.x2, 1508);

  // Horizontal border between dd1_sang and dd1_chieu (first border below 212) must skip groupColW (52..238)
  const firstPairedSplit = drawOps.find(o => o.op === 'line' && o.y1 === o.y2 && o.y1 > 212 && o.y1 < 350);
  assert.ok(firstPairedSplit, 'Missing split line between dd1_sang and dd1_chieu');
  assert.equal(firstPairedSplit.x1, 52 + 186);
});
