/**
 * Shared integration test scenarios for the ZASIS HTTP handler.
 *
 * These scenarios run against BOTH the ICF shim (localhost) and real SAP.
 * Authorization tests are NOT here — they live in sap-auth.test.mjs.
 *
 * Both runners call only sharedTests(). Add new scenario groups there, so that they
 * run in both environments.
 *
 * Each function receives:
 *   - describe, it, assert: test framework primitives
 *   - request(method, path, {body?, contentType?}): HTTP helper returning {status, body, headers}
 *   - ruleSetId: the RuleSet name to use (seeded in ICF / existing on SAP)
 */

export function sharedTests(...args) {
  postExecutionTests(...args);
  getTests(...args);
  exportTests(...args);
  methodTests(...args);
  errorFormatTests(...args);
  bulkTests(...args);
  inputLimitTests(...args);
}

function postExecutionTests(describe, it, assert, request, ruleSetId) {
  describe('POST /ruleSetExecution', () => {

    it(`${ruleSetId} extracts MaterialNo from barcode`, async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: { string_to_be_interpreted: '<Start><A7X>MyMaterialNumber<B52H>MyDeliveryNote<End>' },
      });
      assert.equal(status, 200);
      const results = body.RESULTS || body.results;
      const mat = results.find(r => (r.TARGETFIELD || r.targetfield) === 'MaterialNo');
      assert.ok(mat, 'Expected MaterialNo result');
      assert.equal(mat.INTERPRETATIONRESULT || mat.interpretationresult, 'MyMaterialNumber');
    });

    it(`${ruleSetId} returns no match for unrecognized tags`, async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: { string_to_be_interpreted: '<Start><UNKNOWN>Value<End>' },
      });
      assert.equal(status, 200);
      const results = body.RESULTS || body.results;
      assert.ok(
        results.every(r => (r.INTERPRETATIONRESULT || r.interpretationresult) === 'no match'),
        'All items should be no match',
      );
    });

    it('Context is returned in the output', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: {
          string_to_be_interpreted: '<Start><A7X>MyMaterialNumber<End>',
          context: [{ ctx_key: 'plant', value: '1000' }],
        },
      });
      assert.equal(status, 200);
      const context = body.CONTEXT || body.context;
      assert.ok(context, 'Expected context in response');
      assert.equal(context.length, 1);
      assert.equal(context[0].CTX_KEY || context[0].ctx_key, 'plant');
      assert.equal(context[0].VALUE || context[0].value, '1000');
    });

    it('Context with multiple entries round-trips', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: {
          string_to_be_interpreted: '<Start><A7X>MyMaterialNumber<B52H>MyDeliveryNote<End>',
          context: [
            { ctx_key: 'plant', value: '1000' },
            { ctx_key: 'source', value: 'scanner_01' },
          ],
        },
      });
      assert.equal(status, 200);
      const results = body.RESULTS || body.results;
      const mat = results.find(r => (r.TARGETFIELD || r.targetfield) === 'MaterialNo');
      assert.ok(mat, 'Expected MaterialNo result');
      assert.equal(mat.INTERPRETATIONRESULT || mat.interpretationresult, 'MyMaterialNumber');
    });

    it('Empty context array returns 200', async () => {
      const { status } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: { string_to_be_interpreted: '<Start><A7X>MyMaterialNumber<End>', context: [] },
      });
      assert.equal(status, 200);
    });

    it('Empty string returns 400 with structured error', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: { string_to_be_interpreted: '' },
      });
      assert.equal(status, 400);
      assert.ok(body.ERROR || body.error, 'Expected error envelope');
      const error = body.ERROR || body.error;
      assert.ok((error.CODE || error.code), 'Expected error code');
      assert.ok((error.MESSAGE || error.message), 'Expected error message');
      assert.equal(error.STATUS || error.status, '400');
    });

    it('Missing string_to_be_interpreted returns 400 with structured error', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: {},
      });
      assert.equal(status, 400);
      assert.ok(body.ERROR || body.error, 'Expected error envelope');
      const error = body.ERROR || body.error;
      assert.equal(error.STATUS || error.status, '400');
    });

    it('Unknown RuleSet returns 400 with error code', async () => {
      const { status, body } = await request('POST', '/ruleSetExecution/UNKNOWN_RS', {
        body: { string_to_be_interpreted: 'test' },
      });
      assert.equal(status, 400);
      assert.ok(body.ERROR || body.error, 'Expected error envelope');
      const error = body.ERROR || body.error;
      assert.ok((error.CODE || error.code).includes('ZASIS_MSGS'), 'Expected ZASIS_MSGS code');
      assert.equal(error.STATUS || error.status, '400');
    });

    it('Wrong Content-Type returns 400 with structured error', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: 'some plain text',
        contentType: 'text/plain',
      });
      assert.equal(status, 400);
      assert.ok(body.ERROR || body.error, 'Expected error envelope');
    });

  });
}

