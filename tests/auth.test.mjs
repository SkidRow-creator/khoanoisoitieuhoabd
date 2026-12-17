import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import crypto from 'node:crypto';
import path from 'node:path';

const ROOT = path.resolve(import.meta.dirname, '..');
const CODE_GS_PATH = path.join(ROOT, 'apps-script', 'Code.gs');
const INDEX_HTML_PATH = path.join(ROOT, 'index.html');

function createAuthAppsScriptContext({
  scriptProps = {},
  tokenInfoResponse = { status: 200, body: {} }
} = {}) {
  const propsStore = { ...scriptProps };

  const ctx = {
    console,
    Date,
    Math,
    JSON,
    RegExp,
    Array,
    Object,
    String,
    Number,
    Boolean,
    Error,
    parseInt,
    parseFloat,
    isNaN,
    encodeURIComponent,
    PropertiesService: {
      getScriptProperties: () => ({
        getProperty: k => (Object.prototype.hasOwnProperty.call(propsStore, k) ? propsStore[k] : null),
        setProperty: (k, v) => { propsStore[k] = String(v); }
      })
    },
    UrlFetchApp: {
      fetch() {
        return {
          getResponseCode: () => tokenInfoResponse.status,
          getContentText: () => JSON.stringify(tokenInfoResponse.body)
        };
      }
    },
    Utilities: {
      getUuid: () => '11111111-2222-3333-4444-555555555555',
      computeHmacSha256Signature(data, key) {
        return [...crypto.createHmac('sha256', key).update(data, 'utf8').digest()];
      },
      base64EncodeWebSafe(input) {
        const buf = Array.isArray(input) ? Buffer.from(input) : Buffer.from(String(input), 'utf8');
        return buf.toString('base64url');
      },
      base64DecodeWebSafe(b64) {
        return [...Buffer.from(b64, 'base64url')];
      },
      newBlob(bytes) {
        return {
          getDataAsString: () => Buffer.from(bytes).toString('utf8')
        };
      },
      formatDate(d) {
        return new Date(d).toISOString();
      }
    },
    ContentService: {
      MimeType: { JSON: 'application/json' },
      createTextOutput(text) {
        return {
          _text: text,
          setMimeType() { return this; }
        };
      }
    },
    SpreadsheetApp: { openById() { throw new Error('Should not open sheet when unauthorized'); } },
    DriveApp: { getFolderById() { throw new Error('Should not open drive when unauthorized'); } },
    LockService: { getScriptLock() { return { waitLock() {}, releaseLock() {} }; } }
  };

  const src = fs.readFileSync(CODE_GS_PATH, 'utf8');
  vm.createContext(ctx);
  vm.runInContext(src, ctx);
  const exports = vm.runInContext('({ CONFIG })', ctx);
  ctx.CONFIG = exports.CONFIG;
  ctx._propsStore = propsStore;
  return ctx;
}

test('Code.gs rejects protected actions when token is missing or invalid', () => {
  const ctx = createAuthAppsScriptContext();

  const getRes = JSON.parse(ctx.doGet({ parameter: { action: 'getSchedule' } })._text);
  assert.equal(getRes.ok, false);
  assert.equal(getRes.code, 'AUTH_REQUIRED');

  const postRes = JSON.parse(ctx.doPost({
    postData: { contents: JSON.stringify({ action: 'submitCase', procedureKey: 'capcuu', fields: {} }) }
  })._text);
  assert.equal(postRes.ok, false);
  assert.equal(postRes.code, 'AUTH_REQUIRED');
});

test('Code.gs loginWithGoogle_ allows nhanthu0165@gmail.com with matching aud and issues verifiable sessionToken', () => {
  const ctx = createAuthAppsScriptContext({
    scriptProps: { GOOGLE_CLIENT_ID: 'client-123.apps.googleusercontent.com' },
    tokenInfoResponse: {
      status: 200,
      body: {
        aud: 'client-123.apps.googleusercontent.com',
        iss: 'https://accounts.google.com',
        email: 'nhanthu0165@gmail.com',
        email_verified: 'true',
        name: 'BS Nhan',
        exp: String(Math.floor(Date.now() / 1000) + 3600)
      }
    }
  });

  const login = ctx.loginWithGoogle_('fake-google-jwt');
  assert.equal(login.ok, true);
  assert.ok(login.sessionToken);
  assert.equal(login.user.email, 'nhanthu0165@gmail.com');

  const verified = ctx.verifySessionToken_(login.sessionToken);
  assert.equal(verified.ok, true);
  assert.equal(verified.email, 'nhanthu0165@gmail.com');

  // Tampering token signature must fail
  const tampered = login.sessionToken.slice(0, -2) + 'xx';
  const badVerify = ctx.verifySessionToken_(tampered);
  assert.equal(badVerify.ok, false);
});

