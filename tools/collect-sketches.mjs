#!/usr/bin/env node
// Collects the student sketches from every GitHub fork of this repo into sketches/.
// No pull requests, no remotes, no branches: each fork's branch is fetched into a hidden
// ref (refs/forks/<owner>) and only its sketch folders are copied into the working tree.
//
//   npm run collect                          fetch all forks, copy their sketches, write forks.json
//   npm run collect -- --dry-run             only report, change nothing in the working tree
//   npm run collect -- --only alice,bob      only (re)collect these fork owners
//   npm run collect -- --skip carol          leave these fork owners untouched
//
// A fork that changed packages/ (the engine) is rejected; the folders a student added are copied,
// renamed to <firstname>_<number>, with unused files removed and sounds converted to mp3 (needs ffmpeg).
// COLLECT_RULES below lists everything collecting changes; it is printed with the report.
// If two forks end up with the same folder name, both get "-<owner>" appended.
//
// forks.json records the commit each fork was collected at and which folders came from it.
// Notes are only printed, not saved. Re-running replaces those folders with a fresh copy,
// so local edits to them are lost.

import { execFileSync } from "node:child_process"
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, rmdirSync, cpSync, writeFileSync, statSync } from "node:fs"
import { tmpdir } from "node:os"
import { dirname, join, relative } from "node:path"

const MANIFEST = "forks.json"

// ---------- arguments ----------

const args = process.argv.slice(2)
const flag = name => args.includes(name)
const option = name => {
	const i = args.indexOf(name)
	return i >= 0 ? args[i + 1] : undefined
}
const list = name => (option(name) ?? "").split(",").map(s => s.trim().toLowerCase()).filter(Boolean)

const dryRun = flag("--dry-run")
const only = list("--only")
const skip = list("--skip")

// ---------- rules ----------
// Everything about a fork is read through a `src` object (see gitSource below).
// src is one fork, compared with the commit it last shared with this repo (the merge base):
//   changes: [{ status: "A" | "M" | "D", path, added?, removed? }]   files changed since the merge base
//   readHead(path), readBase(path): Promise<string | undefined>      file text in the fork / at the merge base
//   whitespaceOnly(path): Promise<boolean>                           the change to path is only whitespace / line endings
//   existedBefore(folder): Promise<boolean>                          sketches/<folder> existed at the merge base
//   listHead(dir): Promise<{ path, size }[]>                         all files below dir in the fork
//   existsUpstream(path): Promise<boolean>                           path exists in the upstream repo now
//   matchesUpstream(path): Promise<boolean>                          path in the fork equals the upstream repo now,
//                                                                    ignoring whitespace (an adopted engine change)

const ENGINE_DIRS = ["packages/"]
// Forks that are not student projects: never collected, not listed.
const IGNORED_FORKS = ["TeoGrajqevci", "anyuser"].map(o => o.toLowerCase())
// Files of this size or more get a warning: they slow down loading the sequence.
const BIG_FILE = 5 * 1024 * 1024
// Folders named sample… or test… without an author of their own are leftovers or experiments: not collected.
const isPlaceholder = name => /^(sample|test)/i.test(name)

const isEngine = path => ENGINE_DIRS.some(d => path.startsWith(d))
const isIgnoredFork = owner => IGNORED_FORKS.includes(owner.toLowerCase())

// The folder name a sketch is collected as, whatever it is called in the fork: the author's first name
// (lowercase, no accents) and the number. "Firstname Lastname", "0" -> "firstname_0".
// Undefined while author or content is not set.
function expectedName(info) {
	if (!info || !["0", "1", "2", "3"].includes(info.content) || placeholderAuthor(info.author))
		return undefined
	const first = info.author.trim().split(/\s+/)[0]
	const name = first.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, "")
	return name ? `${name}_${info.content}` : undefined
}

// "author" left as in the sample: "Sample", "Your Name" or empty.
const placeholderAuthor = author => !author || author === "Sample" || author === "Your Name"

// The author a sketch is collected under: its "author", or while that is still the sample's,
// the first word of its folder name ("Achille-0" -> "Achille"). Undefined for sample… / test… folders.
function authorOf(seq, folder) {
	if (!placeholderAuthor(seq?.author))
		return seq.author
	if (isPlaceholder(folder))
		return undefined
	return folder.match(/^\p{L}+/u)?.[0]
}

// What collecting changes without a note per folder: listed once with the report.
const COLLECT_RULES = [
	"Sketch folders are named after the first name in \"author\" and the \"content\" number (e.g. filipe_0), whatever their name in the fork.",
	"A sketch whose \"author\" is still \"Sample\" gets the first word of its folder name as author (Achille-0 -> Achille).",
	"A sketch with \"disabled\": true is enabled if its author has no enabled sketch with the same number.",
	"Folders without a \"sequence\" in package.json are kept under their own name (lowercase) as references (assets, shared code), not played.",
	"Changes to folders that were already there (the samples) are skipped, unless the student set their own \"author\" in one: then it is collected as their sketch.",
	"Files no sketch uses are left out, and used sounds (wav, aiff, flac) are converted to mp3.",
]

