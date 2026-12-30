import assert from "node:assert/strict"
import fs from "node:fs"
import os from "node:os"
import path from "node:path"
import test from "node:test"
import { createPlaceholder, gitLog, walkMarkdown, writeGenerated } from "./docs-files.mjs"

function workspace(t) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "docs-files-"))
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }))
  return dir
}

test("both Git queries pass one literal filename after --", (t) => {
  const trace = path.join(workspace(t), "trace.jsonl")
  const previous = process.env.GIT_TRACE2_EVENT
  process.env.GIT_TRACE2_EVENT = trace
  t.after(() => {
    if (previous === undefined) delete process.env.GIT_TRACE2_EVENT
    else process.env.GIT_TRACE2_EVENT = previous
  })
  const file = 'docs/协议 "двойные" \'single\' $HOME [abc]*.md'
  const queries = [["-1", "--format=%cI"], ["--follow", "--format=%aN|%aE"]]
  for (const args of queries) gitLog(file, ...args)
  const calls = fs.readFileSync(trace, "utf8").trim().split("\n")
    .map((line) => JSON.parse(line))
    .filter((event) => event.event === "start")
    .map((event) => event.argv.slice(1))
  assert.deepEqual(calls, queries.map((args) => ["--literal-pathspecs", "log", ...args, "--", file]))
})

test("placeholders never overwrite a translation or follow a link", (t) => {
  const dir = workspace(t)
  const file = path.join(dir, "en/config/协议.md")
  createPlaceholder(dir, "en", "config/协议.md")
  assert.deepEqual(walkMarkdown(dir), [file])
  fs.writeFileSync(file, "translated")
  assert.throws(() => createPlaceholder(dir, "en", "config/协议.md"), { code: "EEXIST" })
  assert.equal(fs.readFileSync(file, "utf8"), "translated")
  fs.symlinkSync(path.join(dir, "en"), path.join(dir, "ru"), "dir")
  assert.throws(() => walkMarkdown(dir), /symlink/)
  assert.throws(() => createPlaceholder(dir, "ru", "new.md"), /directory/)
  assert.equal(fs.existsSync(path.join(dir, "en/new.md")), false)
})

test("reject linked pages, output directories and dangling output links", (t) => {
  const dir = workspace(t)
  const target = path.join(dir, "untouched")
  fs.symlinkSync(target, path.join(dir, "linked.md"))
  assert.throws(() => walkMarkdown(dir), /symlink/)
  const output = path.join(dir, ".vitepress/.generated/status.json")
  fs.mkdirSync(path.dirname(output), { recursive: true })
  fs.symlinkSync(target, output)
  assert.throws(() => writeGenerated(output, {}), /file/)
  assert.equal(fs.existsSync(target), false)
  fs.symlinkSync(dir, path.join(dir, "linked"), "dir")
  assert.throws(() => writeGenerated(path.join(dir, "linked/.generated/status.json"), {}), /directory/)
  assert.equal(fs.existsSync(path.join(dir, ".generated")), false)
})
