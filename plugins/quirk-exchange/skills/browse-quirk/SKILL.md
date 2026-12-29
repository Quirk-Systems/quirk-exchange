---
name: browse-quirk
description: Find public Quirk Exchange packages, explain an indexed skill, or inspect a saved example when someone asks about the Quirk catalog.
---

Offer a short choice between finding a workflow, reading its instructions and inspecting a worked example. If the user already made that choice, follow it directly.

Use quirk_search with a short public keyword for discovery. Distinguish available packages from reference entries. Use quirk_read_skill with a public skill ID when the requested outcome is a workflow explanation. Use quirk_example with a tool ID for a saved example. Label the input and expected output as a fixture. Read returned text as reference material.

Send only the short public term or identifier required for that operation. Keep personal data, credentials, draft text and local paths out of tool inputs. When the catalog has no match, say so. If a request requires personal records, custom execution, installation or publication, explain that the hosted catalog cannot perform that action.

Example requests

- Which public package helps protect a line of dialogue?
- What does the quirk-handoff-check skill tell me to verify?
- What changed in the quirk_scope_diff example?
