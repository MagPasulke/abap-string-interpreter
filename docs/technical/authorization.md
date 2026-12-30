# Authorization

ZASIS enforces authorization across RAP behavior handlers, CDS access control (DCL), and runtime execution paths (ABAP API and HTTP service). RuleSets and catalogs are protected by authorization object `ZASIS_GRL`, the technical configuration by `ZASIS_CFG`. Neither object grants access to the area of the other.

---

## Authorization Object: `ZASIS_GRL`

The authorization object `ZASIS_GRL` controls access to RuleSets and catalog maintenance. It has two fields:

| Field | Domain | Description |
|---|---|---|
| `ZASIS_RULE` | `ZASIS_RULESETID` | The RuleSet ID. Use `*` to grant access to all RuleSets. For the catalogs, the DCL checks this field against the class name (see below). |
| `ACTVT` | `ACTVT` | The activity code (see table below). |

### Activity Codes

| Activity | Code | Where enforced |
|---|---|---|
| Create | `01` | RAP behavior (`ZBP_ASIS_I_RULESET`, `ZBP_ASIS_I_CUSTLOGCAT`, `ZBP_ASIS_I_EVTPRODCAT`) |
| Change | `02` | RAP behavior (`ZBP_ASIS_I_RULESET`, `ZBP_ASIS_I_CUSTLOGCAT`, `ZBP_ASIS_I_EVTPRODCAT`) |
| Display | `03` | CDS DCL (RuleSet and catalog views), HTTP GET |
| Delete | `06` | RAP behavior (`ZBP_ASIS_I_RULESET`, `ZBP_ASIS_I_CUSTLOGCAT`, `ZBP_ASIS_I_EVTPRODCAT`) |
| Execute | `16` | ABAP API (`ZASIS_CL_INTERPRETER`), HTTP POST |

---

## Authorization Object: `ZASIS_CFG`

The authorization object `ZASIS_CFG` controls configuration maintenance. It has two fields:

| Field | Data element | Description |
|---|---|---|
| `ZASIS_CKEY` | `ZASIS_CONFIG_KEY` | The config key, e.g. `BULK_MAX`. Use `*` for all current and future keys. Only checked for display. |
| `ACTVT` | `ACTIV_AUTH` | Create (`01`), change (`02`) and delete (`06`) are checked in `ZBP_ASIS_I_CONFIG`, display (`03`) in the CDS DCL. |

---

## Enforcement Points

### RAP Behavior (`ZBP_ASIS_I_RULESET`)

Authorization checks are performed in the RAP behavior implementation for all create, change, delete, and display operations on RuleSets. The `testRuleSet` action (which executes the interpreter from the Fiori UI) checks activity `16` (Execute).

### RAP Behavior (Catalog Maintenance)

Both catalog behavior implementations — `ZBP_ASIS_I_CUSTLOGCAT` and `ZBP_ASIS_I_EVTPRODCAT` — perform entity-level checks (not RuleSet-ID-specific instance checks) for create (`01`), update (`02`), and delete (`06`) using `ZASIS_GRL` with `ZASIS_RULE` set to `DUMMY`.

### RAP Behavior (Configuration Maintenance)

`ZBP_ASIS_I_CONFIG` performs entity-level checks for create (`01`), update (`02`), and delete (`06`) on `ZASIS_CFG` with `ZASIS_CKEY` set to `DUMMY`.

### CDS Access Control (DCL)

Catalog, RuleSet and configuration CDS entities are protected via DCL roles in `src/auth/` and enforce display activity `03` through `aspect pfcg_auth(...)`. For the catalogs and the configuration, this includes:
- `ZASIS_AC_CUSTLOGCATALOG` and `ZASIS_AC_C_CUSTLOGCATALOG`
- `ZASIS_AC_EVTPRODCATALOG` and `ZASIS_AC_C_EVTPRODCATALOG`
- `ZASIS_AC_CONFIG` and `ZASIS_AC_C_CONFIG` (object `ZASIS_CFG`, key field `ConfigKey` is mapped to `ZASIS_CKEY`)

The configuration reader `ZASIS_CL_CONFIG` (used at runtime, e.g. for the bulk item limit and the input limits) reads table `ZASIS_CONFIG` directly and performs no authorization check.

### ABAP API (`ZASIS_CL_INTERPRETER`)

When the interpreter is called directly via the ABAP API, it checks activity `16` (Execute) against the RuleSet ID being processed. If the check fails, `ZASIS_CX_NO_AUTH` is raised.

### HTTP Service (`ZASIS_CL_HTTP_HANDLER_CORE`)

The HTTP handler delegates authorization to the interpreter and the factory. Authorization failures result in an HTTP `403 Forbidden` response with a structured error body:

```json
{
  "ERROR": {
    "CODE": "ZASIS_MSGS/AUTH",
    "MESSAGE": "Not authorized",
    "STATUS": "403"
  }
}
```

---

## Assigning Authorizations

### Configuration Maintenance

To maintain configuration entries via `ZASIS_UI_CONFIG` (or F4579 *Custom Business Configurations*), a user needs `ZASIS_CFG` with:

| Field | Value | Purpose |
|---|---|---|
| `ACTVT` | `03` | Display entries (DCL). Without it, the list is empty. |
| `ACTVT` | `01`, `02`, `06` | Create, change, delete entries (as required) |
| `ZASIS_CKEY` | `*` or the config keys, e.g. `BULK_MAX` | Checked by the DCL against `ConfigKey`; ignored (`DUMMY`) for create/change/delete |

Recommended: a dedicated admin role with `ZASIS_CKEY = *` and `ACTVT = 01, 02, 03, 06`. Because `01`/`02`/`06` are checked without the config key, restricting `ZASIS_CKEY` only limits which entries are displayed, not which keys can be maintained.

**Upgrading:** Up to version 1.4.0, configuration maintenance was checked against `ZASIS_GRL`. That object no longer grants any configuration access, so add `ZASIS_CFG` to the roles of configuration administrators. Config keys entered in `ZASIS_RULE` can be removed.

### Catalog Maintenance

To maintain the Custom Logic Catalog or the Event Producer Catalog in F4579 *Custom Business Configurations*, a user needs `ZASIS_GRL` with activity `03` to display entries and `01`, `02`, `06` to create, change, and delete them (as required). The DCL checks `ZASIS_RULE` against the class name of the catalog entry; create, change, and delete ignore `ZASIS_RULE` (`DUMMY`).

### Access via F4579

F4579 lists a maintenance object only if the user also has `S_START` for its service binding: `ZASIS_UI_CONFIG_O4`, `ZASIS_UI_CUSTLOGCATALOG_O4`, or `ZASIS_UI_EVTPRODCATALOG_O4`.

### General

Create authorization profiles in your SAP system that include `ZASIS_GRL` with the appropriate activity codes and RuleSet IDs, and `ZASIS_CFG` for configuration administrators. Assign these profiles to roles and then to users via the standard SAP role and authorization management tools (transaction `PFCG`).

For development and testing environments, a broad profile granting `*` for `ZASIS_RULE`, `ZASIS_CKEY` and all activity codes simplifies setup. In production, apply least-privilege — restrict `ZASIS_RULE` to specific RuleSet IDs and limit activity codes to what each user role requires.
