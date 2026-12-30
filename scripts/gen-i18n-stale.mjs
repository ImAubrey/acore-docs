import fs from "node:fs"
import path from "node:path"
import { createPlaceholder, gitLog, walkMarkdown, writeGenerated } from "./docs-files.mjs"

const ROOT = process.cwd()
const DOCS_DIR = path.resolve(ROOT, "docs")
const OUT_DIR = path.resolve(ROOT, ".vitepress/.generated")
const OUT_FILE = path.join(OUT_DIR, "i18n-status.json")

const LOCALES = ["en", "ru"]

function isEmptyMarkdown(fileAbsPath) {
  try {
    const st = fs.lstatSync(fileAbsPath)
    if (!st.isFile()) return true
    if (st.size === 0) return true
    // Cheap check to treat whitespace-only placeholder files as empty.
    if (st.size <= 64) {
      const s = fs.readFileSync(fileAbsPath, "utf8")
      return s.trim().length === 0
    }
  } catch {}
  return false
}

function gitLastCommitISO(fileAbsPath) {
  try {
    const iso = gitLog(fileAbsPath, "-1", "--format=%cI").trim()
    return iso || null
  } catch {
    return null
  }
}

function toRouteFromDocsRel(relToDocs) {
  let route = "/" + relToDocs.replace(/\.md$/, "")
  route = route.replace(/\/index$/, "/")
  return route
}

const files = walkMarkdown(DOCS_DIR)
const zhByRel = new Map() // relToDocs -> abs
for (const abs of files) {
  const relToDocs = path.relative(DOCS_DIR, abs).replaceAll(path.sep, "/")
  if (LOCALES.some((locale) => relToDocs.startsWith(locale + "/"))) continue
  zhByRel.set(relToDocs, abs)
}

const data = {}
for (const locale of LOCALES) {
  for (const tAbs of files) {
    const relToDocs = path.relative(DOCS_DIR, tAbs).replaceAll(path.sep, "/") // en/config/log.md
    if (!relToDocs.startsWith(locale + "/")) continue
    const relNoLocale = relToDocs.slice(locale.length + 1) // config/log.md
    const zhAbs = zhByRel.get(relNoLocale)

    const tRoute = toRouteFromDocsRel(relToDocs) // /en/config/log
    const zhRoute = toRouteFromDocsRel(relNoLocale) // /config/log

    const tISO = gitLastCommitISO(tAbs)
    const zhISO = zhAbs ? gitLastCommitISO(zhAbs) : null

    const translated = !isEmptyMarkdown(tAbs)

    const stale =
      !translated ||
      (Boolean(zhISO && tISO) &&
        new Date(tISO).getTime() < new Date(zhISO).getTime())

    data[tRoute] = {
      locale,
      zhRoute,
      translated,
      stale,
      tLastUpdated: tISO,
      zhLastUpdated: zhISO
    }
  }
}

for (const [zhRel, zhAbs] of zhByRel.entries()) {
  const zhRoute = toRouteFromDocsRel(zhRel)
  const zhISO = gitLastCommitISO(zhAbs)

  for (const locale of LOCALES) {
    const tRoute = "/" + locale + (zhRoute === "/" ? "/" : zhRoute)
    if (!data[tRoute]) {
      data[tRoute] = {
        locale,
        zhRoute,
        translated: false,
        stale: true,
        tLastUpdated: null,
        zhLastUpdated: zhISO
      }
      createPlaceholder(DOCS_DIR, locale, zhRel)
    }
  }
}

writeGenerated(OUT_FILE, data)
console.log(`Generated i18n status -> ${OUT_FILE}`)
