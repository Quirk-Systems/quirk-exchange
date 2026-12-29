# Build a capability

A package is a JSON manifest with instruction skills, tools, or both. Start with one outcome and an example that would fail if the behavior changed. The SDK operates offline and uses Node built-ins.

## An original example

Save this as workshop.mjs beside sdk.mjs and run node workshop.mjs. It creates an editable package with a two-sided reading exercise. Choose a license you have authority to grant before sharing it.

```js
import { create, pack } from './sdk.mjs'
import { mkdirSync, writeFileSync } from 'node:fs'
const p = create('two-readings')
p.author = 'Example workshop'
p.description = 'Find two explanations for a single detail in a story.'
p.keywords = ['fiction', 'interpretation']
p.skills[0].markdown = [
  '---', 'name: two-readings',
  'description: Test whether a scene supports two interpretations.',
  '---', '', 'Ask for one concrete detail and a first reading.',
  'Use two_readings_prompt. Wait for a second reading before critique.'
].join('\n')
p.tools = [{
  name: 'two_readings_prompt',
  description: p.description,
  operation: {kind:'template',text:'Detail • {{detail}}\nFirst reading • {{first}}\nWhat else explains it?'},
  example: {detail:'A warm key',first:'Someone just left.'},
  expected: {draft:'Detail • A warm key\nFirst reading • Someone just left.\nWhat else explains it?'}
}]
const bundle = pack(p)
mkdirSync(p.name)
writeFileSync(p.name+'/quirk.json',JSON.stringify(p,null,2),{flag:'wx'})
console.log(bundle.sha256)
```

    node quirk.mjs pack two-readings
    node quirk.mjs inspect two-readings.quirk.json
    node quirk.mjs import two-readings.quirk.json
    node quirk.mjs install two-readings
    node quirk.mjs run two_readings_prompt --example

The example generates a question. A human still decides whether the two interpretations are credible.

## Format quirk.exchange/1

The editable file is a plain manifest. The transferable file wraps it as {manifest, sha256}. Use pack() to validate it and inspect() to recheck it. The digest covers UTF-8 JSON of the manifest with recursively sorted object keys using sdk.mjs canonical(). Do not substitute a raw file digest. When comparing via CLI, pass the independent expected manifest digest as the final import argument.

| Required field | Meaning |
|---|---|
| format, name, version | quirk.exchange/1, lowercase slug 2–48 characters, numeric x.y.z with no leading zeroes |
| author, source | Stable, self-declared publisher and origin |
| description, category, keywords | Search text, category, up to 20 keyword strings |
| license, notice | License identifier and full applicable rights and attribution text |
| skills | Up to 20 entries with name, markdown and optional files |
| tools | Up to 20 entries with name, description, operation, example and expected |

Include at least one tool or skill. Use LF front matter starting with a name matching the skill ID and a one-line description. Optional skill files are an array of {path,text} in references/, agents/ or assets/ with simple lowercase filenames and md, yaml, txt or json extensions. Up to 64 supporting files per skill. Packages must be below 512,000 compact JSON bytes. Local state is capped below 16 MiB. The SDK is the executable specification.

| Operation kind | Input | Result |
|---|---|---|
| template | Exact string fields referenced by {{slot}} in operation.text | draft with literal, single-pass replacements |
| preserve | locked string array and draft string | ordered flag and one-based greedy matches, null for misses |
| compare | before and after arrays | Unique added and removed values, order and duplicates ignored |
| checklist | required and observed arrays | Missing and extra labels |
| trial | prediction, threshold and observation strings | Unchanged record marked human_review |

The core operation is reserved for the two quirk-local checks and [Quirk Unify](UNIFY.md). Unify requires Exchange 0.3.0 or later. To add a new executable operation, change the SDK with reviewed source, a bounded input schema and regression tests. Never put executable code in a transfer. New versions are independent. There is no implicit dependency resolver or install hook.

## Use the registry from JavaScript

```js
import { registry } from './registry.mjs'
const db = registry()
console.log(db.list('writing'))
const current = db.snapshot()
console.log(current.call('quirk_search',{query:'writing'}))
```

The installed package exports `quirk-exchange/sdk` and `quirk-exchange/registry` for JavaScript consumers with a local npm installation. The SDK does not consult CLI environment settings. Use registry(absoluteDirectory) for an isolated local state file. Use registry(null) for a read-only view of the bundled registry. db.ingest(bundle) records a reviewed immutable release. db.install('name@0.1.0') activates it. db.install('name','update') selects the highest available newer release. db.install('name','rollback') restores the last pin. Call snapshot() again after any change. SDK calls operate with the local process's authority. Neither model-facing interface exposes installation or publication.