function bulkTests(describe, it, assert, request, ruleSetId) {
  describe('POST /ruleSetExecution/{id}/bulk', () => {
    const pick = (obj, key) => obj[key.toUpperCase()] ?? obj[key.toLowerCase()];
    const resultFor = (output, field) =>
      pick(output, 'RESULTS').find(r => pick(r, 'TARGETFIELD') === field);

    it('All items ok, order preserved, summary correct', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}/bulk`, {
        body: {
          items: [
            { id: 'scan-002', string_to_be_interpreted: '<Start><A7X>MatB<End>' },
            { id: 'scan-001', string_to_be_interpreted: '<Start><A7X>MatA<End>', context: [{ ctx_key: 'plant', value: '1000' }] },
            { id: 'scan-003', string_to_be_interpreted: '<Start><A7X>MatC<B52H>Del<End>' },
          ],
        },
      });
      assert.equal(status, 200);
      assert.equal(pick(body, 'RULESETID').trim(), ruleSetId);
      const summary = pick(body, 'SUMMARY');
      assert.equal(pick(summary, 'TOTAL'), 3);
      assert.equal(pick(summary, 'OK'), 3);
      assert.equal(pick(summary, 'FAILED'), 0);
      assert.equal(pick(summary, 'SKIPPEDONPREVERROR'), 0);
      const items = pick(body, 'ITEMS');
      assert.deepEqual(items.map(i => pick(i, 'ID')), ['scan-002', 'scan-001', 'scan-003']);
      assert.ok(items.every(i => pick(i, 'STATUS') === 'ok'));
      const outputs = items.map(i => pick(i, 'OUTPUT'));
      assert.equal(pick(resultFor(outputs[0], 'MaterialNo'), 'INTERPRETATIONRESULT'), 'MatB');
      assert.equal(pick(resultFor(outputs[1], 'MaterialNo'), 'INTERPRETATIONRESULT'), 'MatA');
      assert.equal(pick(resultFor(outputs[2], 'MaterialNo'), 'INTERPRETATIONRESULT'), 'MatC');
      const context = pick(outputs[1], 'CONTEXT');
      assert.equal(context.length, 1);
      assert.equal(pick(context[0], 'VALUE'), '1000');
    });

    it('No match item is ok', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}/bulk`, {
        body: { items: [{ id: 'nm', string_to_be_interpreted: '<Start><UNKNOWN>Value<End>' }] },
      });
      assert.equal(status, 200);
      const [item] = pick(body, 'ITEMS');
      assert.equal(pick(item, 'STATUS'), 'ok');
      assert.ok(pick(pick(item, 'OUTPUT'), 'RESULTS')
        .every(r => pick(r, 'INTERPRETATIONRESULT') === 'no match'));
    });

    it('includeTrace and unknown fields are ignored', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}/bulk`, {
        body: {
          items: [{ id: 'a', string_to_be_interpreted: '<Start><A7X>MatA<End>', foo: 1 }],
          options: { includeTrace: true },
          unknownField: 'x',
        },
      });
      assert.equal(status, 200);
      const [item] = pick(body, 'ITEMS');
      assert.equal(pick(item, 'STATUS'), 'ok');
      assert.equal(pick(body, 'TRACE'), undefined);
    });

    it('Unknown RuleSet returns 400 with ZASIS_MSGS/007 (same as single POST)', async () => {
      const { status, body } = await request('POST', '/ruleSetExecution/NO_SUCH_RS/bulk', {
        body: { items: [{ id: 'a', string_to_be_interpreted: 'x' }] },
      });
      assert.equal(status, 400);
      assert.equal(getError(body).code, 'ZASIS_MSGS/007');
    });

    it('GET on bulk URL returns 405 method not supported', async () => {
      const { status, body } = await request('GET', `/ruleSetExecution/${ruleSetId}/bulk`);
      assert.equal(status, 405);
      const error = getError(body);
      assert.equal(error.code, 'ZASIS_MSGS/016');
      assert.equal(error.status, '405');
      assert.ok(error.message.includes('GET'), 'Message should include the HTTP method');
    });

    it('Wrong Content-Type returns 400 with ZASIS_MSGS/006 (same as single POST)', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}/bulk`, {
        body: 'not json',
        contentType: 'text/plain',
      });
      assert.equal(status, 400);
      assert.equal(getError(body).code, 'ZASIS_MSGS/006');
    });

    const bulkUrl = `/ruleSetExecution/${ruleSetId}/bulk`;
    const okItem = (id) => ({ id, string_to_be_interpreted: '<Start><A7X>MatA<End>' });
    const assertEnvelopeError = (status, body, code) => {
      assert.equal(status, 400);
      const error = getError(body);
      assert.equal(error.code, code);
      assert.equal(error.status, '400');
      return error;
    };

    it('Missing items returns 400 with ZASIS_MSGS/020', async () => {
      const { status, body } = await request('POST', bulkUrl, { body: {} });
      assertEnvelopeError(status, body, 'ZASIS_MSGS/020');
    });

    it('Empty items returns 400 with ZASIS_MSGS/020', async () => {
      const { status, body } = await request('POST', bulkUrl, { body: { items: [] } });
      assertEnvelopeError(status, body, 'ZASIS_MSGS/020');
    });

    it('Envelope is validated before the RuleSet is loaded', async () => {
      const { status, body } = await request('POST', '/ruleSetExecution/NO_SUCH_RS/bulk', {
        body: { items: [] },
      });
      assertEnvelopeError(status, body, 'ZASIS_MSGS/020');
    });

    it('More than 50 items returns 400 with ZASIS_MSGS/021', async () => {
      const items = Array.from({ length: 51 }, (_, i) => okItem(`id-${i + 1}`));
      const { status, body } = await request('POST', bulkUrl, { body: { items } });
      const error = assertEnvelopeError(status, body, 'ZASIS_MSGS/021');
      assert.ok(error.message.includes('50'), 'Message should name the maximum');
    });

    it('Exactly 50 items is accepted', async () => {
      const items = Array.from({ length: 50 }, (_, i) => okItem(`id-${i + 1}`));
      const { status, body } = await request('POST', bulkUrl, { body: { items } });
      assert.equal(status, 200);
      assert.equal(pick(pick(body, 'SUMMARY'), 'TOTAL'), 50);
    });

    it('Missing id returns 400 with ZASIS_MSGS/022 naming the position', async () => {
      const { status, body } = await request('POST', bulkUrl, {
        body: { items: [okItem('a'), { string_to_be_interpreted: '<Start><A7X>MatB<End>' }] },
      });
      const error = assertEnvelopeError(status, body, 'ZASIS_MSGS/022');
      assert.ok(error.message.includes('2'), 'Message should name the item position');
    });

    it('Empty id returns 400 with ZASIS_MSGS/022', async () => {
      const { status, body } = await request('POST', bulkUrl, {
        body: { items: [okItem('')] },
      });
      assertEnvelopeError(status, body, 'ZASIS_MSGS/022');
    });

    it('Blank (whitespace-only) id returns 400 with ZASIS_MSGS/022', async () => {
      const { status, body } = await request('POST', bulkUrl, {
        body: { items: [okItem('a'), okItem('   ')] },
      });
      assertEnvelopeError(status, body, 'ZASIS_MSGS/022');
    });

    it('Duplicate id returns 400 with ZASIS_MSGS/023 naming the first duplicate', async () => {
      const { status, body } = await request('POST', bulkUrl, {
        body: { items: [okItem('a'), okItem('dup-1'), okItem('dup-1'), okItem('a')] },
      });
      const error = assertEnvelopeError(status, body, 'ZASIS_MSGS/023');
      assert.ok(error.message.includes('dup-1'), 'Message should name the duplicate id');
    });

    const errItem = (id) => ({ id, string_to_be_interpreted: '' });
    const assertSummaryInvariant = (summary) => {
      assert.equal(pick(summary, 'TOTAL'),
        pick(summary, 'OK') + pick(summary, 'FAILED') + pick(summary, 'SKIPPEDONPREVERROR'));
    };
    const assertErrorItem = (item, id) => {
      assert.equal(pick(item, 'ID'), id);
      assert.equal(pick(item, 'STATUS'), 'error');
      assert.equal(pick(item, 'OUTPUT'), undefined, 'Error item must not carry OUTPUT');
      const error = pick(item, 'ERROR');
      assert.equal(pick(error, 'CODE'), 'ZASIS_MSGS/015');
      assert.ok(pick(error, 'MESSAGE'), 'Error item must carry a message');
    };

    it('Mixed ok/error items return 200 with per-item errors', async () => {
      const { status, body } = await request('POST', bulkUrl, {
        body: { items: [okItem('a'), errItem('b'), okItem('c')] },
      });
      assert.equal(status, 200);
      const summary = pick(body, 'SUMMARY');
      assert.equal(pick(summary, 'TOTAL'), 3);
      assert.equal(pick(summary, 'OK'), 2);
      assert.equal(pick(summary, 'FAILED'), 1);
      assert.equal(pick(summary, 'SKIPPEDONPREVERROR'), 0);
      assertSummaryInvariant(summary);
      const items = pick(body, 'ITEMS');
      assert.deepEqual(items.map(i => pick(i, 'ID')), ['a', 'b', 'c']);
      assertErrorItem(items[1], 'b');
      for (const okResult of [items[0], items[2]]) {
        assert.equal(pick(okResult, 'STATUS'), 'ok');
        assert.equal(pick(okResult, 'ERROR'), undefined, 'Ok item must not carry ERROR');
        assert.ok(pick(okResult, 'OUTPUT'));
      }
    });

    it('stopOnFirstError skips items after the first error', async () => {
      const { status, body } = await request('POST', bulkUrl, {
        body: {
          items: [okItem('a'), errItem('b'), okItem('c'), errItem('d')],
          options: { stopOnFirstError: true },
        },
      });
      assert.equal(status, 200);
      const summary = pick(body, 'SUMMARY');
      assert.equal(pick(summary, 'TOTAL'), 4);
      assert.equal(pick(summary, 'OK'), 1);
      assert.equal(pick(summary, 'FAILED'), 1);
      assert.equal(pick(summary, 'SKIPPEDONPREVERROR'), 2);
      assertSummaryInvariant(summary);
      const items = pick(body, 'ITEMS');
      assert.deepEqual(items.map(i => pick(i, 'ID')), ['a', 'b', 'c', 'd']);
      assert.deepEqual(items.map(i => pick(i, 'STATUS')), ['ok', 'error', 'skippedOnPrevError', 'skippedOnPrevError']);
      assertErrorItem(items[1], 'b');
      for (const skipped of items.slice(2)) {
        assert.equal(pick(skipped, 'OUTPUT'), undefined);
        assert.equal(pick(skipped, 'ERROR'), undefined);
      }
    });

    it('stopOnFirstError false processes all items (case-insensitive key)', async () => {
      const { status, body } = await request('POST', bulkUrl, {
        body: { items: [errItem('a'), okItem('b'), errItem('c')], OPTIONS: { STOPONFIRSTERROR: false } },
      });
      assert.equal(status, 200);
      const summary = pick(body, 'SUMMARY');
      assert.equal(pick(summary, 'OK'), 1);
      assert.equal(pick(summary, 'FAILED'), 2);
      assert.equal(pick(summary, 'SKIPPEDONPREVERROR'), 0);
      assertSummaryInvariant(summary);
      assert.deepEqual(pick(body, 'ITEMS').map(i => pick(i, 'STATUS')), ['error', 'ok', 'error']);
    });

    it('stopOnFirstError with all items ok skips nothing', async () => {
      const { status, body } = await request('POST', bulkUrl, {
        body: { items: [okItem('a'), okItem('b')], options: { stopOnFirstError: true } },
      });
      assert.equal(status, 200);
      const summary = pick(body, 'SUMMARY');
      assert.equal(pick(summary, 'OK'), 2);
      assertSummaryInvariant(summary);
    });

  });
}

