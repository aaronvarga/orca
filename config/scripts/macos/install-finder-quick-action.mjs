#!/usr/bin/env node
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { access, mkdir, readFile, writeFile } from 'node:fs/promises'
import { constants } from 'node:fs'
import { homedir } from 'node:os'
import { join, resolve } from 'node:path'
import { parseArgs } from 'node:util'
import { randomUUID } from 'node:crypto'

if (process.platform !== 'darwin') {
  throw new Error('Finder Quick Actions require macOS.')
}
const { values } = parseArgs({ options: { cli: { type: 'string' }, app: { type: 'string' } } })
if (!values.cli || !values.app) {
  throw new Error(
    'Usage: node config/scripts/macos/install-finder-quick-action.mjs --cli <Orca CLI> --app <Orca.app>'
  )
}
const cli = resolve(values.cli)
const app = resolve(values.app)
await access(cli, constants.X_OK)
await access(join(app, 'Contents', 'Info.plist'))
const quote = (value) => `'${value.replaceAll("'", "'\\''")}'`
const probe = 'spaces \' " $HOME $(printf substituted) `printf replaced`\n'
assert.equal(
  execFileSync('/bin/bash', ['-c', `printf '%s' ${quote(probe)}`], { encoding: 'utf8' }),
  probe
)

const command = `set -euo pipefail
unset ORCA_CLI_COMMAND ORCA_CLI_HANDOFF
for folder in "$@"; do
  ${quote(cli)} open --folder "$folder"
done
/usr/bin/open -a ${quote(app)}
`
const identifier = 'com.stablyai.orca.finder.open-folder'
const directory = join(homedir(), 'Library', 'Services', 'Open in Orca.workflow', 'Contents')
const plist = (value) =>
  execFileSync('/usr/bin/plutil', ['-convert', 'xml1', '-o', '-', '-'], {
    input: JSON.stringify(value)
  })
try {
  const existing = JSON.parse(
    execFileSync('/usr/bin/plutil', ['-convert', 'json', '-o', '-', '-'], {
      input: await readFile(join(directory, 'Info.plist'))
    })
  )
  if (existing.CFBundleIdentifier !== identifier) {
    throw new Error('An unrelated Open in Orca service already exists; it was not overwritten.')
  }
} catch (error) {
  if (error.code !== 'ENOENT') {
    throw error
  }
}
await mkdir(directory, { recursive: true })
await writeFile(
  join(directory, 'Info.plist'),
  plist({
    CFBundleIdentifier: identifier,
    NSServices: [
      {
        NSMenuItem: { default: 'Open in Orca' },
        NSMessage: 'runWorkflowAsService',
        NSRequiredContext: { NSApplicationIdentifier: 'com.apple.finder' },
        NSSendFileTypes: ['public.folder'],
        NSIconName: 'NSActionTemplate'
      }
    ]
  })
)
await writeFile(
  join(directory, 'document.wflow'),
  plist({
    AMDocumentVersion: '2',
    AMApplicationVersion: '2.10',
    actions: [
      {
        action: {
          AMAccepts: { Container: 'List', Optional: false, Types: ['com.apple.cocoa.string'] },
          AMProvides: { Container: 'List', Types: ['com.apple.cocoa.string'] },
          AMActionVersion: '2.0.3',
          AMApplication: ['Automator'],
          ActionBundlePath: '/System/Library/Automator/Run Shell Script.action',
          ActionName: 'Run Shell Script',
          ActionParameters: {
            COMMAND_STRING: command,
            CheckedForUserDefaultShell: true,
            inputMethod: 1,
            shell: '/bin/bash',
            source: ''
          },
          BundleIdentifier: 'com.apple.RunShellScript',
          'Class Name': 'RunShellScriptAction',
          UUID: randomUUID(),
          InputUUID: randomUUID(),
          OutputUUID: randomUUID()
        }
      }
    ],
    connectors: {},
    workflowMetaData: {
      applicationBundleID: 'com.apple.finder',
      applicationPath: '/System/Library/CoreServices/Finder.app',
      serviceApplicationBundleID: 'com.apple.finder',
      serviceApplicationPath: '/System/Library/CoreServices/Finder.app',
      inputTypeIdentifier: 'com.apple.Automator.fileSystemObject.folder',
      outputTypeIdentifier: 'com.apple.Automator.nothing',
      serviceInputTypeIdentifier: 'com.apple.Automator.fileSystemObject.folder',
      serviceOutputTypeIdentifier: 'com.apple.Automator.nothing',
      processesInput: false,
      serviceProcessesInput: false,
      presentationMode: 15,
      useAutomaticInputType: false,
      workflowTypeIdentifier: 'com.apple.Automator.servicesMenu'
    }
  })
)
execFileSync('/System/Library/CoreServices/pbs', ['-update'], { timeout: 10_000 })
console.log('Installed Open in Orca in Finder’s Quick Actions / Services menu.')
