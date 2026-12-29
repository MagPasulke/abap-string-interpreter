# ZASIS — User Manual

> **ZASIS** (ABAP String Interpreter) is an ABAP component that extracts structured field values from unstructured strings — such as barcodes, data matrix codes, or scanner output — using configurable, regex-based RuleSets.

---

## Table of Contents

1. [Overview](#overview)
2. [Core Concepts](#core-concepts)
   - [RuleSet](#ruleset)
   - [Rule Items](#rule-items)
   - [Rule Types](#rule-types)
   - [Offsets](#offsets)
   - [Context](#context)
3. [Configuring RuleSets](#configuring-rulesets)
   - [Creating a RuleSet](#creating-a-ruleset)
   - [Adding Rule Items](#adding-rule-items)
   - [Testing a RuleSet from the UI](#testing-a-ruleset-from-the-ui)
   - [Copying a RuleSet](#copying-a-ruleset)
   - [Adding a RuleSet to a transport request](#adding-a-ruleset-to-a-transport-request)
4. [ABAP API](#abap-api)
5. [HTTP API Reference](#http-api-reference)
   - [Execute RuleSet — POST /ruleSetExecution/{ruleSetId}](#execute-ruleset)
   - [Bulk interpretation — POST /ruleSetExecution/{ruleSetId}/bulk](#bulk-interpretation)
   - [Retrieve RuleSet — GET /ruleSet/{ruleSetId}](#retrieve-ruleset)
   - [Export RuleSet — GET /ruleSetExport/{ruleSetId}](#export-ruleset)
   - [Error Responses](#error-responses)
5. [Custom Logic](#custom-logic)
   - [Catalog registration and status](#catalog-registration-and-status)
6. [Event Producers](#event-producers)
7. [Authorization](#authorization)
8. [Troubleshooting](#troubleshooting)

---

## Overview

ZASIS allows you to define **RuleSets** — named collections of ordered regex rules — and then execute them against an input string via an HTTP API or directly in ABAP. Each rule maps to a **target field** (e.g. `MaterialNo`, `DeliveryNote`) and produces an extraction result.

**Typical flow:**

```
Scanner / barcode reader
        │
        │  raw string  (e.g. "<Start><A7X>MyMaterialNumber<B52H>MyDeliveryNote<End>")
        ▼
  POST /ruleSetExecution/{ruleSetId}
        │
        ▼
  ZASIS applies each rule in order
        │
        ▼
  Structured JSON result
  { "MaterialNo": "MyMaterialNumber", "DeliveryNote": "MyDeliveryNote" }
```

---

## Core Concepts

### RuleSet

A **RuleSet** is the top-level configuration unit. It has:

| Attribute    | Description                                                   |
|-------------|---------------------------------------------------------------|
| `RuleSetId` | Unique identifier used in API calls (alphanumeric, max 10 chars) |
| Name / description | Human-readable label shown in the Fiori UI             |

A RuleSet is immutable at runtime; all rule items are loaded once and cached in memory.

### Rule Items

Each RuleSet contains an ordered list of **Rule Items**. Every item defines:

| Attribute             | Description                                                                  |
|-----------------------|------------------------------------------------------------------------------|
| `TargetField`         | The name of the output field this rule populates (e.g. `MaterialNo`)         |
| `InterpretationRule`  | A PCRE-compatible regular expression                                          |
| `InterpretationType`  | `1` = MATCH, `2` = REPLACE (see [Rule Types](#rule-types))                  |
| `OffsetPre`           | Characters to skip from the **start** of the regex match (MATCH only)       |
| `RightTrim`           | Characters to trim from the **end** of the regex match (MATCH only)         |
| `ReplacementString`   | The replacement value used with REPLACE rules                                 |
| `CustomLogic`         | Optional: registered custom logic implementation (overrides regex) |
| `EventProducer`       | Optional: registered event producer implementation (see [Event Producers](#event-producers)) |

Rules are executed **in the order they are defined**. The result of one rule does not feed into the next; every rule operates on the original input string.

### Rule Types

#### MATCH (type `1`)

Extracts a substring from the input using a regex. The regex must match a portion of the input string; if it does not match, the result for that item is `no match`.

After a successful match, **offsets** are applied to trim characters from the start and end of the matched region (see [Offsets](#offsets)).

**Example:**

Input: `<A7X>MyMaterialNumber<B52H>`

Regex: `(?<=<A7X>).*?(?=<B52H>)`

Result: `MyMaterialNumber`

#### REPLACE (type `2`)

Performs a full regex-based substitution on the input string and returns the transformed result. If the regex does not match, the result for that item is `no match`.

**Offsets are not applied to REPLACE results.**

**Known limitation:** If the replacement produces the exact same string as the input (e.g. replacing `A` with `A`), ZASIS treats this as a non-match and returns `no match` instead of the (identical) result.

**Example:**

Input: `PREFIX_MyValue_SUFFIX`

Regex: `PREFIX_(.*)_SUFFIX`

Replacement: `$1`

Result: `MyValue`

### Offsets

Offsets apply **only to MATCH results** and allow you to trim characters without adjusting the regex:

- **`OffsetPre`**: number of characters to remove from the **beginning** of the matched string.
- **`RightTrim`**: number of characters to remove from the **end** of the matched string.

**Example:**

Match result: `[MyValue]`  
`OffsetPre = 1`, `RightTrim = 1`  
Final result: `MyValue`

If the sum of offsets equals or exceeds the match length, the result will be empty or invalid — validate your regex and offsets together.

### Context

Callers can pass arbitrary key-value pairs as **context** alongside the input string. Context is:

- **Passed through** to custom logic classes and event producers.
- **Returned as-is** in the API response so the caller can correlate it.
- **Not evaluated** by the MATCH/REPLACE rule engine itself.

Context is optional. If omitted, the `context` field in the response will be an empty array.

---

## Configuring RuleSets

### Creating a RuleSet

RuleSets are managed via the **ZASIS Fiori application** (OData V4, exposed via SAP Launchpad or direct URL). Use the app to:

1. Navigate to **RuleSet** → **New**.
2. Enter a unique `RuleSetId` and a descriptive name.
3. Save the header record.

### Adding Rule Items

Within a saved RuleSet:

1. Open the RuleSet and navigate to the **Rule Items** section.
2. Click **Add**.
3. Fill in the fields (see [Rule Items](#rule-items) table above).
   - If you use **Custom Logic**, select an entry from the value help. Only catalog entries with status **Active** are offered.
4. Order items using the sequence controls — the execution order matches the display order.
5. Save. Changes take effect immediately on the next API call (the cache is invalidated on save).

### Testing a RuleSet from the UI

The Fiori maintenance screen provides a **Test RuleSet** action that lets you run the interpreter against a sample input string without making an HTTP call:

1. Open a saved RuleSet.
2. Click **Test RuleSet**.
3. Enter a sample input string in the prompt.
4. Confirm. The UI displays one result message per rule item, showing the extracted value or `no match`.

This is useful for verifying regex patterns and offset values during configuration.

### Copying a RuleSet

The Fiori maintenance screen provides a **Copy RuleSet** action that creates a new RuleSet by duplicating an existing one. The action is available both in the RuleSet list view (toolbar) and in the RuleSet detail view.

**When to use:** Copy is the fastest way to create a new RuleSet that shares most of its rules with an existing one — for example, to create a variant for a different plant or scanner type.

**Steps:**

1. Select a RuleSet in the list, or open it in the detail view.
2. Click **Copy RuleSet**.
3. Fill in the dialog:

   | Field | Description |
   |---|---|
   | **New RuleSet ID** | Unique identifier for the new RuleSet (max 10 characters). Must not already exist. |
   | **Copy Event Producer** | If checked, the Event Producer class assignment is copied to each rule item. If unchecked, Event Producer is cleared on all items in the copy. |
   | **Copy Custom Logic** | If checked, the Custom Logic class assignment is copied to each rule item. If unchecked, Custom Logic is cleared on all items in the copy. |

4. Confirm. The new RuleSet is created as a draft and opened for editing.

**What is copied:**

- All rule items (target field, interpretation rule, type, offsets, replacement string)
- Event Producer assignments — only if **Copy Event Producer** is checked
- Custom Logic assignments — only if **Copy Custom Logic** is checked

**What is not copied:**

- The source RuleSet ID (you must provide a new one)
- File attachments

The copy is created as an active draft. Review and adjust the rule items if needed, then save to activate the new RuleSet.

### Adding a RuleSet to a transport request

The **Add to Transport** action records a RuleSet in an existing transport request, so that it can be moved to the next system. It is available in on-premise systems only.

**Steps:**

1. Open a saved RuleSet. The action rejects drafts, because a transport always contains the saved version.
2. Click **Add to Transport**.
3. Enter the number of a modifiable customizing or workbench request, or of one of your own tasks in it. The request must already exist; the action does not create or release requests. If you have no task in the request, one is created for you, provided you are authorized.
4. Confirm. The messages name the request and the number of recorded entries per table. If the transport system refuses the request (for example because it is released, belongs to another client, or is protected by its owner), its message is shown and nothing is recorded.

**What is recorded:** the header (`ZASIS_RULESETHD`) and all rule items (`ZASIS_RULESETITM`) that exist at this moment.

**Keep in mind:**

- The request contains the table keys, not the values. The values are read when the request is **released**, so later changes to already recorded entries are included.
- Items added after recording are not included. Add the RuleSet to the request again; entries it already contains are not recorded twice.
- An item that was deleted before the RuleSet was recorded is not deleted in the target system.
- Catalog entries are not recorded. If items use **Custom Logic** or an **Event Producer**, the classes and their catalog entries must exist in the target system.
- The RuleSet keeps its internal UUID. If the target system already has another RuleSet with the same ID but a different UUID (for example created there by hand), the import fails or conflicts. Delete that RuleSet in the target system first.
- Change recording must be active for the client (transaction `SCC4`). Otherwise the action reports that nothing was recorded.

---

## ABAP API

ZASIS can be called directly from ABAP without going through HTTP. This is the preferred integration path for ABAP-to-ABAP calls within the same system.

### Basic usage

```abap
" 1. Load the RuleSet by its ID (cached in memory after first load)
DATA(ruleset) = zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid( |MySample| ).

" 2. Execute the interpreter
DATA(result) = NEW zasis_cl_interpreter( )->execute(
  ruleset                  = ruleset
  string_to_be_interpreted = |<Start><A7X>MyMaterialNumber<B52H>MyDeliveryNote<End>| ).
```

The `result` is of type `zasis_interpret_output` and contains:

- `result-results` — an internal table with one row per rule item; each row has `targetfield` and `interpretationresult`.
- `result-context` — the context table passed in (echoed back unchanged).

### With context

Pass optional key-value context that is forwarded to custom logic classes and event producers:

```abap
DATA(context) = VALUE zasis_tt_interpret_context(
  ( ctx_key = 'plant'  value = '1000'      )
  ( ctx_key = 'source' value = 'scanner_01' ) ).

DATA(ruleset) = zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid( |MySample| ).

DATA(result) = NEW zasis_cl_interpreter( )->execute(
  ruleset                  = ruleset
  string_to_be_interpreted = |<Start><A7X>MyMaterialNumber<B52H>MyDeliveryNote<End>|
  context                  = context ).
```

### Error handling

Both `zasis_cx_exc` (application errors) and `zasis_cx_no_auth` (authorization) must be handled:

```abap
TRY.
    DATA(ruleset) = zasis_cl_ruleset_factory=>get_ruleset_by_rulesetid( |MySample| ).

    DATA(result) = NEW zasis_cl_interpreter( )->execute(
      ruleset                  = ruleset
      string_to_be_interpreted = lv_input ).

    " Process result-results ...

  CATCH zasis_cx_no_auth INTO DATA(auth_exc).
    " User lacks execute authorization for this RuleSet
    MESSAGE auth_exc TYPE 'E'.

  CATCH zasis_cx_exc INTO DATA(app_exc).
    " Application error (e.g. empty input string, unknown rule type)
    MESSAGE app_exc TYPE 'E'.
ENDTRY.
```

### Reading results

```abap
LOOP AT result-results INTO DATA(item).
  WRITE: / item-targetfield, item-interpretationresult.
ENDLOOP.
```

Items with no regex match contain `no match` in `interpretationresult`.

---

## HTTP API Reference

ZASIS exposes the same HTTP API through two service variants:

- classic SAP ICF service (traditional ABAP HTTP exposure)
- ABAP Cloud HTTP service binding (ABAP Cloud environments)

All routes documented below are **relative to service root**. Exact URL prefix depends on deployed service variant and system configuration — contact your system administrator for concrete host, port, and service root. Example: with the recommended classic SICF node `/zasis/api` (see [Installation](../technical/installation.md)), route `/ruleSetExecution/BARCODE_01` is exposed as `https://host.example/zasis/api/ruleSetExecution/BARCODE_01`.

`POST` callers must send `Content-Type: application/json`. All responses are returned as JSON.

---

### Execute RuleSet

**`POST /ruleSetExecution/{ruleSetId}`**

Interprets the input string against all rules of the specified RuleSet and returns one result per rule item.

#### Path Parameters

| Parameter   | Description                                 |
|------------|---------------------------------------------|
| `ruleSetId` | The ID of the RuleSet to execute             |

#### Request Body

```json
{
  "string_to_be_interpreted": "<Start><A7X>MyMaterialNumber<B52H>MyDeliveryNote<End>",
  "context": [
    { "ctx_key": "plant", "value": "1000" },
    { "ctx_key": "source", "value": "scanner_01" }
  ]
}
```

#### Required Header

| Header         | Value                |
|----------------|----------------------|
| `Content-Type` | `application/json`   |

| Field                      | Type            | Required | Description                                      |
|---------------------------|-----------------|----------|--------------------------------------------------|
| `string_to_be_interpreted` | `string`        | Yes      | The raw input string to interpret                |
| `context`                  | `array<object>` | No       | Key-value pairs forwarded to custom logic/events |

#### Response — 200 OK

```json
{
  "RESULTS": [
    {
      "TARGETFIELD": "MaterialNo",
      "INTERPRETATIONRESULT": "MyMaterialNumber"
    },
    {
      "TARGETFIELD": "DeliveryNote",
      "INTERPRETATIONRESULT": "MyDeliveryNote"
    }
  ],
  "CONTEXT": [
    { "CTX_KEY": "plant", "VALUE": "1000" }
  ]
}
```

- `RESULTS` — one entry per rule item, in rule-item order.
- `INTERPRETATIONRESULT` — the extracted/transformed value, or `no match` if the rule did not match.
- `CONTEXT` — the context passed in the request, echoed back unchanged.

#### Response — 400 Bad Request

Returned when:
- `string_to_be_interpreted` is missing or empty
- The `ruleSetId` does not exist
- For `POST`, the `Content-Type` header is not `application/json`
- The API path is malformed

```json
{
  "ERROR": {
    "CODE": "ZASIS_MSGS/...",
    "MESSAGE": "Human-readable error description",
    "STATUS": "400"
  }
}
```

#### Response — 403 Forbidden

Returned when the calling user lacks the required authorization for the RuleSet (see [Authorization](#authorization)).

#### Response — 500 Internal Server Error

Returned when ZASIS cannot read HTTP request payload before validation or execution starts.

```json
{
  "ERROR": {
    "CODE": "ZASIS_MSGS/017",
    "MESSAGE": "Error reading HTTP request: ...",
    "STATUS": "500"
  }
}
```

---

### Bulk interpretation

**`POST /ruleSetExecution/{ruleSetId}/bulk`**

Interprets many input strings against the same RuleSet in one request. The RuleSet is loaded once and each item is interpreted exactly like a single [Execute RuleSet](#execute-ruleset) call, in input order.

#### Request Body

```json
{
  "items": [
    { "id": "scan-001", "string_to_be_interpreted": "<Start><A7X>MatA<End>" },
    { "id": "scan-002", "string_to_be_interpreted": "<Start><A7X>MatB<End>",
      "context": [ { "ctx_key": "plant", "value": "1000" } ] }
  ],
  "options": { "stopOnFirstError": false }
}
```

| Field                              | Type            | Required | Description                                              |
|-----------------------------------|-----------------|----------|----------------------------------------------------------|
| `items`                            | `array<object>` | Yes      | Items to interpret, at most **50** per request (configurable, see below) |
| `items[].id`                       | `string`        | Yes      | Client-chosen ID, echoed back to map results to inputs  |
| `items[].string_to_be_interpreted` | `string`        | Yes      | Raw input string, same as single call                   |
| `items[].context`                  | `array<object>` | No       | Per-item context, same as single call                   |
| `options.stopOnFirstError`         | `boolean`       | No       | Stop after the first failing item (default `false`)     |

Field names are matched case-insensitively. Unknown fields (e.g. `options.includeTrace`) are ignored. `Content-Type: application/json` is required.

#### Response — 200 OK

```json
{
  "RULESETID": "BARCODE_01",
  "SUMMARY": { "TOTAL": 2, "OK": 2, "FAILED": 0, "SKIPPEDONPREVERROR": 0 },
  "ITEMS": [
    { "ID": "scan-001", "STATUS": "ok",
      "OUTPUT": { "RESULTS": [ { "TARGETFIELD": "MaterialNo", "INTERPRETATIONRESULT": "MatA" } ], "CONTEXT": [] } },
    { "ID": "scan-002", "STATUS": "ok",
      "OUTPUT": { "RESULTS": [ { "TARGETFIELD": "MaterialNo", "INTERPRETATIONRESULT": "MatB" } ],
                  "CONTEXT": [ { "CTX_KEY": "plant", "VALUE": "1000" } ] } }
  ]
}
```

- `ITEMS` — one entry per input item, in input order.
- `STATUS` — `ok` when the item was interpreted, `error` when it failed, `skippedOnPrevError` when it was not interpreted because of `stopOnFirstError`.
- `OUTPUT` — identical in shape to the single [Execute RuleSet](#execute-ruleset) response. `no match` is a regular value inside an `ok` item, not an error.

#### Errors

Request-level errors use the standard [error format](#error-responses) and behave like the single call:

- **400** — unknown `ruleSetId` (`ZASIS_MSGS/007`), `Content-Type` not `application/json` (`ZASIS_MSGS/006`), malformed path
- **405** — any method other than `POST` on the bulk URL (`ZASIS_MSGS/016`)
- **403** — calling user lacks execute authorization for the RuleSet

The envelope is validated before the RuleSet is loaded; the whole request is rejected with **400** and no item is interpreted when:

| Rule                                                    | Code             | Message names        |
|---------------------------------------------------------|------------------|----------------------|
| `items` missing or empty                                | `ZASIS_MSGS/020` | –                    |
| More than 50 items (exactly 50 is accepted)             | `ZASIS_MSGS/021` | the maximum (50)     |
| An item's `id` is missing, empty or blank             | `ZASIS_MSGS/022` | the 1-based position |
| An `id` occurs more than once (case-sensitive)          | `ZASIS_MSGS/023` | the first duplicate  |

The maximum defaults to 50 and can be changed without code changes via config key `BULK_MAX` (Configuration UI `ZASIS_UI_CONFIG`). If no entry exists or the value is not a positive integer, 50 applies.

Items are checked in input order; the first offending item is reported. An empty `string_to_be_interpreted` is not an envelope error.

#### Item errors

A failing item does not fail the request: the response is still **200**. Errors raised as ZASIS service errors (e.g. empty `string_to_be_interpreted` → `ZASIS_MSGS/015`, invalid interpretation type, or a custom logic / event producer raising `ZASIS_CX_EXC`) are reported on the item itself. Error items carry `ERROR` and no `OUTPUT`; ok items carry `OUTPUT` and no `ERROR`; skipped items carry neither:

```json
{
  "RULESETID": "BARCODE_01",
  "SUMMARY": { "TOTAL": 3, "OK": 1, "FAILED": 1, "SKIPPEDONPREVERROR": 1 },
  "ITEMS": [
    { "ID": "scan-001", "STATUS": "ok", "OUTPUT": { "RESULTS": [ ... ], "CONTEXT": [] } },
    { "ID": "scan-002", "STATUS": "error",
      "ERROR": { "CODE": "ZASIS_MSGS/015", "MESSAGE": "String to be interpreted must not be empty" } },
    { "ID": "scan-003", "STATUS": "skippedOnPrevError" }
  ]
}
```

`CODE` is the T100 message class/number, as in the [error format](#error-responses). `TOTAL = OK + FAILED + SKIPPEDONPREVERROR` always holds and items keep their input order.

**`stopOnFirstError`** — when `true`, processing stops after the first failing item. All remaining items are returned with `STATUS = skippedOnPrevError` without being interpreted. When `false` or absent, every item is processed.

> **Not transactional.** Items are interpreted one after another. Events fired by event producers for items that were already processed are **not** rolled back when a later item fails, with or without `stopOnFirstError`.

> **Unexpected errors fail the whole request.** Only ZASIS service errors are caught per item. Authorization errors (**403**) and any other exception, e.g. an unexpected error raised by your custom logic, are not caught and fail the whole request, exactly like the single call.

---

### Retrieve RuleSet

**`GET /ruleSet/{ruleSetId}`**

Returns the header and all rule items of a RuleSet. Use this to inspect the current configuration without executing it.

#### Path Parameters

| Parameter   | Description                   |
|------------|-------------------------------|
| `ruleSetId` | The ID of the RuleSet to fetch |

#### Response — 200 OK

Returns the full RuleSet structure including header metadata and ordered rule items.

#### Response — 400 / 403

Same error format as the POST endpoint.

---

### Export RuleSet

**`GET /ruleSetExport/{ruleSetId}`**

Returns the RuleSet configuration as a downloadable JSON file. Use this endpoint to back up a RuleSet, migrate it between systems, or inspect its structure outside the Fiori UI.

The export intentionally excludes internal database UUIDs. The response is a stable, schema-versioned document whose `interpretation_type` values are always the language-independent strings `MATCH` or `REPLACE` — not the numeric internal codes — so the file remains portable regardless of logon language.

The Fiori maintenance screen also shows an **Export** link in the list and detail views, which calls this endpoint and triggers a browser download.

#### Path Parameters

| Parameter   | Description                    |
|------------|--------------------------------|
| `ruleSetId` | The ID of the RuleSet to export |

#### Response — 200 OK

The response body is a JSON object with the following structure:

```json
{
  "SCHEMA_VERSION": "1.0",
  "RULESETID": "BARCODE_01",
  "ITEMS": [
    {
      "INTPRETATIONTARGET": "MaterialNo",
      "INTERPRETATIONRULE": "(?<=<A7X>).*?(?=<B52H>)",
      "INTERPRETATION_TYPE": "MATCH",
      "OFFSET_PRE": "0",
      "OFFSET_POST": "0",
      "REPLACEMENT_STRING": "",
      "CUSTOM_LOGIC": ""
    },
    {
      "INTPRETATIONTARGET": "DeliveryNote",
      "INTERPRETATIONRULE": "(?<=<B52H>).*?(?=<End>)",
      "INTERPRETATION_TYPE": "MATCH",
      "OFFSET_PRE": "0",
      "OFFSET_POST": "0",
      "REPLACEMENT_STRING": "",
      "CUSTOM_LOGIC": ""
    }
  ]
}
```

| Field              | Description                                                                           |
|-------------------|---------------------------------------------------------------------------------------|
| `SCHEMA_VERSION`  | Export schema version (`1.0`). Increment signals a breaking change in field structure. |
| `RULESETID`       | The RuleSet identifier.                                                               |
| `ITEMS`           | Ordered list of rule items. Order matches runtime execution order.                     |
| `INTPRETATIONTARGET` | The target field name (note: inherited typo in field name from the database structure). |
| `INTERPRETATION_TYPE` | Human-readable type: `MATCH` or `REPLACE`.                                        |

The response also includes the HTTP header:

```
Content-Disposition: attachment; filename="<ruleSetId>.json"
```

This causes browsers and HTTP clients configured for download to save the file as `<ruleSetId>.json`.

#### Response — 400 / 403

Same error format as the other GET endpoint. Returns 400 if the RuleSet does not exist or the path is malformed, and 403 if the calling user lacks the required read authorization.

---

### Error Responses

All errors follow the same envelope structure:

```json
{
  "ERROR": {
    "CODE": "ZASIS_MSGS/...",
    "MESSAGE": "...",
    "STATUS": "400"
  }
}
```

| HTTP Status | Cause                                                                 |
|------------|-----------------------------------------------------------------------|
| `400`       | Invalid input, unknown RuleSet, wrong content-type, malformed path    |
| `403`       | Authorization check failed for the given RuleSet and user             |
| `500`       | HTTP request payload could not be read                                |
| `405`       | HTTP method not supported (only GET and POST are valid)               |

---

## Custom Logic

When a Rule Item has a **CustomLogic** class assigned, the standard MATCH/REPLACE regex processing is **bypassed entirely** for that item. The named ABAP class is called instead.

### When to use

- The extraction logic is too complex for a single regex.
- Results depend on multiple input fields or lookup tables.
- Post-processing of a regex match is required.

### Catalog registration and status

Custom logic implementations are managed in a dedicated **Custom Logic Catalog**. Before a Rule Item can use a custom logic implementation, an administrator must create a catalog entry with:

- the implementation class name
- a short description
- a status

The catalog is maintained in the SAP Fiori app **Custom Business Configurations** (F4579): open the entry **ASIS - Custom Logic Catalog** there.

Available statuses:

| Status | Meaning |
|--------|---------|
| `Active` | Can be selected in Rule Items and executed at runtime |
| `Deprecated` | Kept for reference only; cannot be assigned to Rule Items and is rejected at runtime |

Operational consequences:

- Only **Active** catalog entries appear in the Rule Item value help.
- Saving a Rule Item fails if the referenced custom logic is not registered or is not **Active**.
- Execution fails with an application error if a RuleSet still references a catalog entry that is no longer **Active**.
- A catalog entry cannot be deleted while any Rule Item still references it.

### Implementation

Create an ABAP class that implements the interface `ZASIS_IF_CUSTOMLOGIC`:

```abap
INTERFACE zasis_if_customlogic PUBLIC.
  METHODS execute
    IMPORTING
      string_to_be_interpretet     TYPE string
      ruleset                      TYPE REF TO zasis_if_ruleset
      current_rule_item            TYPE zasis_rulesetitm
      context                      TYPE zasis_tt_interpret_context OPTIONAL
    RETURNING
      VALUE(interpretation_result) TYPE string
    RAISING
      zasis_cx_exc.
ENDINTERFACE.
```

| Parameter                  | Description                                               |
|---------------------------|-----------------------------------------------------------|
| `string_to_be_interpretet` | The raw input string (note: intentional typo in parameter name) |
| `ruleset`                  | Reference to the full RuleSet; read-only access to all items     |
| `current_rule_item`        | The specific rule item being processed                    |
| `context`                  | Key-value context from the caller                         |
| `interpretation_result`    | Return the extracted value; return initial (`''`) for no match  |

Return an initial (empty) string to signal *no match* — ZASIS will display `no match` in the output for that item.

Raise `zasis_cx_exc` to signal an unrecoverable error; this will abort the entire interpretation and return a 400 response.

### Registration

First register the implementation in the **Custom Logic Catalog**. Then, in the RuleSet configuration, select the catalog entry in the **Custom Logic** field of the Rule Item.

The catalog validates that the implementation class exists and implements `ZASIS_IF_CUSTOMLOGIC`. RuleSet maintenance validates that the selected catalog entry exists and is **Active** before the RuleSet can be saved.

---

## Event Producers

An **Event Producer** class is called **after** a rule item produces a successful match (either from regex or custom logic). It allows you to react to interpretation results — for example, to publish a Business Event or update a status.

> **Note:** Event producers are **not** called when a rule item produces `no match`.

### Catalog registration and status

Event producer implementations are managed in a dedicated **Event Producer Catalog**. Administrators register event producer classes in the catalog to make them selectable in the Rule Item value help.

Each catalog entry contains:

- the implementation class name
- a short description
- a status

The catalog is maintained in the SAP Fiori app **Custom Business Configurations** (F4579): open the entry **ASIS - Event Producer Catalog** there.

Available statuses:

| Status | Meaning |
|--------|---------|
| `Active` | Appears in the Rule Item value help and can be selected |
| `Deprecated` | Kept for reference; does not appear in the value help |

Operational consequences:

- Only **Active** catalog entries appear in the Rule Item value help.
- When saving a catalog entry, ZASIS validates that the named class exists and implements `ZASIS_IF_EVENT_PRODUCER`. Saving fails if the class is missing or does not implement the interface.
- A catalog entry cannot be deleted while any Rule Item still references it.

> **Note:** Unlike Custom Logic, the catalog status does not block saving a Rule Item — Rule Item save validation checks only that the class exists and implements the correct interface, not that its catalog entry is Active. To prevent runtime use of a retired implementation, remove it from all Rule Items before setting the catalog entry to Deprecated.

### Implementation

Create an ABAP class implementing `ZASIS_IF_EVENT_PRODUCER`. The class receives:

- The full RuleSet reference
- The target field name
- The interpretation result for that item
- The caller-supplied context

Event producers run synchronously within the same HTTP call. Any `zasis_cx_exc` raised by an event producer is caught and suppressed — it does not affect the interpretation result returned to the caller.

### Registration

First register the implementation in the **Event Producer Catalog** (open **ASIS - Event Producer Catalog** in the **Custom Business Configurations** app, create a new entry with the class name and description, and set status to **Active**). Then, in the RuleSet configuration, select the catalog entry in the **Event Producer** field of the Rule Item.

---

## Authorization

ZASIS uses a dedicated authorization object (`ZASIS_GRL`) to control access to RuleSet execution and maintenance.

| Authorization Check | Triggered by                              |
|--------------------|-------------------------------------------|
| Execute            | Every call to `POST /ruleSetExecution/{ruleSetId}` |
| Read               | Every call to `GET /ruleSet/{ruleSetId}` and `GET /ruleSetExport/{ruleSetId}` |
| Maintain           | Saving changes via the Fiori application  |

The same authorization object is also used for the **Custom Logic Catalog** and the **Event Producer Catalog**. Users who register, change, or retire custom logic or event producer catalog entries need the corresponding display/create/change/delete activities in addition to RuleSet permissions.

Maintaining **configuration** entries (e.g. `BULK_MAX`) also uses `ZASIS_GRL`: display (`03`) with `ZASIS_RULE` covering the config key (or `*`), plus create/change/delete (`01`/`02`/`06`). See [Authorization](../technical/authorization.md#configuration-maintenance) for details.

Users without the required authorization receive a `403 Forbidden` response on API calls, or see no data in the Fiori application.

Contact your SAP system administrator to assign the appropriate roles.

---

## Troubleshooting

### Rule returns `no match` unexpectedly

1. Verify the regex against the actual input string using a PCRE-compatible tester (e.g. regex101.com with PCRE2 flavor).
2. Check for invisible characters or encoding differences in the scanned input.
3. For MATCH rules: confirm the regex returns a non-empty match.
4. For REPLACE rules: ensure the replacement result is different from the input string (see [Known limitation](#replace-type-2)).
5. Check that `OffsetPre` + `RightTrim` does not exceed the match length.

### HTTP 400 — Unknown RuleSet

Verify that the `ruleSetId` in the URL exactly matches the ID configured in the Fiori application (case-sensitive).

### HTTP 400 — Content-Type error

For `POST /ruleSetExecution/{ruleSetId}`, ensure request includes header `Content-Type: application/json`.

### HTTP 403 — Forbidden

The calling user lacks the required authorization. Contact your system administrator to verify role assignments for authorization object `ZASIS_GRL`.

### HTTP 500 — Request read error

If API returns `ZASIS_MSGS/017`, request payload could not be read by HTTP runtime.

- Retry request once to rule out transient client or network interruption.
- Check reverse proxy, API gateway, or client logs for truncated body, early disconnect, or transfer-encoding issues.
- If error persists, contact system administrator and provide full response payload plus timestamp for backend log analysis.

### Custom logic is not selectable or not called

- Confirm the implementation is registered in the **Custom Logic Catalog**.
- Confirm the catalog entry status is **Active**. `Deprecated` entries are intentionally blocked for assignment and runtime execution.
- Confirm the class name is spelled correctly and fully qualified.
- Confirm the class implements `ZASIS_IF_CUSTOMLOGIC` exactly (not a sub-interface or local copy).
- Activate and transport the class to the target system.

### Custom logic catalog entry cannot be deleted

If the UI reports that a catalog entry is still in use, remove that custom logic from all Rule Items first, save those RuleSets, and then delete the catalog entry.

### Event producer catalog entry cannot be deleted

If the UI reports that an event producer catalog entry is still in use, remove that event producer from all Rule Items first, save those RuleSets, and then delete the catalog entry.

### Context not appearing in response

Context is only returned if it was sent in the request body. Confirm the `context` array is included and well-formed JSON.

### Export returns 400 — Unknown RuleSet

Verify the `ruleSetId` in the URL exactly matches the ID in the Fiori application (case-sensitive).

### Export link not visible in Fiori UI

The **Export** link is rendered as a URL field in the RuleSet list and detail views. If it is not visible, confirm the user has the Read activity in authorization object `ZASIS_GRL` for the relevant RuleSet. Users without read access do not see the export link.