function getTests(describe, it, assert, request, ruleSetId) {
  describe('GET /ruleSet', () => {

    it(`${ruleSetId} returns 200 with header and items`, async () => {
      const { status, body } = await request('GET', `/ruleSet/${ruleSetId}`);
      assert.equal(status, 200);
      const header = body.HEADER || body.header;
      const items = body.ITEMS || body.items;
      assert.ok(header, 'Expected header in response');
      assert.equal((header.RULESETID || header.rulesetid).trim(), ruleSetId);
      assert.ok(items.length >= 2, 'Expected at least 2 items');
    });

    it('Unknown RuleSet returns 400 with structured error', async () => {
      const { status, body } = await request('GET', '/ruleSet/UNKNOWN_RS');
      assert.equal(status, 400);
      assert.ok(body.ERROR || body.error, 'Expected error envelope');
      const error = body.ERROR || body.error;
      assert.ok((error.CODE || error.code).includes('ZASIS_MSGS'), 'Expected ZASIS_MSGS code');
      assert.equal(error.STATUS || error.status, '400');
    });

  });
}

function methodTests(describe, it, assert, request, ruleSetId) {
  describe('Unsupported methods', () => {

    it('PUT returns 405 with structured error', async () => {
      const { status, body } = await request('PUT', `/ruleSetExecution/${ruleSetId}`, {
        body: { string_to_be_interpreted: 'test' },
      });
      assert.equal(status, 405);
      assert.ok(body.ERROR || body.error, 'Expected error envelope');
      const error = body.ERROR || body.error;
      assert.ok((error.CODE || error.code).includes('ZASIS_MSGS/016'), 'Expected method_not_supported code');
      assert.equal(error.STATUS || error.status, '405');
    });

  });
}

