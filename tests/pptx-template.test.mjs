import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const ROOT = path.resolve(import.meta.dirname, '..');
const PPTX_PATH = path.join(ROOT, 'template-bao-cao-truc.pptx');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function readZipEntries(buf) {
  const entries = {};
  let eocdOffset = -1;
  for (let i = buf.length - 22; i >= Math.max(0, buf.length - 65558); i--) {
    if (buf.readUInt32LE(i) === 0x06054b50) {
      eocdOffset = i;
      break;
    }
  }
  assert.ok(eocdOffset >= 0, 'Valid ZIP EOCD signature required');
  const cdOffset = buf.readUInt32LE(eocdOffset + 16);
  const totalEntries = buf.readUInt16LE(eocdOffset + 10);

  let pos = cdOffset;
  for (let i = 0; i < totalEntries; i++) {
    assert.equal(buf.readUInt32LE(pos), 0x02014b50);
    const compMethod = buf.readUInt16LE(pos + 10);
    const compSize = buf.readUInt32LE(pos + 20);
    const nameLen = buf.readUInt16LE(pos + 28);
    const extraLen = buf.readUInt16LE(pos + 30);
    const commentLen = buf.readUInt16LE(pos + 32);
    const localHeaderOffset = buf.readUInt32LE(pos + 42);
    const name = buf.subarray(pos + 46, pos + 46 + nameLen).toString('utf8');
    pos += 46 + nameLen + extraLen + commentLen;

    const lhNameLen = buf.readUInt16LE(localHeaderOffset + 26);
    const lhExtraLen = buf.readUInt16LE(localHeaderOffset + 28);
    const dataStart = localHeaderOffset + 30 + lhNameLen + lhExtraLen;
    const rawData = buf.subarray(dataStart, dataStart + compSize);
    entries[name] = compMethod === 8 ? zlib.inflateRawSync(rawData) : rawData;
  }
  return entries;
}

function getLogoRightEdgeEmu(entries) {
  let maxRight = 0;
  for (const masterName of ['ppt/slideMasters/slideMaster1.xml', 'ppt/slideMasters/slideMaster2.xml']) {
    if (!entries[masterName]) continue;
    const xml = entries[masterName].toString('utf8');
    for (const m of xml.matchAll(/<(?:p:pic|p:sp)\b[\s\S]*?<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>[\s\S]*?<\/(?:p:pic|p:sp)>/g)) {
      if (m[0].includes('<p:ph')) continue;
      const x = Number(m[1]);
      const y = Number(m[2]);
      const cx = Number(m[3]);
      if (y < 500000 && x < 2000000) {
        maxRight = Math.max(maxRight, x + cx);
      }
    }
  }
  return maxRight;
}

function getHeaderShapeInfo(slideXml) {
  const m = slideXml.match(/<p:sp>(?:(?!(<\/p:sp>)).)*?name="Google Shape;48;p8"[\s\S]*?<a:off x="(-?\d+)" y="(-?\d+)"\/>\s*<a:ext cx="(\d+)" cy="(\d+)"\/>[\s\S]*?<a:pPr[^>]*algn="([^"]+)"[\s\S]*?<\/p:sp>/);
  assert.ok(m, 'Header shape Google Shape;48;p8 must exist');
  return {
    x: Number(m[2]),
    y: Number(m[3]),
    cx: Number(m[4]),
    cy: Number(m[5]),
    algn: m[6],
  };
}

test('template-bao-cao-truc.pptx places report header box to the right of hospital logo without overlap', () => {
  const pptxBuf = fs.readFileSync(PPTX_PATH);
  const entries = readZipEntries(pptxBuf);
  const logoRight = getLogoRightEdgeEmu(entries);
  assert.ok(logoRight > 2000000, `Expected hospital logo bounds > 2M EMU, got ${logoRight}`);

  for (const slidePath of ['ppt/slides/slide2.xml', 'ppt/slides/slide6.xml']) {
    const info = getHeaderShapeInfo(entries[slidePath].toString('utf8'));
    assert.ok(
      info.x >= logoRight + 150000,
      `${slidePath} header x=${info.x} overlaps logo ending at ${logoRight}`
    );
    assert.ok(
      info.x + info.cx <= 12192000,
      `${slidePath} header right edge ${info.x + info.cx} exceeds 16:9 slide width`
    );
    assert.notEqual(info.algn, 'l', `${slidePath} header should not be left-aligned into logo area`);
  }
});

test('index.html embedded PPTX template matches template-bao-cao-truc.pptx bytes', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  const m = html.match(/id="embedded-pptx-template"[^>]*>([\s\S]*?)<\/script>/);
  assert.ok(m, '#embedded-pptx-template must exist in index.html');
  const embeddedBuf = Buffer.from(m[1].trim(), 'base64');
  const fileBuf = fs.readFileSync(PPTX_PATH);
  assert.equal(Buffer.compare(embeddedBuf, fileBuf), 0, 'Embedded template must stay synced with template-bao-cao-truc.pptx');
});
