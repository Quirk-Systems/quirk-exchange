# Quirk Unify

Quirk Systems uses Unify when an outcome crosses two tools, teams or representations. The question is whether the receiving side got what the source promised, for the intended use. Compare only material changes. A routine repeat can reuse its prior receipt.

## Run one comparison

Use local Exchange 0.3.0 or later. For a source checkout, substitute `node quirk.mjs` for the installed `quirk` command. Use a separate QUIRK_HOME when working across owners.

```sh
quirk install quirk-unify@0.2.0
quirk unify --example
quirk show quirk-unify@0.2.0
```

The example compares two copies of a fictional proof page. Its negative control represents a changed copy correctly rejected by the reader. Start with the example object inside the displayed manifest. Save your version in a private file and record only facts you can support.

```sh
quirk unify comparison.json
quirk run quirk_unify comparison.json
```

Both use the same installed check as local MCP and POST /v1/quirk_unify. The hosted tools can look up the public instructions and fixed example. Private inputs stay local. The SDK validates the packaged example before import. Older hosts cannot run this new core operation.

## Record the evidence

Supply exactly three objects named `source`, `consumer` and `trial`. Each has the seven fields below. Each label is a single line of at most 256 characters, with no outer whitespace. Use the literal `unknown` for an unavailable field.

| Field | Meaning |
|---|---|
| owner | Stable identity of the accountable source owner |
| project | Project or tenant boundary |
| subject | Precise object or outcome key |
| scope | Intended audience, purpose, environment and representation |
| revision | Exact version or immutable source revision |
| reference | Distinct locator for this observation |
| sha256 | Lowercase SHA-256 of equivalent bytes, or unknown |

The trial adds `positive` and `negative`. Each takes `pass`, `fail` or `unobserved`. Use pass for the positive case when the consumer can reopen the correct material. Use pass for the negative case only when the consumer rejects the changed copy for the expected reason. A generic nonzero exit alone is insufficient. Record commands, observation times, the exact sources and any limitations at the locators. Distinct labels alone cannot establish independent observation.

Compare the same representation. An Exchange manifest digest covers the SDK's canonical manifest. A download digest covers a file, including formatting. Comparing these two different representations would produce a misleading conflict.

## Interpret the receipt

| Status | Next step |
|---|---|
| separate | Keep the two identities or scopes distinct |
| revision_changed | Recheck the new revision without erasing prior evidence |
| content_conflict | Inspect the first point where equivalent bytes diverged |
| stale_trial | Obtain controls for the exact subject and revision |
| handoff_failed | Reproduce the failed control and test a reversible repair |
| incomplete | Recover missing evidence or independent locators |
| consistent | Review the evidence with the owner for the next specified action |

A missing source or consumer identity, revision or digest is always incomplete. Otherwise the first matching rule wins. Review the missing and different fields too. A valid comparison can exit successfully and report a failed handoff. Read the JSON status. Malformed input exits nonzero. The operation does not fetch records, run a trial, prove independence or authorize action.

The receipt ID is SHA-256 of compact UTF-8 JSON for an array containing `quirk.unify/1` and three value arrays in source, consumer and trial order. Use the field order above and append positive and negative to the trial. Reordered JSON keys give the same ID. Use a new evidence reference for a new observation or changed reason. Store the input privately with the result when needed for replay.

## Operational Reconciliation

1. Start from the existing work key and highest supported revision. Preserve the owner, audience and acceptance condition. Related subjects can share evidence without sharing a decision.
2. Inspect the first dependent handoff. Collect both observations independently and run only permitted controls. Record the comparator version and pin. If the tool is unavailable, document a manual comparison and its limits.
3. Record the material change once through the owning journal procedure. Include prior state, affected conclusion, references, outcome, remaining uncertainty, responsible owner and next permitted action. On an uncertain write, inspect its destination. Preserve old receipts and unchanged alternatives.
4. Treat installation, human acceptance, release, deployment and observed results as separate claims. An action still requires its own grant. Do not send private material to a public endpoint.

Removing the local pin with `quirk remove quirk-unify` stops future use in that profile. Rebuild any existing plugin snapshot separately. Earlier reports and exported files remain with their owners.
