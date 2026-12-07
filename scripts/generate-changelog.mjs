#!/usr/bin/env node
/**
 * 从 CHANGELOG.md 提取对应版本（## v<version>）的章节作为 GitHub Release Notes。
 *
 * 若 CHANGELOG.md 不存在或未找到对应版本章节，直接报错退出，防止漏写/未审核 changelog 就发版。
 * 同时会自动查找上个发布 tag（兼容旧版 `app-vX.Y.Z` 与新版 `vX.Y.Z`），在末尾补齐 Full Changelog 对比链接。
 *
 * Usage:
 *   node scripts/generate-changelog.mjs
 *   node scripts/generate-changelog.mjs --check-version --version 0.2.0 --output release-notes.md
 */
import { execFileSync } from 'node:child_process'
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const repoRoot = join(dirname(fileURLToPath(import.meta.url)), '..')
const TAG_RE = /^(?:app-)?v(\d+)\.(\d+)\.(\d+)$/

function die(msg) {
  console.error(`[generate-changelog] ERROR: ${msg}`)
  process.exit(1)
}

function parseArgs(argv) {
  const args = {
    file: join(repoRoot, 'CHANGELOG.md'),
    repo: process.env.GITHUB_REPOSITORY || 'SSShooter/ebook-to-mindmap',
  }
  for (let i = 0; i < argv.length; i++) {
    switch (argv[i]) {
      case '--version':
        args.version = argv[++i]
        break
      case '--file':
        args.file = resolve(repoRoot, argv[++i])
        break
      case '--repo':
        args.repo = argv[++i]
        break
      case '--output':
        args.output = resolve(repoRoot, argv[++i])
        break
      case '--check-version':
        args.checkVersion = true
        break
      default:
        die(`Unknown option: ${argv[i]}`)
    }
  }
  return args
}

function getTauriVersion() {
  const conf = JSON.parse(
    readFileSync(join(repoRoot, 'src-tauri/tauri.conf.json'), 'utf8'),
  )
  if (!/^\d+\.\d+\.\d+$/.test(conf.version)) {
    die(`Invalid version in src-tauri/tauri.conf.json: ${conf.version}`)
  }
  return conf.version
}

function getCargoVersion() {
  const toml = readFileSync(join(repoRoot, 'src-tauri/Cargo.toml'), 'utf8')
  const match = toml.match(/^version\s*=\s*"(\d+\.\d+\.\d+)"/m)
  if (!match) {
    die('Cannot find package version in src-tauri/Cargo.toml')
  }
  return match[1]
}

/** 从 CHANGELOG.md 提取 "## v<version>" 到下一个 "## " 之间的章节文本 */
function extractChangelogSection(filePath, version) {
  if (!existsSync(filePath)) {
    die(`找不到 CHANGELOG 文件：${filePath}`)
  }
  const markdown = readFileSync(filePath, 'utf8')
  const lines = markdown.split(/\r?\n/)
  const headingRe = new RegExp(`^##\\s+v${version.replace(/\./g, '\\.')}(\\s|$)`)
  const start = lines.findIndex((l) => headingRe.test(l.trim()))
  if (start === -1) {
    die(`CHANGELOG 里找不到 "## v${version}" 章节（请先更新 CHANGELOG.md 并核对版本号）`)
  }

  let end = lines.length
  for (let i = start + 1; i < lines.length; i++) {
    if (lines[i].startsWith('## ')) {
      end = i
      break
    }
  }
  const body = lines.slice(start, end).join('\n').trim()
  if (!body) {
    die(`CHANGELOG 中 v${version} 章节内容为空`)
  }
  return body
}

function compareSemver(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return 0
}

/** 找到 HEAD 可达的、且版本号不等于目标版本的最新 tag（同时兼容 v* 与 app-v*） */
function findPreviousTag(targetVersion) {
  const raw = execFileSync('git', ['tag', '--merged', 'HEAD'], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
  if (!raw) return null

  const candidates = raw
    .split(/\r?\n/)
    .map((name) => name.trim())
    .map((name) => {
      const m = name.match(TAG_RE)
      if (!m) return null
      const ver = `${m[1]}.${m[2]}.${m[3]}`
      if (ver === targetVersion) return null
      return {
        name,
        parts: [Number(m[1]), Number(m[2]), Number(m[3])],
      }
    })
    .filter(Boolean)

  if (candidates.length === 0) return null
  candidates.sort((a, b) => compareSemver(b.parts, a.parts))
  return candidates[0].name
}

function main() {
  const args = parseArgs(process.argv.slice(2))
  const tauriVersion = getTauriVersion()

  if (args.checkVersion) {
    const cargoVersion = getCargoVersion()
    if (tauriVersion !== cargoVersion) {
      die(
        `Version mismatch: src-tauri/tauri.conf.json (${tauriVersion}) !== src-tauri/Cargo.toml (${cargoVersion})`,
      )
    }
  }

  const version = args.version || tauriVersion
  const section = extractChangelogSection(args.file, version)
  const prevTag = findPreviousTag(version)
  const compareLine =
    prevTag && args.repo && !section.includes('Full Changelog')
      ? `\n\n**Full Changelog**: https://github.com/${args.repo}/compare/${prevTag}...v${version}`
      : ''
  const markdown = `${section}${compareLine}\n`

  if (args.output) {
    writeFileSync(args.output, markdown, 'utf8')
    console.error(`[generate-changelog] Wrote CHANGELOG (## v${version}) to ${args.output}`)
  } else {
    process.stdout.write(markdown)
  }
}

main()
