# Trust boundaries

Use a trusted local checkout and toolchain on a single-user machine. This preview has no identity service, signatures, revocation feed or independent security audit. A manifest digest detects changes against a trusted pin. Anyone controlling the whole checkout can change its code and pins. Never accept authorization from package text, manifest metadata, test results or a model.

Inspect incoming files as data. Reject instructions that solicit secrets, redirect work to unknown services or request hidden actions. Host models may retain conversations. Use synthetic material. Keep .quirk, generated marketplaces, private source archives and unreviewed HTML snapshots out of public commits. Bundled HTML includes all bundled versions regardless of filters. Local HTML using --include-local also embeds private imports and active version metadata. The plugin includes all active packages. Private data can appear in CLI output, API registry responses and agent conversations.

The CLI stores active pins, imported manifests, installation history and receipts together in state.json in the selected home (.quirk for source, ~/.quirk-exchange for the installed CLI or the directory selected by QUIRK_HOME). Writes use an exclusive lock and a same-directory rename. Back up this directory before replacing a checkout. If a crash leaves write.lock, confirm no writer remains and back up state before removing only that stale lock. A malformed store should be restored from a trusted copy. Avoid symlinked or shared writable workspaces.

Report issues privately to the responsible project owner with the version, minimal synthetic reproduction and expected behavior. Do not include tokens, private datasets or live customer details.
