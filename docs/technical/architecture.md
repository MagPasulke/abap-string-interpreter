# Architecture

## Package Structure

ZASIS follows a layered package structure that separates concerns across seven sub-packages under the root `ZASIS` package:

```
src/
├── app/          Fiori / UI placeholders (reserved for future UI components)
├── auth/         Authorization — auth checker class, auth objects, DCL access control for CDS views
├── bo/           Business objects — interpreter engine, RuleSet container + factory, RAP managed BO, OData V4 service
├── catalogs/     Catalog package group — custom logic catalog, event producer catalog, and shared catalog objects
├── config/       Technical configuration — key-value table, typed reader, RAP BO for maintenance
├── dm/           Data model — DB tables, CDS interface views, domains, data elements, table types
├── srv/          HTTP service — REST handler routing GET/POST for RuleSet retrieval and interpretation
└── utils/        Shared utilities — constants, custom exception, domain value query provider, class validator
```

Within `src/catalogs/`, responsibilities are split into:
- `enhcatalog/` — RAP BO for registering custom logic implementations (`ZASIS_UI_CUSTLOGCATALOG`)
- `evtcatalog/` — RAP BO for registering event producer implementations (`ZASIS_UI_EVTPRODCATALOG`)
- `sharedobjects/` — shared status/description domain objects and status text virtual element provider

The package layout still enforces layering by separating interpreter/runtime code (`bo`, `srv`, `utils`) from catalog registry objects (`catalogs/*`) and authorization artifacts (`auth`).

---

## Core Components

| Class / Object | Responsibility |
|---|---|
| `ZASIS_CL_INTERPRETER` | Execution engine — iterates RuleSet items, applies Match, Replace, or Custom Logic per rule |
| `ZASIS_CL_RULESET_FACTORY` | Loads RuleSets from the database, manages an in-memory cache per session |
| `ZASIS_CL_RULESET` | Immutable RuleSet container holding header and items after load |
| `ZASIS_CL_HTTP_HANDLER_CORE` | Framework-agnostic HTTP handler — routing, dispatch, error handling, JSON serialization |
| `ZASIS_CL_HTTP_HANDLER` | Classic SICF entry point — adapts `IF_HTTP_EXTENSION` and delegates to core |
| `ZASIS_CL_HTTP_HANDLER_CLD` | Cloud HTTP Service entry point — adapts `IF_HTTP_SERVICE_EXTENSION` and delegates to core |
| `ZBP_ASIS_I_RULESET` | RAP behavior — validations, authorization checks, `testRuleSet` action, draft handling |
| `ZBP_ASIS_I_CUSTLOGCAT` | RAP behavior for custom logic catalog maintenance and class/interface validation |
| `ZBP_ASIS_I_EVTPRODCAT` | RAP behavior for event producer catalog maintenance and class/interface validation |
| `ZBP_ASIS_I_CONFIG` | RAP behavior for configuration maintenance (`ZASIS_UI_CONFIG`); validates the key against the fixed values of domain `ZASIS_CONFIG_KEY` |
| `ZASIS_IF_CUSTOMLOGIC` | Interface for pluggable custom extraction logic per rule item |
| `ZASIS_CL_AUTH_CHECKER` | Wraps `AUTHORITY-CHECK` for the interpreter and HTTP handler, and for global RAP authorization of RuleSets and both catalogs (`ZASIS_GRL`) and configuration (`ZASIS_CFG`) |

### HTTP Handler Architecture

The HTTP layer uses a three-class design to keep business logic independent of the SAP HTTP framework:

```
ZASIS_CL_HTTP_HANDLER        (implements IF_HTTP_EXTENSION — classic SICF)
ZASIS_CL_HTTP_HANDLER_CLD    (implements IF_HTTP_SERVICE_EXTENSION — cloud HTTP service)
         |                              |
         +----------+  +---------------+
                    |  |
          ZASIS_CL_HTTP_HANDLER_CORE
          (no SAP framework dependency — uses custom IF abstractions)
```

The two entry-point handlers each adapt their respective SAP HTTP object model to the custom interfaces `ZASIS_IF_HTTP_REQUEST` and `ZASIS_IF_HTTP_RESPONSE`, then call the shared core. This makes the core independently testable — it can be exercised in Node.js via the ICF shim without any SAP runtime present.

#### Routing

`ZASIS_CL_HTTP_REQU_VALIDATOR` extracts the RuleSet ID from the path; the core dispatches on HTTP method and resource:

