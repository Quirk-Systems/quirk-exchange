# Quirk Exchange

Find a creative or evidence-checking workflow, try it offline, then share a version someone else can inspect and run. One registry supplies the command line, a JavaScript SDK, Codex plugin snapshots, HTTP API and MCP.

**Start with Node.js 22+**. Download and extract the project, then open [Exchange.html](Exchange.html) locally. Use a terminal in the same project directory. No npm install or cloud account is needed. The HTML catalog is a self-contained snapshot. It copies commands and downloads data packages. It cannot change an installation.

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

Use node quirk.mjs export NAME to share one version. The exchange command embeds **every** latest local manifest, including imports and unpublished drafts, in a new HTML file. Use it only from a clean workspace you can share. Installing a package does not activate it in another application.

## Use with agents and apps

Start with at least one installed package. The following creates a new local Codex marketplace with the active releases only.

    node quirk.mjs plugin market
    codex plugin marketplace add ./market
    codex plugin add quirk-exchange@quirk-community
    codex mcp list

Open a new session. Ask the agent to call quirk_search with a query or quirk_read_skill with a name. To replace the snapshot, remove the plugin and marketplace, generate a fresh directory and register it. Avoid installing other skills with overlapping names.

    codex plugin remove quirk-exchange@quirk-community
    codex plugin marketplace remove quirk-community

For another stdio MCP client, use an absolute path in its configuration.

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

Optional integration check: python verify.py with Python 3.12, mcp 1.29.0, httpx, Codex CLI and port 7381 free. It uses a temporary profile, exercises both transports, removes the test plugin and discards its copy. Tests do not measure model adherence or grant authority.

New implementation and original examples use the [MIT license](LICENSE). Quirk Design Tribunal and code-review keep their Apache-2.0 licenses and provenance in [licenses](licenses/) and their package notices. Quirk OS entries link to their source owners. Contributors retain rights in their own work.
