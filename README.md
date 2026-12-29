# Quirk Exchange

Find a creative or evidence-checking workflow, try it offline, then share a version someone else can inspect and run. One registry supplies the command line, a JavaScript SDK, Codex plugin snapshots, HTTP API and MCP.

## Unify a handoff

Use [Quirk Unify](UNIFY.md) when a result moves between systems. Check the source and the receiving copy against the same revision and two observed controls. The local command returns a repeatable receipt and leaves the decision with the owner.

    quirk install quirk-unify@0.2.0
    quirk unify --example

This command requires local Exchange 0.3.0 or later. Public catalog versions are tracked separately. Keep private material on your own machine.

## Local candidate 0.4.0-rc.1

This source includes the impact preview, private capability-triggered reviews and protected-position checks. Start with [the local walkthrough](POSSIBILITIES.md). Run the candidate from source or build an archive with `npm pack --ignore-scripts`. The hosted catalog does not read your local files.

## Public catalog and hosted MCP

[Browse Quirk Exchange](https://quirk-exchange.vercel.app/) or connect a Streamable HTTP MCP client to `https://quirk-exchange.vercel.app/mcp`. No sign-in is required. Use quirk_search for public keywords, quirk_read_skill for a published skill name and quirk_example for an exact tool ID. The remote service reads a fixed snapshot. It has no private profiles, credentials, user uploads or delegated actions. Use the local CLI for your own material. [Privacy](https://quirk-exchange.vercel.app/privacy) · [Help](https://quirk-exchange.vercel.app/support) · [Terms](https://quirk-exchange.vercel.app/terms)

### Add the public catalog to Codex

    codex plugin marketplace add Quirk-Systems/quirk-exchange
    codex plugin add quirk-exchange@quirk-exchange-public
    codex mcp list

Restart the client after installation. Ask it to find a Quirk package for editing protected lines. Remove the plugin with `codex plugin remove quirk-exchange@quirk-exchange-public`, then remove the marketplace with `codex plugin marketplace remove quirk-exchange-public`. The public catalog and the local plugin below use the same server name. Choose one per profile to avoid collisions.

## Install on your computer

For the separate 0.3.0 base version, first check the version and publisher, then install the exact version. If the version is unavailable, use the reviewed archive or source procedure below.

    npm view quirk-exchange@0.3.0 version maintainers dist.integrity
    npm install -g --ignore-scripts quirk-exchange@0.3.0
    quirk search writing


Use Node.js 22 or later with npm. For the **installed CLI**, start in a writable directory containing the reviewed `quirk-exchange-0.4.0-rc.1.tgz`. If you have the extracted source instead, run `npm pack --offline --ignore-scripts` from its root to create that archive. Confirm the archive came from a source you trust. Install with your normal user account and an npm global directory on your PATH. Check for an existing command named `quirk` before installing.

    npm install --global --offline --ignore-scripts --no-audit --no-fund ./quirk-exchange-0.4.0-rc.1.tgz
    quirk search writing
    quirk install quirk-line-lock@0.1.0
    quirk run quirk_line_lock --example
    quirk update quirk-line-lock
    quirk run quirk_revision_card --example
    quirk exchange catalog.html

Open the new catalog.html to browse offline. Set the command style to “Installed CLI”. The page copies commands and downloads data files. You control changes from the terminal. A single local npm archive is enough for installation. No public npm account or network access is needed.

The installed CLI stores pins, imported releases and receipts under `~/.quirk-exchange`. Back up that directory before replacing the engine with another reviewed archive using the same installation command. Use `npm uninstall --global quirk-exchange` to remove the engine. The data directory remains available for recovery. Set `QUIRK_HOME` to a dedicated absolute directory for a separate local registry. Use one directory per project when different owners or rights apply.

## Preview a package change locally

The candidate CLI includes an offline comparison. Run the first command without a profile. Use the second to check two required tools against your active packages and a proposed exact release.

    node quirk.mjs impact --demo
    node quirk.mjs impact quirk-line-lock@0.2.0 quirk_line_lock quirk_revision_card

With Line Lock 0.1.0 active, the second command shows Revision Card in `missingNow`. The candidate fills that gap. The old Line Lock example still matches, but the skill text has changed and needs review. The reverse comparison shows what a downgrade would remove. A hypothetical downgrade does not establish that this version is in your rollback history.

Supply package tool names from across a workflow, or omit them for a package comparison alone. The report includes the exact versions and digests, tool and skill additions and removals, skill edits, collisions and a replay of each retained tool’s old example. Keep the report private when checking local imports. The command leaves pins and history untouched. It neither runs your workflow nor grants permission to update it.

For profile checks, exit 0 means no issue was detected by these checks, 1 means inspect the JSON report, and 2 means the preview could not run. A successful demo exits 0 even when it illustrates a gap. Script authors can also use the named export `impact(db, ['package-name@0.2.0', 'required_tool'])` from `quirk-exchange/impact` with an Exchange registry instance.


## Run directly from source

For a self-contained workspace, extract the source ZIP and open [Exchange.html](Exchange.html) locally. Run the following commands from that folder. Direct invocation with `node quirk.mjs` defaults to the project's .quirk directory, preserving existing 0.2.0 installations. To reuse one of those from the installed CLI, set QUIRK_HOME to the absolute path of that existing .quirk directory. Explicit QUIRK_HOME applies to both entry points. In every source command below, you can replace `node quirk.mjs` with `quirk` to use the installed CLI and its profile.

    npm run demo
    npm test

The demo uses a temporary directory. To keep a capability, use these commands.

    node quirk.mjs search writing
    node quirk.mjs show quirk-line-lock@0.1.0
    node quirk.mjs install quirk-line-lock@0.1.0
    node quirk.mjs run quirk_line_lock --example
    node quirk.mjs update quirk-line-lock
    node quirk.mjs run quirk_revision_card --example
    node quirk.mjs rollback quirk-line-lock
    node quirk.mjs list

The first run finds two protected lines at positions 2 and 3. Version 0.2.0 adds the revision card. Rollback returns to 0.1.0. Use a UTF-8 input JSON file in place of --example for real work.

## Packages

| Package | What you can do |
|---|---|
| quirk-line-lock | Find verbatim lines in sequence and prepare a revision handoff |
| quirk-unify | Compare scoped records and their handoff tests without changing either system |
| quirk-local | Compare grant snapshots or test output against supplied baselines |
| quirk-handoff-check | Reconcile required and observed labels |
| quirk-scope-diff | Show additions and removals in a set of commitments |
| quirk-trial-card | Record a prediction, threshold and observation for human review |
| quirk-playtest | Draft a player choice, consequence and success observation |
| quirk-field-notes | Separate an observation from two rival explanations |
| quirk-design-tribunal | Read the original design review skill, a Cowork candidate |
| code-review | Read the original commit-specific review skill and export its supporting files |

The last two are instruction packages. Use a compatible agent or read the instructions directly. For example, run node quirk.mjs install code-review followed by node quirk.mjs skill code-review. Supporting text files are included in the manifest and generated plugin. Twelve Quirk OS registry candidates appear as references. Their labels and source links support discovery only.

## Create, exchange and update

Read [SDK.md](SDK.md) for the package format, examples and independent review.

    node quirk.mjs create my-workshop
    node quirk.mjs validate my-workshop
    node quirk.mjs pack my-workshop
    node quirk.mjs inspect my-workshop.quirk.json
    node quirk.mjs import my-workshop.quirk.json
    node quirk.mjs install my-workshop
    node quirk.mjs run my_workshop_note --example

The starter is private by default. Edit my-workshop/quirk.json to make it your own before packing. Choose your own author, source and license before you share it. Send the single .quirk.json file with an independently communicated digest. Recipients repeat the inspect, import and install steps. Importing adds a release without activating it. See [CONTRIBUTING.md](CONTRIBUTING.md) for proposed catalog additions.

For an update, bump the version, keep author and source stable, edit the example and expected result together and pack into a fresh filename. Import the new file, inspect the exact version, then run node quirk.mjs update my-workshop@0.2.0. The command selects only from releases present locally. There are no background downloads. For bundled packages, update the trusted project checkout first, preserving .quirk. Public catalog maintainers must retain earlier releases for old pins. Inspect node quirk.mjs history to review local changes. Removing a package drops its pin and rollback history, leaving the registry entry and activity log.

Use node quirk.mjs export NAME to share one version. The exchange command generates a fresh HTML catalog of bundled releases only. For a private backup, `node quirk.mjs exchange private.html --include-local` embeds all local releases, including imported drafts, old versions and installed version numbers. Keep that export private. Only distribute reviewed files you have rights to share. Installing a package does not activate it in another application.

## Use with agents and apps

Start with at least one installed package. A generated plugin includes every active package, even private ones. Inspect your active set with `node quirk.mjs list` first. The following creates a new local Codex marketplace with the active releases only.

    node quirk.mjs plugin market
    codex plugin marketplace add ./market
    codex plugin add quirk-exchange@quirk-community
    codex mcp list

Open a new session. Ask the agent to call quirk_search with a query or quirk_read_skill with a name. To replace the snapshot, remove the plugin and marketplace, generate a fresh directory and register it. Avoid installing other skills with overlapping names.

    codex plugin remove quirk-exchange@quirk-community
    codex plugin marketplace remove quirk-community

For another stdio MCP client, use an absolute path in its configuration. Point at bin.mjs in place of quirk.mjs for the installed CLI profile. Keep QUIRK_HOME consistent between the client and installation.

    {"mcpServers":{"quirk-exchange":{"command":"node","args":["/absolute/path/to/quirk.mjs","mcp"]}}}

For local non-browser clients, run the following in a POSIX shell. Keep the token secret. Use a second terminal with the same token if running in the foreground.

    export QUIRK_TOKEN="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
    node quirk.mjs api &
    server_pid=$!
    curl -H "Authorization: Bearer $QUIRK_TOKEN" http://127.0.0.1:7381/v1/registry
    curl -H "Authorization: Bearer $QUIRK_TOKEN" http://127.0.0.1:7381/openapi.json
    kill "$server_pid"
    unset QUIRK_TOKEN

POST JSON to /v1/TOOL_NAME with the same header and Content-Type application/json. Streamable HTTP MCP uses /mcp with bearer authentication and stateless POST. All servers read a snapshot at startup. Restart after changing pins. HTTP binds to 127.0.0.1 only. Do not publish the port or use it as a multi-tenant service. A public Git repository distributes the software, it does not host an authenticated agent service.

## Trust, maintenance and licensing

Packages are data. The SDK accepts fixed operations and bounded text resources. No package commands or custom JavaScript execute on import. Skills and examples can nevertheless influence an agent. Review all content before installing or sending it to a host. A SHA-256 digest identifies content but does not establish publisher identity. Author and source strings are self-declared. Use an independent trusted channel for approval. See [SECURITY.md](SECURITY.md).

For an offline first-run check on POSIX, use `python3 onboarding.py`. The optional integration check uses `python3 verify.py` with Python 3.12, mcp 1.29.0, httpx and Codex CLI. It runs `api --ephemeral` to have the OS assign a free loopback port for each test. The default API still uses port 7381. It uses a temporary profile, exercises both transports, removes the test plugin and discards its copy. Tests do not measure model adherence or grant authority.

New implementation and original examples use the [MIT license](LICENSE). Quirk Design Tribunal and code-review keep their Apache-2.0 licenses and provenance in [licenses](licenses/) and their package notices. Quirk OS entries link to their source owners. Contributors retain rights in their own work.