function exportTests(describe, it, assert, request, ruleSetId) {
  describe('GET /ruleSetExport', () => {

    it(`${ruleSetId} returns 200 with export JSON schema`, async () => {
      const { status, body } = await request('GET', `/ruleSetExport/${ruleSetId}`);
      assert.equal(status, 200);
      assert.ok(body.SCHEMA_VERSION || body.schema_version, 'Expected schema_version');
      assert.equal((body.SCHEMA_VERSION || body.schema_version).trim(), '1.0');
      assert.equal((body.RULESETID || body.rulesetid).trim(), ruleSetId);
      const items = body.ITEMS || body.items;
      assert.ok(items, 'Expected items array');
      assert.ok(items.length >= 2, 'Expected at least 2 items');
    });

    it('Export items use human-readable type MATCH', async () => {
      const { body } = await request('GET', `/ruleSetExport/${ruleSetId}`);
      const items = body.ITEMS || body.items;
      const matchItem = items.find(i =>
        (i.INTERPRETATION_TYPE || i.interpretation_type).trim() === 'MATCH');
      assert.ok(matchItem, 'Expected at least one MATCH item');
    });

    it('Export has Content-Disposition attachment header', async () => {
      const { headers } = await request('GET', `/ruleSetExport/${ruleSetId}`);
      const disposition = headers?.['content-disposition'] || '';
      assert.ok(disposition.includes('attachment'), 'Expected Content-Disposition: attachment');
      assert.ok(disposition.includes('.json'), 'Expected .json in filename');
    });

    it('Export does not contain UUID fields', async () => {
      const { body } = await request('GET', `/ruleSetExport/${ruleSetId}`);
      assert.equal(body.RULESETUUID, undefined);
      assert.equal(body.rulesetuuid, undefined);
      const header = body.HEADER || body.header;
      assert.equal(header, undefined, 'Export should not have a header sub-object');
      const items = body.ITEMS || body.items;
      assert.ok(items.length > 0, 'Expected at least one item');
      for (const item of items) {
        assert.equal(item.INTERPRETATIONITM, undefined, 'Item UUID should be excluded');
        assert.equal(item.interpretationitm, undefined, 'Item UUID should be excluded (lowercase)');
      }
    });

    it('Unknown RuleSet returns 400 with structured error', async () => {
      const { status, body } = await request('GET', '/ruleSetExport/UNKNOWN_RS');
      assert.equal(status, 400);
      assert.ok(body.ERROR || body.error, 'Expected error envelope');
      const error = body.ERROR || body.error;
      assert.ok((error.CODE || error.code).includes('ZASIS_MSGS'), 'Expected ZASIS_MSGS code');
      assert.equal(error.STATUS || error.status, '400');
    });

  });
}