// "sample-sequence-0 copy" -> "sample-sequence-0-copy", "léana-0" -> "leana-0": safe in urls and on every OS.
const safeName = name =>
	name.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9_.-]+/g, "-").replace(/^-+|-+$/g, "")

// Rewrites paths to a renamed folder of the same fork ("../<from>/…", "…/sketches/<from>/…",
// also URL-encoded) to its new name. renames: { from: to }.
const TEXT_FILE = /\.(m?js|ts|html|css)$/
function updatePaths(text, renames) {
	const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
	for (const [from, to] of Object.entries(renames)) {
		if (from === to)
			continue
		for (const v of new Set([from, encodeURI(from)]))
			text = text.replace(new RegExp(`(\\.\\./|sketches/)${esc(v)}(?=[/"'\`)?#]|$)`, "gm"), `$1${to}`)
	}
	return text
}

// Note levels:
//   error: the sketch or fork cannot be used as it is
//   warn:  worth a look (also used for files collecting removes or converts)
//   info:  for the record
const note = (level, text) => ({ level, text })

function normalize(path) {
	const out = []
	for (const part of path.split("/")) {
		if (part === "" || part === ".")
			continue
		if (part === "..")
			out.pop()
		else
			out.push(part)
	}
	return out.join("/")
}

function parseJson(text) {
	if (text === undefined)
		return undefined
	try {
		return JSON.parse(text)
	} catch {
		return null // exists but is not valid JSON
	}
}

// Fork level: is the engine untouched, and which sketch folders are the student's?
// previousSketches: { folder: target } collected from this fork before (forks.json): those count as theirs.
async function analyseFork(src, previousSketches = {}) {
	const notes = []
	const engineChanges = []

	for (const c of src.changes.filter(c => isEngine(c.path))) {
		if (c.status === "M" && await src.whitespaceOnly(c.path))
			notes.push(note("info", `whitespace-only change in ${c.path} (ignored)`))
		else if (await src.matchesUpstream(c.path))
			notes.push(note("info", `change in ${c.path} is already upstream (ignored)`))
		else
			engineChanges.push({ status: c.status, path: c.path, added: c.added, removed: c.removed })
	}
	if (engineChanges.length)
		return { status: "rejected", engineChanges, folders: [], notes }

	// Only folders the student added count. Changes to folders that were already there (the samples)
	// are skipped silently, unless the folder was collected from this fork before; checkFork may
	// still take a skipped folder in which the student set their own "author".
	const folders = new Set()
	const skipped = new Set()
	for (const c of src.changes) {
		const parts = c.path.split("/")
		if (parts[0] !== "sketches" || parts.length < 3 || c.status === "D")
			continue
		const folder = parts[1]
		if (folders.has(folder) || skipped.has(folder))
			continue
		if (!(folder in previousSketches) && await src.existedBefore(folder))
			skipped.add(folder)
		else
			folders.add(folder)
	}

	const other = src.changes.filter(c => !c.path.startsWith("sketches/") && !isEngine(c.path))
	if (other.length)
		notes.push(note("info", `ignored: ${other.map(c => c.path).join(", ")}`))
	if (other.some(c => c.path === "package.json")) {
		const deps = p => Object.keys({ ...p?.dependencies, ...p?.devDependencies })
		const before = deps(parseJson(await src.readBase("package.json")))
		const added = deps(parseJson(await src.readHead("package.json"))).filter(d => !before.includes(d))
		if (added.length)
			notes.push(note("error", `${added.join(", ")} installed in the root folder: install it in your sketch folder`))
	}

	return { status: folders.size ? "ok" : "no-sketch", engineChanges, folders: [...folders].sort(), skipped: [...skipped].sort(), notes }
}

