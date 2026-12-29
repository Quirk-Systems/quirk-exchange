# Exchange 0.3.0 verification

Run these checks in a clean checkout with Node 22 or later, npm, Python, Playwright, a compatible Chromium binary, the Python MCP client and the Codex CLI. Use disposable profiles. The local HTTP test requires loopback. Do not treat a skipped check as a pass.

    npm test
    npm run demo
    python3 onboarding.py
    python3 verify.py
    python3 browser_test.py
    node build-hosted.mjs
    node --test hosted.test.mjs
    git diff --exit-code -- hosted

The last three commands require the repository. The local tests exercise evidence identity, revision changes, stale controls, same-pin replay, failure reporting, source ownership and authenticated HTTP. The npm regression seeds nine unwanted files in a disposable fixture. The onboarding check verifies every shipped path, then compares public and local exports. The temporary plugin calls Unify over stdio and Streamable HTTP. The hosted checks verify fixed examples and refusal of private execution. Check actual hosted availability separately.

## Historical baseline · 0.2.1

Local verification on December 29, 2026 used Node 24.24.0, npm 11.21.3, Python 3.12, mcp 1.29.0 and Codex CLI 0.172.0-alpha.2. The declared minimum is Node 22. This run did not test Node 22. Run the following from the extracted source.

| Command | Observed result |
|---|---|
| `npm test` | 30 tests passed. Includes the original grant and baseline checks, local release installation, update, rollback, collisions, digest mismatch, API access controls, private data exclusion, and simulated desktop and mobile catalog behavior. |
| `python3 onboarding.py` | Two temporary user profiles installed from the offline npm archive. The creator and recipient exchanged two versions. The recipient rejected a wrong digest, retained the correct pin through uninstall and reinstall and rolled back. The default HTML export stayed byte-identical to the clean catalog. |
| `python3 verify.py` | A temporary Codex profile installed a plugin generated from all nine active packages. It found 10 skills and their support material. An independent client discovered 11 tools each over stdio and authenticated Streamable HTTP. Three calls and rejection of invalid input passed on each transport. The test removed the temporary plugin and marketplace. |

The two simulated catalog tests cover filters, release-specific tools and downloads, validation of creator names and command style. A local Chromium launcher had no browser binary, so visual layout, clipboard permissions and native dialogs remain unverified. Use `python3 browser_test.py` with Python Playwright and its Chromium runtime, or set CHROMIUM to a compatible browser executable, for optional layout and download checks.

These checks cover the local release. They do not establish hosted availability, publisher identity, application directory admission or model adherence.

## Local 0.4.0-rc.1 checks

Use the packaged source and `npm test` to check preview comparisons, owner changes, handoffs, protected text, Unify, rediscovery and queue consistency. Run `python3 onboarding.py` for isolated offline installations. Run `python3 browser_test.py` with Playwright and Chromium to test the selected preview command, layout and downloads. Run `python3 verify.py` for local stdio and HTTP transport checks. These tests use disposable profiles. The outcome app has a separate browser check and requires explicit review-file import. The release candidate is local and does not change marketplace or public version status.
