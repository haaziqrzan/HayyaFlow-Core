import { stripTypeScriptTypes } from 'node:module'
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs'

mkdirSync('dist', { recursive: true })
writeFileSync('dist/index.js', stripTypeScriptTypes(readFileSync('src/index.ts', 'utf8')))