test('Code.gs loginWithGoogle_ allows nsth.bvbd@gmail.com (case-insensitive)', () => {
  const ctx = createAuthAppsScriptContext({
    scriptProps: { GOOGLE_CLIENT_ID: 'client-123.apps.googleusercontent.com' },
    tokenInfoResponse: {
      status: 200,
      body: {
        aud: 'client-123.apps.googleusercontent.com',
        iss: 'https://accounts.google.com',
        email: 'Nsth.Bvbd@gmail.com',
        email_verified: 'true',
        name: 'Khoa NSTH',
        exp: String(Math.floor(Date.now() / 1000) + 3600)
      }
    }
  });

  const login = ctx.loginWithGoogle_('jwt-dept');
  assert.equal(login.ok, true);
  assert.equal(login.user.email, 'nsth.bvbd@gmail.com');
});

test('Code.gs loginWithGoogle_ allows binhanstu14@gmail.com', () => {
  const ctx = createAuthAppsScriptContext({
    scriptProps: { GOOGLE_CLIENT_ID: 'client-123.apps.googleusercontent.com' },
    tokenInfoResponse: {
      status: 200,
      body: {
        aud: 'client-123.apps.googleusercontent.com',
        iss: 'https://accounts.google.com',
        email: 'BinhAnStu14@gmail.com',
        email_verified: 'true',
        name: 'Binh An',
        exp: String(Math.floor(Date.now() / 1000) + 3600)
      }
    }
  });

  const login = ctx.loginWithGoogle_('jwt-binhan');
  assert.equal(login.ok, true);
  assert.equal(login.user.email, 'binhanstu14@gmail.com');
});

test('Code.gs loginWithGoogle_ rejects non-allowlisted email or wrong aud', () => {
  const wrongEmailCtx = createAuthAppsScriptContext({
    scriptProps: { GOOGLE_CLIENT_ID: 'client-123.apps.googleusercontent.com' },
    tokenInfoResponse: {
      status: 200,
      body: {
        aud: 'client-123.apps.googleusercontent.com',
        iss: 'https://accounts.google.com',
        email: 'stranger@gmail.com',
        email_verified: 'true',
        exp: String(Math.floor(Date.now() / 1000) + 3600)
      }
    }
  });
  const res1 = wrongEmailCtx.loginWithGoogle_('jwt-1');
  assert.equal(res1.ok, false);
  assert.equal(res1.code, 'AUTH_FORBIDDEN');

  const wrongAudCtx = createAuthAppsScriptContext({
    scriptProps: { GOOGLE_CLIENT_ID: 'client-123.apps.googleusercontent.com' },
    tokenInfoResponse: {
      status: 200,
      body: {
        aud: 'other-client.apps.googleusercontent.com',
        iss: 'https://accounts.google.com',
        email: 'nhanthu0165@gmail.com',
        email_verified: 'true',
        exp: String(Math.floor(Date.now() / 1000) + 3600)
      }
    }
  });
  const res2 = wrongAudCtx.loginWithGoogle_('jwt-2');
  assert.equal(res2.ok, false);
});

test('index.html includes #auth-gate, Google Sign-In script, and hides portal until authenticated', () => {
  const html = fs.readFileSync(INDEX_HTML_PATH, 'utf8');
  assert.match(html, /accounts\.google\.com\/gsi\/client/);
  assert.match(html, /id="auth-gate"/);
  assert.match(html, /id="portal-root"[^>]*style="display:\s*none;?"/);
  assert.match(html, /function handleGoogleCredentialResponse/);
  assert.match(html, /function logoutPortal/);
  assert.doesNotMatch(html, /Cấu hình Google OAuth Client ID/);
  assert.doesNotMatch(html, /id="auth-client-id-input"/);
  assert.doesNotMatch(html, /id="auth-gas-url-input"/);
});
