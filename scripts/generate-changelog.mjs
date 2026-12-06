#!/usr/bin/env node
/**
 * 从上个发布 tag 至今的 git log 自动生成 GitHub Release Notes（Markdown）。
 *
 * 兼容旧版 `app-vX.Y.Z` tag 与新版 `vX.Y.Z` tag，自动跳过 merge commit 与纯版本号提交，
 * 按 Conventional Commits 分类输出。
 *
 * Usage:
 *   node scripts/generate-changelog.mjs
 *   node scripts/generate-changelog.mjs --version 0.1.4 --output release-notes.md
 *   node scripts/generate-changelog.mjs --from app-v0.1.3 --repo SSShooter/ebook-to-mindmap
 */
import { execFileSync } from 'node:child_process'
import { readFileSync, writeFileSync } from 'node:fs'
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
    repo: process.env.GITHUB_REPOSITORY || 'SSShooter/ebook-to-mindmap',
  }
  for (let i = 0; i < argv.length; i++) {
    switch (argv[i]) {
      case '--version':
        args.version = argv[++i]
        break
      case '--from':
        args.from = argv[++i]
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

function git(args) {
  return execFileSync('git', args, {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'],
  }).trim()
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

function compareSemver(a, b) {
  for (let i = 0; i < 3; i++) {
    if (a[i] !== b[i]) return a[i] - b[i]
  }
  return 0
}

/** 找到 HEAD 可达的、且版本号不等于目标版本的最新 tag（同时兼容 v* 与 app-v*） */
function findPreviousTag(targetVersion) {
  const raw = git(['tag', '--merged', 'HEAD'])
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

const RELEASE_NOISE_RE =
  /^(?:chore\((?:release|build)\):\s*(?:bump|release)|release:|v?\d+\.\d+\.\d+$)/i

const CONVENTIONAL_RE = /^([a-z]+)(?:\(([^)]+)\))?(!)?:\s*(.+)$/i

const SECTIONS = [
  { key: 'feat', title: '### ✨ Features', types: new Set(['feat']) },
  { key: 'fix', title: '### 🐞 Bug Fixes', types: new Set(['fix']) },
  {
    key: 'improve',
    title: '### 🔧 Improvements',
    types: new Set(['perf', 'refactor', 'style', 'docs']),
  },
  { key: 'other', title: '### 📦 Other Changes', types: null },
]

function getCommits(prevTag) {
  const range = prevTag ? `${prevTag}..HEAD` : 'HEAD'
  const raw = git([
    'log',
    '--no-merges',
    '--format=%H%x1f%h%x1f%s',
    range,
  ])
  if (!raw) return []

  return raw
    .split(/\r?\n/)
    .filter(Boolean)
    .map((line) => {
      const [hash, shortHash, subject] = line.split('\x1f')
      return { hash, shortHash, subject: subject.trim() }
    })
    .filter((c) => !RELEASE_NOISE_RE.test(c.subject))
}

function formatCommit(commit) {
  const m = commit.subject.match(CONVENTIONAL_RE)
  if (m) {
    const [, type, scope, breaking, description] = m
    const prefix = breaking ? '**BREAKING** ' : ''
    const scopeText = scope ? `**${scope}**: ` : ''
    return {
      type: type.toLowerCase(),
      line: `- ${prefix}${scopeText}${description} (\`${commit.shortHash}\`)`,
    }
  }
  return {
    type: 'other',
    line: `- ${commit.subject} (\`${commit.shortHash}\`)`,
  }
}

function buildMarkdown({ version, prevTag, commits, repo }) {
  const buckets = new Map(SECTIONS.map((s) => [s.key, []]))

  for (const commit of commits) {
    const { type, line } = formatCommit(commit)
    const section =
      SECTIONS.find((s) => s.types && s.types.has(type)) ||
      SECTIONS[SECTIONS.length - 1]
    buckets.get(section.key).push(line)
  }

  const parts = []
  for (const section of SECTIONS) {
    const items = buckets.get(section.key)
    if (items.length > 0) {
      parts.push(`${section.title}\n\n${items.join('\n')}`)
    }
  }

  if (parts.length === 0) {
    parts.push(
      prevTag
        ? `No notable changes since \`${prevTag}\`.`
        : 'Initial release.',
    )
  }

  if (prevTag && repo) {
    parts.push(
      `**Full Changelog**: https://github.com/${repo}/compare/${prevTag}...v${version}`,
    )
  }

  return parts.join('\n\n') + '\n'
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
  const prevTag = args.from ?? findPreviousTag(version)
  const commits = getCommits(prevTag)
  const markdown = buildMarkdown({
    version,
    prevTag,
    commits,
    repo: args.repo,
  })

  if (args.output) {
    writeFileSync(args.output, markdown, 'utf8')
    console.error(
      `[generate-changelog] Wrote ${commits.length} commits (${prevTag ?? 'root'}..HEAD) to ${args.output}`,
    )
  } else {
    process.stdout.write(markdown)
  }
}

main()
