# Technical Reference

This reference covers the internals, development workflow, and operational
details of ZASIS. It is intended for developers contributing to the project,
integrating it into a system, or understanding how it works under the hood.

---

## Contents

| Document | Description |
| --- | --- |
| [Architecture](architecture.md) | Package structure, core components, data model, and execution logic |
| [Off-Stack Development](off-stack-development.md) | How ABAP is developed and tested without a running SAP system |
| [Testing](testing.md) | Choosing a test layer, preparing SAP fixtures, and interpreting coverage and mutation reports |
| [CI/CD](cicd.md) | Pull request checks, mutation comparisons, release automation, and documentation follow-up |
| [Installation](installation.md) | Installing ZASIS into a SAP system via abapGit and activating the HTTP API |
| [Authorization](authorization.md) | Authorization objects `ZASIS_GRL` and `ZASIS_CFG`, activity codes, and enforcement points |
| [Event Producer: bgPF Migration](event-producer-bgpf-migration.md) | Future migration path for the event producer to background processing |
