/**
 * ICF Shim Integration Test Runner.
 * Runs shared scenarios against the local Express + ICF shim server.
 */
import { describe, it, before, after, afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { startServer, setConfig, deleteConfig } from './helpers/icf-server.mjs';
import { sharedTests } from './scenarios.mjs';

const RULESET = 'TestRS';

let server;

before(async () => {
  server = await startServer(true, 0);
});

after(async () => {
  server.close();
});

async function request(method, path, { body, contentType = 'application/json' } = {}) {
  const url = `http://localhost:${server.address().port}/zasis${path}`;
  const headers = { 'Content-Type': contentType };
  const options = { method, headers };
  if (body !== undefined) {
    options.body = typeof body === 'string' ? body : JSON.stringify(body);
  }
  const res = await fetch(url, options);
  let responseBody;
  const ct = res.headers.get('content-type') || '';
  if (ct.includes('application/json')) {
    // The transpiled /ui2/cl_json may emit unquoted hex/numc values — fix before parsing
    let text = await res.text();
    text = text.replace(/:([0-9A-Fa-f]{16,})/g, ':"$1"');
    responseBody = JSON.parse(text);
  } else {
    responseBody = await res.text();
  }
  return { status: res.status, body: responseBody, headers: Object.fromEntries(res.headers.entries()) };
}

sharedTests(describe, it, assert, request, RULESET);

describe('Ambiguous RuleSet (ICF shim only: duplicate RULESETID cannot be seeded on SAP)', () => {
  it('returns 500 with ZASIS_MSGS/025 when more than one header matches', async () => {
    const { status, body } = await request('POST', '/ruleSetExecution/DupRS', {
      body: { string_to_be_interpreted: 'test' },
    });
    assert.equal(status, 500);
    const error = body.ERROR || body.error;
    assert.ok(error, 'Expected error envelope');
    assert.equal(error.CODE || error.code, 'ZASIS_MSGS/025');
    assert.equal(error.STATUS || error.status, '500');
    assert.match(error.MESSAGE || error.message, /DupRS/);
  });
});

// ICF-only: bulk max items read from zasis_config
describe('POST /ruleSetExecution/{id}/bulk with configured BULK_MAX', () => {
  const bulkUrl = `/ruleSetExecution/${RULESET}/bulk`;
  const items = (n) => Array.from({ length: n }, (_, i) => ({ id: `id-${i + 1}`, string_to_be_interpreted: '<Start><A7X>MatA<End>' }));
  const getError = (body) => {
    const envelope = body.ERROR || body.error;
    assert.ok(envelope, 'Expected error envelope');
    return { code: envelope.CODE || envelope.code, message: envelope.MESSAGE || envelope.message };
  };

  after(async () => {
    await deleteConfig('BULK_MAX');
  });

  it('Custom limit rejects more items than configured', async () => {
    await setConfig('BULK_MAX', '3');
    const { status, body } = await request('POST', bulkUrl, { body: { items: items(4) } });
    assert.equal(status, 400);
    const error = getError(body);
    assert.equal(error.code, 'ZASIS_MSGS/021');
    assert.ok(error.message.includes('3'), 'Message should name the configured maximum');
  });

  it('Custom limit above default accepts more than 50 items', async () => {
    await setConfig('BULK_MAX', '60');
    const { status } = await request('POST', bulkUrl, { body: { items: items(60) } });
    assert.equal(status, 200);
  });

  it('Invalid value falls back to 50', async () => {
    await setConfig('BULK_MAX', 'abc');
    const { status, body } = await request('POST', bulkUrl, { body: { items: items(51) } });
    assert.equal(status, 400);
    assert.ok(getError(body).message.includes('50'));
  });

  it('Without a row falls back to 50', async () => {
    await deleteConfig('BULK_MAX');
    const ok = await request('POST', bulkUrl, { body: { items: items(50) } });
    assert.equal(ok.status, 200);
    const tooMany = await request('POST', bulkUrl, { body: { items: items(51) } });
    assert.equal(tooMany.status, 400);
  });
});

// ICF-only: sap-test must not change the configuration of a real system
describe('Configured input limits', () => {
  const url = `/ruleSetExecution/${RULESET}`;
  const codeOf = ({ status, body }) => {
    assert.equal(status, 400);
    const error = body.ERROR || body.error;
    assert.ok(error, 'Expected error envelope');
    return error.CODE || error.code;
  };

  afterEach(async () => {
    for (const key of ['BODY_MAX', 'INPUT_MAX', 'CTX_MAX']) {
      await deleteConfig(key);
    }
  });

  it('BODY_MAX replaces the default', async () => {
    await setConfig('BODY_MAX', '20');
    const body = { string_to_be_interpreted: 'x' };
    assert.equal(codeOf(await request('POST', url, { body })), 'ZASIS_MSGS/027');
  });

  it('INPUT_MAX replaces the default', async () => {
    await setConfig('INPUT_MAX', '10001');
    const ok = await request('POST', url, { body: { string_to_be_interpreted: 'x'.repeat(10001) } });
    assert.equal(ok.status, 200);
    const tooLong = await request('POST', url, { body: { string_to_be_interpreted: 'x'.repeat(10002) } });
    assert.equal(codeOf(tooLong), 'ZASIS_MSGS/028');
  });

  it('CTX_MAX replaces the default', async () => {
    await setConfig('CTX_MAX', '1');
    const context = [{ ctx_key: 'a', value: '1' }, { ctx_key: 'b', value: '2' }];
    const body = { string_to_be_interpreted: 'x', context };
    assert.equal(codeOf(await request('POST', url, { body })), 'ZASIS_MSGS/029');
  });
});