// A whole fork: the engine check, then every folder with the name it is collected as and its checks.
// Folders without a "sequence" in package.json are references (assets, code other sketches load):
// kept under their own name, lowercase, and not checked as sketches (reference: true).
async function checkFork(src, previousSketches = {}) {
	const fork = await analyseFork(src, previousSketches)
	const renames = {}
	const used = new Set()
	const folders = []
	const references = new Set()
	for (const folder of fork.folders) {
		const pkg = parseJson(await src.readHead(`sketches/${folder}/package.json`))
		const seq = pkg?.sequence
		let name = expectedName(seq && { content: String(seq.content), author: authorOf(seq, folder) }) ?? safeName(folder).toLowerCase()
		if (isPlaceholder(name)) {
			if (seq)
				fork.notes.push(note("warn", `sketches/${folder}/ is ignored: set "author" and "content" in its package.json`))
			else
				fork.notes.push(note("info", `sketches/${folder}/ is ignored (named sample… / test…)`))
			continue
		}
		if (!seq && pkg !== null)
			references.add(folder)
		folders.push(folder)
		if (used.has(name)) { // two sketches with the same author and number
			let i = 2
			while (used.has(`${name}-${i}`))
				i++
			name = `${name}-${i}`
		}
		used.add(name)
		renames[folder] = name
	}
	// A sample the student turned into their own sketch (its "author" changed to theirs) is collected
	// like their other sketches, unless they already have one under that name.
	for (const folder of fork.skipped ?? []) {
		const seq = parseJson(await src.readHead(`sketches/${folder}/package.json`))?.sequence
		const name = expectedName(seq && { content: String(seq.content), author: seq.author })
		const before = parseJson(await src.readBase(`sketches/${folder}/package.json`))?.sequence
		if (!name || used.has(name) || before?.author === seq.author)
			continue
		used.add(name)
		renames[folder] = name
		folders.push(folder)
	}

	// Which files the copies keep and which sounds become mp3.
	const usage = await findUsage(src, folders, references)
	const sketches = []
	for (const folder of folders) {
		const { unused, toMp3 } = usage.byFolder[folder]
		const skip = new Set([...unused, ...toMp3])
		const s = references.has(folder)
			? { folder, target: renames[folder], reference: true, notes: [] }
			: { folder, target: renames[folder], ...await checkSketch(src, folder, renames, skip) }
		if (s.info && placeholderAuthor(s.info.author) && authorOf(s.info, folder)) {
			s.setAuthor = s.info.author = authorOf(s.info, folder)
			s.notes = s.notes.filter(n => !n.text.startsWith('"author" is'))
		}
		if (s.reference)
			s.notes.push(...bigFiles((await src.listHead(`sketches/${folder}/`)).filter(f => !skip.has(f.path.slice(`sketches/${folder}/`.length))), `sketches/${folder}`))
		if (s.reference && unused.length && unused.length === (await src.listHead(`sketches/${folder}/`)).filter(f => !f.path.includes("/node_modules/")).length) {
			s.leftOut = true // a reference no sketch uses is not copied at all
			s.notes.push(note("warn", "not used by any sketch, left out"))
		}
		else if (unused.length)
			s.notes.push(note("warn", `unused, left out: ${unused.join(", ")}`))
		if (toMp3.length)
			s.notes.push(note("warn", `converted to mp3: ${toMp3.join(", ")}`))
		s.unused = unused
		s.toMp3 = toMp3
		sketches.push(s)
	}

	// A disabled sketch is enabled in the copy (enable: true) when it has an author and the fork has
	// no enabled sketch with the same number.
	const playable = s => s.info && expectedName(s.info) && !s.notes.some(n => n.level === "error")
	for (const content of ["0", "1", "2", "3"]) {
		const same = sketches.filter(s => playable(s) && s.info.content === content)
		if (same.some(s => !s.info.disabled))
			continue
		for (const s of same) {
			s.enable = true
			s.info.disabled = false
		}
	}

	const status = fork.status === "ok" && !sketches.some(s => !s.reference) ? "no-sketch" : fork.status
	return { ...fork, status, folders, sketches, dynamicSounds: usage.dynamic }
}

const mb = size => size < 1024 * 1024 ? `${Math.ceil(size / 1024)} KB` : `${(size / 1024 / 1024).toFixed(1)} MB`

// A warning for each file of BIG_FILE or more (files: from src.listHead, below dir).
function bigFiles(files, dir) {
	return files
		.filter(f => f.size >= BIG_FILE && !f.path.includes("/node_modules/"))
		.map(f => note("warn", `${f.path.slice(dir.length + 1)} is large (${mb(f.size)})`))
}

// ---------- used files ----------
// A copy keeps only the files its sketches use; used sounds become mp3.
// Starting from each sketch's index.html and package.json, a file is used when a used text file names it:
//   by file name ("assets/loop.wav", "../other/loop.wav?url"),
//   by name without extension, in quotes or after a slash (imports like "../other/bezier", name lists),
//   through a template string (`assets/blop${i}.wav`), or by its extension alone ("blop" + i + ".wav").
// When in doubt a file counts as used: better to keep an unused file than to remove a used one.

// Text files that can name other files.
const SOURCE_FILE = /\.(m?[jt]sx?|html|css|json|glsl|frag|vert|svg|txt)$/i
// Sounds converted to mp3 in the copy.
const TO_MP3 = /\.(wav|aiff?|flac)$/i
const ENTRIES = ["index.html", "package.json"]
const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")
const basename = path => path.slice(path.lastIndexOf("/") + 1)

// Template strings with ${…} as patterns for the paths they can produce.
function templatePatterns(text) {
	const out = []
	for (const m of text.matchAll(/`([^`]*?\$\{[^`]*?)`/g)) {
		const parts = m[1].replace(/^(\.{0,2}\/)+/, "").split(/\$\{[^}]*\}/)
		if (parts.some(p => p.includes("\n")))
			continue
		out.push(new RegExp(`(^|/)${parts.map(esc).join("[^\n]*")}$`))
	}
	return out
}

