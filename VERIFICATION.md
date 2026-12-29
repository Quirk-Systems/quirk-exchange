# Release check · 0.2.0

Local run on 2026-12-29 with Node 24.24.0, Python 3.12, mcp 1.29.0 and Codex CLI 0.172.0-alpha.2.

- 24 Node tests passed. They cover installation, two versions of Line Lock, rollback, independent transfer, rejection paths, HTTP, package generation, HTML escaping and a separate candidate registry.
- The Python integration run installed a generated snapshot into a temporary Codex profile. It found 10 skills and the support templates. The independent MCP client discovered 11 tools over both stdio and authenticated Streamable HTTP. It called search, skill retrieval and line matching, and checked invalid input. The plugin and test marketplace were removed.
- The SDK workshop example ran from an isolated copy through creation, inspection, import, installation and invocation.
- The offline interface was tested using simulated DOM events. Actual browser rendering, clipboard and download dialogs, human preference, platform directory admission, publisher identity and hosted deployment have not been verified.

Repeat with npm test and python verify.py. These results apply to the local release only. Uploaded or modified copies require their own checks.