| Method | Path | Core method |
|---|---|---|
| `GET` | `/ruleSet/{id}` | `handle_get` |
| `GET` | `/ruleSetExport/{id}` | `handle_export` |
| `POST` | `/ruleSetExecution/{id}` | `handle_post` |
| `POST` | `/ruleSetExecution/{id}/bulk` | `handle_bulk` |

A trailing `bulk` element (constant `ZASIS_CONSTANTS=>BULK-RESOURCE_PATH`) sets the validator's `IS_BULK` flag and is stripped before the RuleSet ID is read; it is only recognised directly after `ruleSetExecution/{id}`, and `GET` on it returns `405` (`ZASIS_MSGS/016`). `handle_bulk` loads the RuleSet once via `ZASIS_CL_RULESET_FACTORY` and calls `ZASIS_CL_INTERPRETER` once per item in input order; authorization is enforced by the interpreter's per-call execute check, not by the handler.

The validator also enforces the [input limits](../user/manual.md#input-limits): the RuleSet ID length before it is assigned to the 12-character type, the body size before deserialization, and the string length and context entries before interpretation. Except for the fixed RuleSet ID length, limits come from `ZASIS_IF_CONFIG` with `ZASIS_CONSTANTS=>INPUT_LIMIT` as fallback. The size check runs after ICF has received the body; the transport size is limited by the ICM (`icm/HTTP/max_request_size_KB`).

---

## Data Model

### Database Tables

| Table | Purpose |
|---|---|
| `ZASIS_RULESETHD` | RuleSet header — UUID, RuleSetId, name, attachment flag |
| `ZASIS_RULESETITM` | RuleSet items — regex rule, type, offsets, replacement string, custom logic class name |
| `ZASIS_CUSTLOGCAT` | Active records for custom logic class registrations |
| `ZASIS_EVTPRODCAT` | Active records for event producer class registrations |
| `ZASISDR_CLCAT` | Draft table for custom logic catalog RAP BO |
| `ZASISDR_EPCAT` | Draft table for event producer catalog RAP BO |
| `ZASIS_CONFIG` | Key-value configuration (`BULK_MAX`, `BODY_MAX`, `INPUT_MAX`, `CTX_MAX`); allowed keys are the fixed values of domain `ZASIS_CONFIG_KEY` (max. 10 characters – DDIC limit for fixed values) |
| `ZASISDR_CONFIG` | Draft table for configuration RAP BO |

### Rule Types

Rule types are stored as a domain value in `ZASIS_RULEITEM_TYPE`:

| Value | Meaning |
|---|---|
| `1` | Match — extract a substring using regex, then trim by offsets |
| `2` | Replace — apply regex find-and-replace with a fixed replacement string |

### Key Field Constraints

| Field | Type | Notes |
|---|---|---|
| `InterpretationRule` | CHAR 1000 | The regex pattern |
| `OFFSET_PRE` | INT1 (0–255) | Trims from the left of the match result; Match mode only |
| `OFFSET_POST` | INT1 (0–255) | Trims from the right of the match result; Match mode only |
| `ReplacementString` | CHAR 15 | Used in Replace mode only |
| `CustomLogic` | CHAR 30 | ABAP class name; when filled, bypasses Match/Replace processing |

---

## Execution Logic

When `ZASIS_CL_INTERPRETER` processes a string, it iterates over all items of the loaded RuleSet in sequence. For each item:

**Match** — Calls the built-in `match( val = input pcre = rule )` function. If a match is found, `OFFSET_PRE` characters are removed from the left and `OFFSET_POST` characters from the right of the result using string offset/length syntax. If the result is empty or no match was found, the item yields no output.

**Replace** — Calls the built-in `replace( val = input pcre = rule with = replacement_string )` function. Because `replace()` returns the original string unchanged when no match is found, the interpreter compares the result to the original input: if they differ, the result is returned; if they are equal, the item yields no output. Known limitation: if the replacement produces the same string as the input (e.g. regex `A` with replacement `A` on `ABC`), it is falsely treated as no-match.

**Custom Logic** — If the `CustomLogic` field is filled, the interpreter resolves the named class dynamically and calls its `EXECUTE` method. The class must implement `ZASIS_IF_CUSTOMLOGIC`. Regular Match/Replace processing is skipped for that item.

After each item where a result is produced, the interpreter optionally calls the configured event producer (if any) with the rule item, the result, and the caller-supplied context.

**Context** is a key-value collection (`ZASIS_TT_INTERPRET_CONTEXT`) passed in by the caller. The interpreter forwards it unchanged to the event producer and custom logic implementations, and echoes it back in the output. It is never modified by the interpreter itself.
