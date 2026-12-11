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
    beginPath() {},
    closePath() {},
    moveTo() {},
    lineTo() {},
    quadraticCurveTo() {},
    arcTo() {},
    rect() {},
    roundRect() {},
    fill() {},
    stroke() {},
    fillRect() {},
    strokeRect() {},
    fillText() {},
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
  return { html, ctx, elements, createdCanvases };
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
