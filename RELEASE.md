# Exchange 0.3.0 · local distribution

This source adds Quirk Unify 0.2.0 and its local comparison contract. It corrects the commands shown after installation, limits npm contents to named files and exercises rollback and rejection reasons. A pin cannot update across publisher or source boundaries. Test a new profile independently when ownership changes.

The remote lookup protocol and public plugin remain at 0.2.1. Only their bundled catalog data changes. The remote server can return the example and instructions. It cannot run a comparison on private inputs. The registry workflow and server record are unchanged. Source inclusion does not establish deployment or npm publication.

Run the checks in VERIFICATION.md before promotion. Use the repository checkout for hosted tests and the local distribution for isolated installation.

# Quirk Exchange 0.2.1

The release starts with the 31 verified source files from the 0.2.1 candidate. Compared with 0.2.0 it adds the installed CLI with a separate user profile, release-specific downloads, a bundled-only export default, and onboarding and browser checks. Copilot draft #1 had no changed files at 95754bbd8ae6f02252bf6030e754ead83206ab63. No generated source was needed.

Public release preparation added npm metadata, CLI executable mode, public marketplace and server manifests, a hosted catalog, tests and release automation. The npm tarball includes only the local distribution. Publication of each distribution channel can be checked independently.

## Reproduce

- Run npm test, npm run demo, python3 onboarding.py and python3 verify.py. Integration prerequisites are documented in VERIFICATION.md.
- Run node build-hosted.mjs at repository root, followed by node --test hosted.test.mjs. Review the changes to hosted/catalog.js and hosted/public. Only the bundled manifest and released HTML belong in this process. Verify the expected site URL, Origin checks and server.json for your own deployment.
- The standalone Vercel project uses hosted/ as its root. It includes only public assets, a read-only static projection, a bounded JSON-RPC endpoint and the OpenAI ownership challenge route. Supply the platform-provided challenge as OPENAI_APPS_CHALLENGE in the hosting environment when prompted. A raw GET to /mcp should return 405. Browser visits go to the root. Never point this deployment at the local registry or export an installed profile.
- The GitHub marketplace under .agents/plugins uses the remote catalog. For isolated local profiles, generate a separate marketplace following README.md. The public listing runs no user-provided operation.
- server.json describes only the remote service. The release workflow uses GitHub OIDC for this repository on main, checks the remote identity and checks for an existing version before publishing. Recheck the official registry after the workflow. A new version requires a reviewed workflow update.
- Before publishing to npm, review npm pack --json --ignore-scripts, confirm account ownership and publish that exact archive. Package installation and npm publication are independent of the GitHub marketplace.