/**
 * Helper: extract the error object from a response body, handling both
 * uppercase (transpiled /ui2/cl_json) and lowercase (real SAP) key casing.
 */
function getError(body) {
  const envelope = body.ERROR || body.error;
  if (!envelope) return null;
  return {
    code: envelope.CODE || envelope.code,
    message: envelope.MESSAGE || envelope.message,
    status: envelope.STATUS || envelope.status,
  };
}

function errorFormatTests(describe, it, assert, request, ruleSetId) {
  describe('Error response format', () => {

    it('Empty string error has code ZASIS_MSGS/015 and descriptive message', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: { string_to_be_interpreted: '' },
      });
      assert.equal(status, 400);
      const error = getError(body);
      assert.ok(error, 'Expected error envelope');
      assert.equal(error.code, 'ZASIS_MSGS/015');
      assert.equal(error.status, '400');
      assert.ok(error.message.length > 0, 'Message must not be empty');
      assert.match(error.message, /empty/i);
    });

    it('Unknown RuleSet error has code ZASIS_MSGS/007 and includes RuleSet name', async () => {
      const { status, body } = await request('POST', '/ruleSetExecution/NO_SUCH_RS', {
        body: { string_to_be_interpreted: 'test' },
      });
      assert.equal(status, 400);
      const error = getError(body);
      assert.ok(error, 'Expected error envelope');
      assert.equal(error.code, 'ZASIS_MSGS/007');
      assert.equal(error.status, '400');
      assert.ok(error.message.includes('NO_SUCH_RS'), 'Message should include the RuleSet name');
    });

    it('Invalid route error has code ZASIS_MSGS/005', async () => {
      const { status, body } = await request('GET', '/invalidRoute');
      assert.equal(status, 400);
      const error = getError(body);
      assert.ok(error, 'Expected error envelope');
      assert.equal(error.code, 'ZASIS_MSGS/005');
      assert.equal(error.status, '400');
    });

    it('Wrong Content-Type error has code ZASIS_MSGS/006', async () => {
      const { status, body } = await request('POST', `/ruleSetExecution/${ruleSetId}`, {
        body: 'not json',
        contentType: 'text/plain',
      });
      assert.equal(status, 400);
      const error = getError(body);
      assert.ok(error, 'Expected error envelope');
      assert.equal(error.code, 'ZASIS_MSGS/006');
      assert.equal(error.status, '400');
    });

    it('Method not supported error has code ZASIS_MSGS/016 and includes method name', async () => {
      const { status, body } = await request('DELETE', `/ruleSetExecution/${ruleSetId}`);
      assert.equal(status, 405);
      const error = getError(body);
      assert.ok(error, 'Expected error envelope');
      assert.equal(error.code, 'ZASIS_MSGS/016');
      assert.equal(error.status, '405');
      assert.ok(error.message.includes('DELETE'), 'Message should include the HTTP method');
    });

    it('GET unknown RuleSet error has code ZASIS_MSGS/007', async () => {
      const { status, body } = await request('GET', '/ruleSet/NO_SUCH_RS');
      assert.equal(status, 400);
      const error = getError(body);
      assert.ok(error, 'Expected error envelope');
      assert.equal(error.code, 'ZASIS_MSGS/007');
      assert.ok(error.message.includes('NO_SUCH_RS'), 'Message should include the RuleSet name');
    });

    it('Error response body is valid JSON (Content-Type allows parsing)', async () => {
      const { status, body } = await request('POST', '/ruleSetExecution/UNKNOWN_RS', {
        body: { string_to_be_interpreted: 'x' },
      });
      assert.equal(status, 400);
      // If body is an object (not a string), the response had application/json Content-Type
      assert.equal(typeof body, 'object', 'Error response must be parseable JSON (Content-Type: application/json)');
      const error = getError(body);
      assert.ok(error, 'Expected error envelope in parsed JSON');
    });

  });
}

