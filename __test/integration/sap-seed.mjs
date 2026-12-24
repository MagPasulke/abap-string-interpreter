/**
 * Creates the RuleSet used by sap.test.mjs on a real SAP system, if it is missing.
 * Goes through the RuleSet OData V4 service, so validations and authorization checks apply.
 * Requires credentials in __test/http/http-client.env.json.
 *
 * Run: npm run sap-seed -- <env>   (e.g. "sap", a key in http-client.env.json)
 */
import { getAllSapEnvs } from './helpers/sap-client.mjs';

const SERVICE = '/sap/opu/odata4/sap/zasis_ui_ruleset_o4/srvd/sap/zasis_ui_ruleset_o4/0001';
const NAMESPACE = 'com.sap.gateway.srvd.zasis_ui_ruleset.v0001';
const MATCH = '1';

// Expected by scenarios.mjs; the ICF shim seeds the same rules in helpers/icf-server.mjs
const ITEMS = [
  { IntpretationTarget: 'MaterialNo', InterpretationRule: '<A7X>([^<]*)', InterpretationType: MATCH, OffsetPre: 5, OffsetPost: 0 },
  { IntpretationTarget: 'DeliveryNo', InterpretationRule: '<B52H>([^<]*)', InterpretationType: MATCH, OffsetPre: 6, OffsetPost: 0 },
];

async function connect(env) {
  const root = new URL(env.baseUrl).origin + SERVICE;
  const clientParams = new URLSearchParams(env.queryParams || (env.client ? { 'sap-client': env.client } : {}));
  const session = { Authorization: `Basic ${env.auth_b64}`, Accept: 'application/json' };

  async function send(method, path, { query = {}, headers = {}, body } = {}) {
    // OData expects %20 for blanks, URLSearchParams writes +
    const params = String(new URLSearchParams([...clientParams, ...Object.entries(query)])).replaceAll('+', '%20');
    const res = await fetch(`${root}${path}?${params}`, {
      method,
      headers: { ...session, ...headers, ...(body && { 'Content-Type': 'application/json' }) },
      body: body && JSON.stringify(body),
    });
    const text = await res.text();
    if (!res.ok) {
      throw new Error(`${method} ${path} failed with HTTP ${res.status}: ${errorText(text)}`);
    }
    return { headers: res.headers, data: text ? JSON.parse(text) : undefined };
  }

  // Modifying requests need the CSRF token together with the cookies of the same session
  const { headers } = await send('GET', '/', { headers: { 'X-CSRF-Token': 'Fetch' } });
  session['X-CSRF-Token'] = headers.get('x-csrf-token') ?? '';
  session.Cookie = headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');
  return send;
}

function errorText(text) {
  try {
    const { error } = JSON.parse(text);
    return [error, ...(error.details ?? [])].map(({ message }) => message).join(' | ');
  } catch {
    return text.slice(0, 300);
  }
}

/** Returns true if the RuleSet was created, false if it already existed. */
async function seedRuleSet(env, ruleSetId) {
  const send = await connect(env);

  const existing = await send('GET', '/RuleSet', {
    query: { $filter: `RuleSetId eq '${ruleSetId.replaceAll("'", "''")}' and IsActiveEntity eq true` },
  });
  if (existing.data.value.length > 0) {
    return false;
  }

  const { data: { RuleSetUUID } } = await send('POST', '/RuleSet', { body: { RuleSetId: ruleSetId } });
  const draft = `/RuleSet(RuleSetUUID=${RuleSetUUID},IsActiveEntity=false)`;
  const runAction = (name) => send('POST', `${draft}/${NAMESPACE}.${name}`, { headers: { 'If-Match': '*' }, body: {} });

  try {
    for (const item of ITEMS) {
      await send('POST', `${draft}/_Items`, { body: item });
    }
    await runAction('Activate');
  } catch (error) {
    await runAction('Discard').catch((discardError) => {
      console.error(`Draft ${RuleSetUUID} could not be discarded: ${discardError.message}`);
    });
    throw error;
  }
  return true;
}

const envs = getAllSapEnvs();
const envName = process.argv[2];

if (!Object.hasOwn(envs, envName ?? '')) {
  console.error('Usage: npm run sap-seed -- <env>');
  console.error(`Configured in __test/http/http-client.env.json: ${Object.keys(envs).join(', ') || 'none'}`);
  process.exit(1);
}

const env = envs[envName];
const ruleSetId = env.ruleSetId || 'MySample';

try {
  const created = await seedRuleSet(env, ruleSetId);
  console.log(`[${envName}] RuleSet ${ruleSetId} ${created ? 'created' : 'already exists, left unchanged'}`);
} catch (error) {
  console.error(`[${envName}] ${error.message}${error.cause ? ` (${error.cause.message})` : ''}`);
  process.exit(1);
}
