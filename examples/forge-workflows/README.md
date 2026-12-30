# Forge workflows · local candidate

This example adds eight review tools to an isolated Exchange profile. A separate Node adapter reads Forge edition 1 projects (`quirk.forge.work/1`) and can recover any saved checkpoint into a fresh project. Use the adapter directly from a trusted Exchange 0.3.1 source checkout with Node 22+. It needs no installation, profile or network. The transferable package carries instructions and data only.

## Prove a saved edit is recoverable

From the checkout root, point both variables at absolute paths. Use a passing checkpointed project with space for another checkpoint. The test writes a mismatching copy in a temporary folder, checks that it fails, saves the edit and restores the original revision without removing the edit. Omit both variables for five fictional tests.

```sh
FORGE_PROJECT=/path/to/saved.json FORGE_TEXT=/path/to/candidate.txt \
  node --test examples/forge-workflows/forge.test.mjs
```

## Try one session

Run these in a shell from the checkout root. Everything written in this example lives in a newly created directory.

```sh
f=examples/forge-workflows/forge.mjs
d=$(mktemp -d)
printf 'Last boat.' > "$d/source"
printf 'Last[turn]boat.' > "$d/first"
printf 'Lost[turn]boat.' > "$d/edit"
node "$f" create "$d/source" "$d/first" "$d/r1.json" book 'Last boat.'
node "$f" design "$d/r1.json"
node "$f" code "$d/r1.json" "$d/first"
node "$f" edit "$d/r1.json" "$d/edit" "$d/r2.json"
node "$f" document "$d/r2.json"
# Expected exit 1 for the changed protected phrase
node "$f" run "$d/r2.json" "$d/edit"
node "$f" update "$d/r2.json" R1 "$d/restored.json"
node "$f" extract "$d/restored.json" "$d/recovered"
node "$f" sync "$d/restored.json" "$d/first" "$d/source"
node "$f" run "$d/restored.json" "$d/recovered"
```

Open the restored JSON in Forge. R1 should be active and R2 should still be available. Files are private plaintext. Use trusted local folders, avoid syncing private examples into Git, and keep the original exports. Output uses exclusive creation and a readback. After any write error inspect the proposed new file before retrying.

| Method | Local operation | Limit |
|---|---|---|
| Create | `create ORIGINAL DRAFT OUT MODE [LOCK]` saves R1 | Use text, book or json. A lock supplied on a command line may appear in shell history. |
| Edit | `edit PROJECT DRAFT OUT` adds a checkpoint | The adapter retains the prior working copy, including uncheckpointed edits. |
| Design | `design PROJECT` counts page lengths and checks turns | Inspect order, layout and legibility in Forge. |
| Code | `code PROJECT [TEXT]` or `verify` checks this copy and optionally the actual bytes | JSON parsing checks syntax and object or array root. It never runs the submitted code. |
| Document | `document PROJECT` drafts a recovery note | The note omits source text and includes its project ID. |
| Update | `update PROJECT Rn OUT` or `recover` reopens a saved revision | History and prior observations remain available. `extract PROJECT OUT` exports the active text. |
| Sync | `sync PROJECT TEXT [BASE]` inspects exact bytes | It reports both-changed conflicts and writes nothing. It cannot infer ownership from a file. |
| Run | `run PROJECT [TEXT]` checks and formats an Exchange trial | A human still evaluates usefulness. |

Exit 1 means a failed code or run check, or mismatched sync bytes. Exit 2 means invalid input or a file error. Other commands can report structural failures while successfully preserving unfinished work. Project files are capped at 2,000,000 bytes, versions at 16,000 UTF-16 units and external text files at 64,000 bytes. Views use standard JSON parsing, including its last-key behavior. Matching bytes prove equality for the supplied inputs only. The tool checks current structure and recalculates prior run outcomes. It cannot establish authorship, independent review, whether a previous check really occurred or permission to release.

## Exercise the Exchange transfer

After reviewing the package, run in a temporary profile. The manifest digest below is the canonical SDK digest for this candidate. For an external handoff, independently confirm the expected digest and attribution. No built-in catalog or hosted MCP entry changes.

```sh
(
  set -e
  d=$(mktemp -d)
  export QUIRK_HOME="$d/profile"
  sha=36aac0272037cb1d763ccacdd8d1d1e97bf9ea0d307d89ad82f678d57b860504
  node quirk.mjs pack examples/forge-workflows "$d/forge.quirk.json"
  node quirk.mjs import "$d/forge.quirk.json" "$sha"
  node quirk.mjs install forge-workflows@0.1.0
  for name in create edit design code document update sync run
  do
    node quirk.mjs run "forge_$name" --example
  done
  node quirk.mjs remove forge-workflows
)
```

The package supplies prompts and deterministic checks for supplied fields. Its edit tool checks exact whole lines and its sync tool compares labels. Use the source adapter above to check files and preserve branches. The package requires no new SDK operation. Source compatibility was developed against Exchange commit `b4a4572beae8772f9fcbb9b4be5dd2b606a6ff32`. See [the contributor procedure](../../CONTRIBUTING.md) before considering a catalog change.