// Expects the default limits, i.e. no rows for BODY_MAX, INPUT_MAX and CTX_MAX in zasis_config
function inputLimitTests(describe, it, assert, request, ruleSetId) {
  describe('Input limits', () => {
    const url = `/ruleSetExecution/${ruleSetId}`;
    const contextOf = (n) => Array.from({ length: n }, (_, i) => ({ ctx_key: `key-${i + 1}`, value: 'x' }));
    // Pads an unknown (ignored) field, so that only the body size changes
    const bodyOfLength = (length, content) => {
      const empty = JSON.stringify({ ...content, padding: '' });
      return JSON.stringify({ ...content, padding: 'x'.repeat(length - empty.length) });
    };
    const assertLimitError = ({ status, body }, code, limit) => {
      assert.equal(status, 400);
      const error = getError(body);
      assert.ok(error, 'Expected error envelope');
      assert.equal(error.code, code);
      assert.equal(error.status, '400');
      assert.ok(error.message.replace(/[.,]/g, '').includes(limit), `Message should name the maximum ${limit}`);
    };

    const tooLongId = ruleSetId.padEnd(13, 'X');

    it('Too long RuleSet ID returns 400 with ZASIS_MSGS/026 on all routes', async () => {
      const body = { string_to_be_interpreted: 'x' };
      assertLimitError(await request('GET', `/ruleSet/${tooLongId}`), 'ZASIS_MSGS/026', '12');
      assertLimitError(await request('GET', `/ruleSetExport/${tooLongId}`), 'ZASIS_MSGS/026', '12');
      assertLimitError(await request('POST', `/ruleSetExecution/${tooLongId}`, { body }), 'ZASIS_MSGS/026', '12');
      assertLimitError(await request('POST', `/ruleSetExecution/${tooLongId}/bulk`, { body: { items: [{ id: 'a', ...body }] } }), 'ZASIS_MSGS/026', '12');
    });

    it('RuleSet ID with 12 characters is looked up', async () => {
      const { status, body } = await request('GET', '/ruleSet/NO_SUCH_RS_1');
      assert.equal(status, 400);
      assert.equal(getError(body).code, 'ZASIS_MSGS/007');
    });

    it('Body above 1,000,000 characters returns 400 with ZASIS_MSGS/027', async () => {
      const content = { string_to_be_interpreted: 'x' };
      assertLimitError(await request('POST', url, { body: bodyOfLength(1000001, content) }), 'ZASIS_MSGS/027', '1000000');
    });

    it('Bulk body above 1,000,000 characters returns 400 with ZASIS_MSGS/027', async () => {
      const content = { items: [{ id: 'a', string_to_be_interpreted: 'x' }] };
      assertLimitError(await request('POST', `${url}/bulk`, { body: bodyOfLength(1000001, content) }), 'ZASIS_MSGS/027', '1000000');
    });

    it('Body with exactly 1,000,000 characters is accepted', async () => {
      const content = { string_to_be_interpreted: 'x' };
      const { status } = await request('POST', url, { body: bodyOfLength(1000000, content) });
      assert.equal(status, 200);
    });

    it('String above 10,000 characters returns 400 with ZASIS_MSGS/028', async () => {
      const body = { string_to_be_interpreted: 'x'.repeat(10001) };
      assertLimitError(await request('POST', url, { body }), 'ZASIS_MSGS/028', '10000');
    });

    it('More than 100 context entries returns 400 with ZASIS_MSGS/029', async () => {
      const body = { string_to_be_interpreted: 'x', context: contextOf(101) };
      assertLimitError(await request('POST', url, { body }), 'ZASIS_MSGS/029', '100');
    });

    it('Input exactly at the string and context limits is accepted', async () => {
      const { status } = await request('POST', url, {
        body: { string_to_be_interpreted: 'x'.repeat(10000), context: contextOf(100) },
      });
      assert.equal(status, 200);
    });

    it('Bulk reports string and context limits on the item', async () => {
      const { status, body } = await request('POST', `${url}/bulk`, {
        body: {
          items: [
            { id: 'long', string_to_be_interpreted: 'x'.repeat(10001) },
            { id: 'ctx', string_to_be_interpreted: 'x', context: contextOf(101) },
            { id: 'ok', string_to_be_interpreted: 'x'.repeat(10000), context: contextOf(100) },
          ],
        },
      });
      assert.equal(status, 200);
      const items = body.ITEMS || body.items;
      assert.deepEqual(items.map(i => i.STATUS || i.status), ['error', 'error', 'ok']);
      const codes = items.slice(0, 2).map(i => (i.ERROR || i.error)).map(e => e.CODE || e.code);
      assert.deepEqual(codes, ['ZASIS_MSGS/028', 'ZASIS_MSGS/029']);
    });

  });
}