// How text names file g: "name" (its file name appears as is), "dynamic" (any other way), or undefined.
function names(text, patterns, extensions, g) {
	const name = basename(g.path)
	if (text.includes(name) || text.includes(encodeURI(name)))
		return "name"
	const dot = name.lastIndexOf(".")
	const stem = dot > 0 ? name.slice(0, dot) : name
	if (new RegExp(`(^|["'\`/])${esc(stem)}(?=["'\`?#]|$)`, "m").test(text))
		return "dynamic"
	if (patterns.some(p => p.test(g.path)))
		return "dynamic"
	if (dot > 0 && extensions.has(name.slice(dot + 1).toLowerCase()))
		return "dynamic"
}

// folders: the fork's collected folders; references: those of them that are not sketches.
// Returns byFolder: { folder: { unused: [rel], toMp3: [rel] } }, and dynamic: { source path: [sound paths] },
// the sounds a file names without their file name, where relinkSounds has to rewrite the extension.
async function findUsage(src, folders, references) {
	const files = []
	for (const folder of folders)
		for (const f of await src.listHead(`sketches/${folder}/`))
			if (!f.path.includes("/node_modules/"))
				files.push({ ...f, folder, rel: f.path.slice(`sketches/${folder}/`.length) })

	const used = new Set()
	const dynamic = {}
	const queue = files.filter(f => !references.has(f.folder) && ENTRIES.includes(f.rel))
	while (queue.length) {
		const f = queue.pop()
		if (used.has(f.path))
			continue
		used.add(f.path)
		if (!SOURCE_FILE.test(f.path))
			continue
		const text = await src.readHead(f.path) ?? ""
		const patterns = templatePatterns(text)
		const extensions = new Set([...text.matchAll(/["'`]\.(\w+)["'`?]/g)].map(m => m[1].toLowerCase()))
		for (const g of files) {
			if (g === f || (used.has(g.path) && !TO_MP3.test(g.path)))
				continue
			const how = names(text, patterns, extensions, g)
			if (!how)
				continue
			if (how === "dynamic" && TO_MP3.test(g.path))
				(dynamic[f.path] ??= []).push(g.path)
			queue.push(g)
		}
	}

	const byFolder = Object.fromEntries(folders.map(f => [f, { unused: [], toMp3: [] }]))
	for (const f of files) {
		if (!used.has(f.path))
			byFolder[f.folder].unused.push(f.rel)
		else if (TO_MP3.test(f.path))
			byFolder[f.folder].toMp3.push(f.rel)
	}
	return { byFolder, dynamic }
}

// The name a sound gets in the copy: "assets/loop.wav" -> "assets/loop.mp3".
const mp3Name = path => path.replace(TO_MP3, ".mp3")

// text with the converted sounds renamed to .mp3. converted: their paths in the fork;
// dynamic: those this text names without their file name (from findUsage).
function relinkSounds(text, converted, dynamic = []) {
	for (const path of converted) {
		const name = basename(path)
		for (const v of new Set([name, encodeURI(name)]))
			text = text.replace(new RegExp(`(^|[^\\w.-])${esc(v)}`, "gm"), `$1${mp3Name(v)}`)
	}
	for (const ext of new Set(dynamic.map(p => p.slice(p.lastIndexOf(".")))))
		text = text.replace(new RegExp(`${esc(ext)}(?=["'\`?#])`, "g"), ".mp3")
	return text
}

// Sketch level: will this folder play in the sequence?
// renames: { folder: target } for all folders of this fork, to check paths between them.
// skip: paths (relative to the folder) that collecting removes or converts: not checked.
async function checkSketch(src, folder, renames = {}, skip = new Set()) {
	const dir = `sketches/${folder}`
	const notes = []
	const files = (await src.listHead(`${dir}/`)).filter(f => !skip.has(f.path.slice(dir.length + 1)))
	const rel = path => path.slice(dir.length + 1)

	if (!files.some(f => f.path === `${dir}/index.html`))
		notes.push(note("error", "no index.html"))

	let info
	const pkg = parseJson(await src.readHead(`${dir}/package.json`))
	if (pkg === undefined)
		notes.push(note("warn", "no package.json"))
	else if (pkg === null)
		notes.push(note("error", "package.json is invalid JSON"))
	else {
		const seq = pkg.sequence
		if (!seq)
			notes.push(note("warn", "no \"sequence\" in package.json"))
		else {
			info = { content: String(seq.content), author: seq.author ?? "", disabled: seq.disabled === true || seq.disabled === "true" }
			if (!["0", "1", "2", "3"].includes(info.content))
				notes.push(note("error", `"content" must be "0" to "3", not ${JSON.stringify(seq.content)}`))
			if (placeholderAuthor(seq.author))
				notes.push(note("warn", `"author" is ${JSON.stringify(seq.author)}`))
		}
		if (pkg.name)
			notes.push(note("warn", `remove "name" from package.json`))
		const deps = Object.keys({ ...pkg.dependencies, ...pkg.devDependencies })
			.filter(d => d !== "countdown-engine" && d !== "countdown-utils")
		if (deps.length)
			notes.push(note("info", `npm: ${deps.join(", ")}`))
	}

	if (files.some(f => f.path.includes("/node_modules/")))
		notes.push(note("warn", "node_modules committed"))
	notes.push(...bigFiles(files, dir))

	// Relative paths that leave the sketch folder and point to something that will not be there.
	for (const f of files) {
		if (!TEXT_FILE.test(f.path) || f.path.includes("/node_modules/"))
			continue
		const text = await src.readHead(f.path) ?? ""
		for (const m of text.matchAll(/["'`](\.\.\/[^"'`\s]*)["'`]/g)) {
			const target = normalize(`${dirname(f.path)}/${m[1]}`)
			let other = target.split("/")[1]
			try {
				other = decodeURI(other)
			} catch {}
			if (target.startsWith("sketches/") && other in renames) {
				if (renames[other] !== other)
					notes.push(note("info", `${rel(f.path)}: "${m[1]}" points to ${other}/, updated to ${renames[other]}/ when collected`))
				continue
			}
			if (target.startsWith(`${dir}/`))
				continue
			if (!await src.existsUpstream(target))
				notes.push(note("error", `${rel(f.path)}: "${m[1]}" is outside the sketch folder`))
		}
	}
	return { info, notes }
}

// ---------- git ----------

const root = execFileSync("git", ["rev-parse", "--show-toplevel"], { encoding: "utf8" }).trim()

// stderr is captured, not printed: a failing `git show` for a file a fork doesn't have is expected.
const git = (...a) => execFileSync("git", ["-c", "core.quotePath=false", ...a], { cwd: root, encoding: "utf8", maxBuffer: 1 << 30, stdio: ["ignore", "pipe", "pipe"] }).trim()
const gitOk = (...a) => {
	try {
		execFileSync("git", a, { cwd: root, stdio: "ignore" })
		return true
	} catch {
		return false
	}
}
const gitTry = (...a) => {
	try {
		return git(...a)
	} catch {
		return undefined
	}
}

function upstreamRepo() {
	const url = git("remote", "get-url", "origin")
	const m = url.match(/github\.com[:/]([^/]+)\/(.+?)(\.git)?$/)
	if (!m)
		throw new Error(`origin is not a GitHub url: ${url}`)
	return `${m[1]}/${m[2]}`
}

async function listForks(repo) {
	const headers = { Accept: "application/vnd.github+json" }
	if (process.env.GITHUB_TOKEN)
		headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`
	const forks = []
	for (let page = 1; ; page++) {
		const res = await fetch(`https://api.github.com/repos/${repo}/forks?per_page=100&page=${page}`, { headers })
		if (!res.ok)
			throw new Error(`GitHub API: ${res.status} ${await res.text()}`)
		const batch = await res.json()
		forks.push(...batch)
		if (batch.length < 100)
			break
	}
	return forks
		.map(f => ({ owner: f.owner.login, url: f.html_url, cloneUrl: f.clone_url, branch: f.default_branch }))
		.sort((a, b) => a.owner.localeCompare(b.owner, "en", { sensitivity: "base" }))
}

// The fork at `head`, compared with `base`, as the `src` object the rules read.
function gitSource(base, head) {
	const changes = []
	const parts = git("diff", "--name-status", "--no-renames", "-z", base, head).split("\0").filter(Boolean)
	for (let i = 0; i < parts.length; i += 2)
		changes.push({ status: parts[i], path: parts[i + 1] })
	const counts = {}
	for (const line of git("diff", "--numstat", "--no-renames", "-z", base, head).split("\0").filter(Boolean)) {
		const [added, removed, path] = line.split("\t")
		counts[path] = { added: Number(added) || 0, removed: Number(removed) || 0 }
	}
	for (const c of changes)
		Object.assign(c, counts[c.path])

	return {
		changes,
		readHead: async path => gitTry("show", `${head}:${path}`),
		readBase: async path => gitTry("show", `${base}:${path}`),
		whitespaceOnly: async path => gitOk("diff", "--quiet", "-w", "--ignore-blank-lines", "--ignore-cr-at-eol", base, head, "--", path),
		existedBefore: async folder => gitOk("cat-file", "-e", `${base}:sketches/${folder}`),
		existsUpstream: async path => gitOk("cat-file", "-e", `HEAD:${path.replace(/\/$/, "")}`),
		matchesUpstream: async path => gitOk("diff", "--quiet", "-w", "--ignore-blank-lines", "--ignore-cr-at-eol", "HEAD", head, "--", path),
		listHead: async dir => git("ls-tree", "-r", "-l", "--full-tree", head, "--", dir)
			.split("\n").filter(Boolean)
			.map(line => {
				const [meta, path] = line.split("\t")
				return { path, size: Number(meta.trim().split(/\s+/)[3]) || 0 }
			}),
	}
}

// ---------- analyse one fork ----------

async function analyse(fork, previous) {
	const entry = { owner: fork.owner, url: fork.url, branch: fork.branch, commit: null, status: "", sketches: {}, engineChanges: [], notes: [] }
	const ref = `refs/forks/${fork.owner}`
	try {
		git("fetch", "--quiet", "--no-tags", "--force", fork.cloneUrl, `+refs/heads/${fork.branch}:${ref}`)
	} catch (e) {
		const reason = String(e.stderr || e.message).trim().split("\n")[0]
		return { ...entry, status: "error", notes: [{ level: "error", text: `fetch failed: ${reason}` }] }
	}

	const head = git("rev-parse", ref)
	entry.commit = head
	entry.date = git("log", "-1", "--format=%cd", "--date=format:%Y-%m-%d %H:%M", head)

	const base = gitTry("merge-base", "HEAD", head)
	if (!base)
		return { ...entry, status: "error", notes: [{ level: "error", text: "no common history with this repo" }] }

	const src = gitSource(base, head)
	const r = await checkFork(src, previous?.sketches)
	return {
		...entry,
		status: r.status === "ok" ? "integrated" : r.status,
		engineChanges: r.engineChanges.map(c => `${c.status} ${c.path}${c.added !== undefined ? ` (+${c.added} -${c.removed})` : ""}`),
		notes: r.notes,
		checks: Object.fromEntries(r.sketches.map(s => [s.folder, s])),
		dynamicSounds: r.dynamicSounds,
	}
}

// ---------- copy ----------

// Copies sketches/<from> at commit to sketches/<to>. check (from checkFork): enable and setAuthor
// are applied to the copy's package.json.
function extract(commit, from, to, check = {}) {
	const tmp = mkdtempSync(join(tmpdir(), "collect-sketches-"))
	try {
		const tar = execFileSync("git", ["archive", "--format=tar", commit, `sketches/${from}`], { cwd: root, maxBuffer: 1 << 30 })
		execFileSync("tar", ["-x", "-C", tmp], { input: tar })
		const src = join(tmp, "sketches", from)
		rmSync(join(src, "node_modules"), { recursive: true, force: true })
		cpSync(src, join(root, "sketches", to), { recursive: true, filter: s => !s.endsWith(".DS_Store") })
		const pkg = join(root, "sketches", to, "package.json")
		if (check.enable)
			writeFileSync(pkg, readFileSync(pkg, "utf8").replace(/("disabled"\s*:\s*)(true|"true")/, "$1false"))
		if (check.setAuthor) {
			const text = readFileSync(pkg, "utf8")
			const author = JSON.stringify(check.setAuthor)
			writeFileSync(pkg, /"author"\s*:/.test(text)
				? text.replace(/("author"\s*:\s*)("[^"]*"|null)/, `$1${author}`)
				: text.replace(/("sequence"\s*:\s*\{)/, `$1\n\t\t"author": ${author},`))
		}
	} finally {
		rmSync(tmp, { recursive: true, force: true })
	}
}

// Paths in the copied files to a renamed folder of the same fork follow the rename.
function fixPaths(to, renames) {
	const dir = join(root, "sketches", to)
	for (const f of readdirSync(dir, { recursive: true })) {
		const path = join(dir, f)
		if (!TEXT_FILE.test(f) || !statSync(path).isFile())
			continue
		const text = readFileSync(path, "utf8")
		const updated = updatePaths(text, renames)
		if (updated !== text) {
			writeFileSync(path, updated)
			console.log(`  updated paths in sketches/${to}/${relative(dir, path)}`)
		}
	}
}

const hasFfmpeg = runs("ffmpeg", ["-version"])
function runs(cmd, a) {
	try {
		execFileSync(cmd, a, { stdio: "ignore" })
		return true
	} catch {
		return false
	}
}

// In the copies of fork r: removes unused files, converts used sounds to mp3 and updates the files
// naming them (findUsage decided which).
function slim(r) {
	const converted = [] // paths in the fork of the sounds now mp3
	for (const [from, to] of Object.entries(r.sketches)) {
		const check = r.checks?.[from]
		if (!check)
			continue
		const dir = join(root, "sketches", to)
		for (const rel of check.unused ?? []) {
			rmSync(join(dir, rel), { force: true })
			for (let d = dirname(join(dir, rel)); d.startsWith(dir + "/") && readdirSync(d).length === 0; d = dirname(d)) // folders left empty
				rmdirSync(d)
		}
		if (check.unused?.length)
			console.log(`  removed from sketches/${to}/ (unused): ${check.unused.join(", ")}`)
		for (const rel of check.toMp3 ?? []) {
			const input = join(dir, rel), output = join(dir, mp3Name(rel))
			if (!hasFfmpeg) {
				r.notes.push({ level: "warn", text: `ffmpeg not found: sketches/${to}/${rel} not converted to mp3` })
				continue
			}
			if (existsSync(output)) {
				r.notes.push({ level: "warn", text: `sketches/${to}/${mp3Name(rel)} exists already: ${rel} not converted` })
				continue
			}
			try {
				execFileSync("ffmpeg", ["-v", "error", "-y", "-i", input, "-vn", "-codec:a", "libmp3lame", "-q:a", "2", output], { stdio: ["ignore", "ignore", "pipe"] })
			} catch (e) {
				rmSync(output, { force: true })
				r.notes.push({ level: "warn", text: `sketches/${to}/${rel} could not be converted to mp3: ${String(e.stderr || e.message).trim().split("\n")[0]}` })
				continue
			}
			const before = statSync(input).size
			rmSync(input)
			converted.push(`sketches/${from}/${rel}`)
			console.log(`  \x1b[33mconverted sketches/${to}/${rel} to mp3 (${mb(before)} → ${mb(statSync(output).size)})\x1b[0m`)
		}
	}
	if (!converted.length)
		return
	// Rename the converted sounds in every text file of this fork's copies.
	for (const [from, to] of Object.entries(r.sketches)) {
		const dir = join(root, "sketches", to)
		if (!existsSync(dir))
			continue
		for (const f of readdirSync(dir, { recursive: true })) {
			const path = join(dir, f)
			if (!SOURCE_FILE.test(f) || !statSync(path).isFile())
				continue
			const dynamic = (r.dynamicSounds?.[`sketches/${from}/${f}`] ?? []).filter(p => converted.includes(p))
			const text = readFileSync(path, "utf8")
			const updated = relinkSounds(text, converted, dynamic)
			if (updated !== text) {
				writeFileSync(path, updated)
				console.log(`  \x1b[33mlinked mp3 sounds in sketches/${to}/${f}\x1b[0m`)
			}
		}
	}
}

// ---------- main ----------

const repo = upstreamRepo()
const manifestPath = join(root, MANIFEST)
const previous = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : { forks: [] }
previous.forks = previous.forks.filter(f => !isIgnoredFork(f.owner))
const previousByOwner = new Map(previous.forks.map(f => [f.owner.toLowerCase(), f]))

console.log(`Forks of ${repo}${dryRun ? " (dry run)" : ""}\n`)
const forks = (await listForks(repo)).filter(f => {
	const o = f.owner.toLowerCase()
	return !isIgnoredFork(o) && !skip.includes(o) && (only.length === 0 || only.includes(o))
})

const results = []
for (const fork of forks) {
	process.stdout.write(`  fetching ${fork.owner}...\x1b[K\r`)
	const prev = previousByOwner.get(fork.owner.toLowerCase())
	const r = await analyse(fork, prev)
	// A fork that could not be fetched keeps what was collected from it last time.
	results.push(r.status === "error" && prev ? { ...prev, engineChanges: [], notes: [...r.notes, { level: "info", text: "kept the previous version" }], keep: true } : r)
}
process.stdout.write("\x1b[K")

const refreshed = new Set(results.filter(r => !r.keep).map(r => r.owner.toLowerCase()))
const kept = previous.forks.filter(f => !refreshed.has(f.owner.toLowerCase()) && !results.some(r => r.keep && r.owner === f.owner))

// Folders collected from the forks fetched now are replaced; all other folders (the samples, forks
// kept as they are) are occupied: a copy never overwrites them.
const replaceable = new Set(previous.forks.filter(f => refreshed.has(f.owner.toLowerCase())).flatMap(f => Object.values(f.sketches ?? {})))
const occupied = new Set(readdirSync(join(root, "sketches")).filter(d => !replaceable.has(d) && statSync(join(root, "sketches", d)).isDirectory()))

// Names come from checkFork (per fork); only clashes between forks are solved here.
const nameCount = {}
for (const r of results)
	for (const s of Object.values(r.checks ?? {}))
		nameCount[s.target] = (nameCount[s.target] ?? 0) + 1
for (const r of results) {
	for (const s of Object.values(r.checks ?? {})) {
		if (s.leftOut)
			continue
		let to = s.target
		if (nameCount[to] > 1 || occupied.has(to))
			to = `${to}-${safeName(r.owner).toLowerCase()}`
		if (occupied.has(to)) {
			r.notes.push({ level: "error", text: `sketches/${s.folder}/ not copied: sketches/${to}/ already exists` })
			continue
		}
		occupied.add(to)
		r.sketches[s.folder] = to
	}
	if (r.status === "integrated" && !Object.keys(r.sketches).some(from => !r.checks?.[from]?.reference))
		r.status = "no-sketch"
}

if (!dryRun) {
	for (const dir of replaceable)
		rmSync(join(root, "sketches", dir), { recursive: true, force: true })
	for (const r of results)
		if (!r.keep)
			for (const [from, to] of Object.entries(r.sketches))
				extract(r.commit, from, to, r.checks?.[from])
	for (const r of results)
		if (!r.keep)
			for (const to of Object.values(r.sketches))
				fixPaths(to, r.sketches)
	for (const r of results)
		if (!r.keep)
			slim(r)
}

// ---------- report ----------

const color = { error: 31, warn: 33, info: 2 }
const mark = { integrated: "\x1b[32m✔\x1b[0m", rejected: "\x1b[31m✘\x1b[0m", "no-sketch": "\x1b[33m–\x1b[0m", error: "\x1b[31m!\x1b[0m" }
const byContent = {}
for (const r of results) {
	console.log(`${mark[r.status] ?? " "} ${r.owner}  ${r.commit?.slice(0, 7) ?? ""}  ${r.date ?? ""}  ${r.status.toUpperCase()}${r.keep ? " (kept)" : ""}`)
	for (const e of r.engineChanges)
		console.log(`    \x1b[31mengine: ${e}\x1b[0m`)
	for (const [from, to] of Object.entries(r.sketches)) {
		const check = r.checks?.[from]
		const info = check?.reference ? "  \x1b[2m(reference, not a sketch)\x1b[0m"
			: check?.info ? `  [${check.info.content}, ${check.info.author}${check.info.disabled ? ", disabled" : check.enable ? ", enabled" : ""}]` : ""
		console.log(`    sketches/${to}/${from !== to ? `  (was ${from})` : ""}${info}`)
		for (const n of check?.notes ?? [])
			console.log(`      \x1b[${color[n.level]}m${n.level === "info" ? "" : "! "}${n.text}\x1b[0m`)
		if (check?.info && !check.info.disabled)
			(byContent[check.info.content] ??= []).push(to)
	}
	for (const n of r.notes)
		console.log(`    \x1b[${color[n.level] ?? 2}m${n.text ?? n}\x1b[0m`)
	if (r.status === "rejected")
		console.log(`    \x1b[2mdetails: git diff $(git merge-base HEAD ${r.commit.slice(0, 7)}) ${r.commit.slice(0, 7)} -- packages/\x1b[0m`)
}
console.log(`\nEnabled sketches per number: ${["3", "2", "1", "0"].map(n => `${n}: ${byContent[n]?.length ?? 0}`).join("  ")}`)
console.log(`\x1b[2m${COLLECT_RULES.map(t => `- ${t}`).join("\n")}\x1b[0m`)

// ---------- summary: which forks worked ----------

// Why a collected sketch will not play in the sequence, or undefined if it plays.
const problem = check => {
	if (!check)
		return undefined // kept from last time, not checked again
	const error = check.notes.find(n => n.level === "error")
	if (error)
		return error.text
	if (!check.info)
		return "no \"sequence\" in package.json"
	if (check.info.disabled)
		return "disabled"
	if (!["0", "1", "2", "3"].includes(check.info.content))
		return `"content" is ${JSON.stringify(check.info.content)}`
	return undefined
}
const forkReason = r => {
	if (r.status === "rejected")
		return `engine changed (${r.engineChanges.map(e => e.split(" ")[1]).join(", ")})`
	const n = r.notes.find(n => n.level === "error") ?? r.notes.find(n => n.level === "warn")
	if (r.status === "no-sketch")
		return n ? `no sketch: ${n.text ?? n}` : "no sketch"
	return n?.text ?? n ?? r.status
}

const worked = [], partly = [], failed = []
for (const r of results) {
	const sketches = Object.entries(r.sketches)
		.filter(([from]) => !r.checks?.[from]?.reference)
		.map(([from, to]) => ({ to, problem: problem(r.checks?.[from]) }))
	const forkErrors = r.notes.filter(n => n.level === "error").map(n => n.text ?? n)
	const keptNote = r.keep ? "  \x1b[2m(fetch failed, kept the previous version)\x1b[0m" : ""
	if (r.status !== "integrated" || sketches.every(s => s.problem))
		failed.push(`  ${r.owner}  ${sketches.length ? sketches.map(s => `${s.to} (${s.problem})`).join(", ") : forkReason(r)}`)
	else if (sketches.some(s => s.problem) || forkErrors.length)
		partly.push(`  ${r.owner}  ${[
			...sketches.map(s => s.problem ? `\x1b[31m✘ ${s.to} (${s.problem})\x1b[0m` : `\x1b[32m✔\x1b[0m ${s.to}`),
			...forkErrors.map(e => `\x1b[31m✘ ${e}\x1b[0m`),
		].join("  ")}${keptNote}`)
	else
		worked.push(`  ${r.owner}  ${sketches.map(s => s.to).join(" ")}${keptNote}`)
}
console.log(`\n\x1b[32mWorked (${worked.length}):\x1b[0m\n${worked.join("\n") || "  none"}`)
if (partly.length)
	console.log(`\x1b[33mPartly (${partly.length}):\x1b[0m\n${partly.join("\n")}`)
console.log(`\x1b[31mDidn't work (${failed.length}):\x1b[0m\n${failed.join("\n") || "  none"}\n`)

if (dryRun) {
	console.log("Dry run: nothing changed.")
} else {
	const strip = ({ checks, keep, notes, engineChanges, ...r }) => r
	const forksOut = [...kept, ...results].map(strip).sort((a, b) => a.owner.localeCompare(b.owner, "en", { sensitivity: "base" }))
	writeFileSync(manifestPath, JSON.stringify({ upstream: repo, forks: forksOut }, null, "\t") + "\n")
	console.log(`Wrote ${MANIFEST}. Next: npm install && npm run build, then check the sequence with npm run dev.`)
}
