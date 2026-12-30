import { execFileSync } from "node:child_process"
import fs from "node:fs"
import path from "node:path"

export function gitLog(file, ...options) {
  const rel = path.relative(process.cwd(), file).replaceAll(path.sep, "/")
  return execFileSync("git", ["--literal-pathspecs", "log", ...options, "--", rel], {
    shell: false,
    encoding: "utf8"
  })
}

// Reject links before reading pages or creating translations in the same tree.
export function walkMarkdown(dir) {
  if (!fs.lstatSync(dir).isDirectory()) throw new Error(`Expected a directory: ${dir}`)
  const files = []
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const file = path.join(dir, entry.name)
    if (entry.isSymbolicLink()) throw new Error(`Unexpected symlink: ${file}`)
    if (entry.isDirectory()) files.push(...walkMarkdown(file))
    else if (entry.isFile() && file.endsWith(".md")) files.push(file)
  }
  return files
}

// Check each component before creating the next one, including dangling links.
function ensureDirectory(dir) {
  const stat = fs.lstatSync(dir, { throwIfNoEntry: false })
  if (!stat) fs.mkdirSync(dir)
  else if (!stat.isDirectory()) throw new Error(`Expected a directory: ${dir}`)
}

export function createPlaceholder(docsDir, locale, relativeFile) {
  ensureDirectory(docsDir)
  const parts = relativeFile.split("/")
  const file = parts.pop()
  let dir = docsDir
  for (const part of [locale, ...parts]) {
    dir = path.join(dir, part)
    ensureDirectory(dir)
  }
  fs.writeFileSync(path.join(dir, file), "", { flag: "wx" })
}

export function writeGenerated(file, data) {
  const dir = path.dirname(file)
  ensureDirectory(path.dirname(dir))
  ensureDirectory(dir)
  const stat = fs.lstatSync(file, { throwIfNoEntry: false })
  if (stat && !stat.isFile()) throw new Error(`Expected a file: ${file}`)
  fs.writeFileSync(file, JSON.stringify(data, null, 2), {
    flag: fs.constants.O_WRONLY | fs.constants.O_CREAT | fs.constants.O_TRUNC | fs.constants.O_NOFOLLOW
  })
}
