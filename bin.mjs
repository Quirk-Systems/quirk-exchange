#!/usr/bin/env node
import { homedir } from 'node:os'
import { join } from 'node:path'

// Keep pins outside the npm tree so replacing the CLI leaves them intact.
process.env.QUIRK_HOME ||= join(homedir(), '.quirk-exchange')
await import('./quirk.mjs')
