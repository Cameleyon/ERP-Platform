import assert from "node:assert/strict"
import { createRequire } from "node:module"
import { join } from "node:path"
const { chromium } = createRequire(import.meta.url)("playwright")
const build = process.env.ACQUISITION_PLATFORM_BUILD
if (!build) throw Error("Set ACQUISITION_PLATFORM_BUILD to the isolated local dist folder")
const host = "https://platform-fixture.example"
const row = (channel, visits, uniqueVisitors, submitted, completed, convertedVisitors) =>
  ({ channel, visits, uniqueVisitors, signupPageViews: submitted, submitted, completed, convertedVisitors })
const counts = Object.fromEntries(["submitted", "formVisitors", "codesSent", "completed", "completedVisitors",
  "formErrors", "verificationErrors", "expired", "cancelled", "pending", "incomplete"].map(key => [key, 0]))
const browser = await chromium.launch({ channel: "msedge", headless: true })
try {
  for (const [language, width] of [["en", 1440], ["fr", 390], ["es", 320]]) {
    const page = await browser.newPage({ viewport: { width, height: 900 } })
    const requests = []
    const errors = []
    page.on("pageerror", error => errors.push(error.message))
    await page.addInitScript(lang => {
      localStorage.setItem("camelyon_token", "synthetic-super-admin")
      localStorage.setItem("cameleyon-ui-language", lang)
    }, language)
    await page.route("**/*", async route => {
      const url = new URL(route.request().url())
      if (url.pathname.startsWith("/api/")) {
        const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "*", "Access-Control-Allow-Methods": "GET, OPTIONS" }
        if (route.request().method() === "OPTIONS") return route.fulfill({ status: 204, headers })
        const reply = json => route.fulfill({ json, headers })
        if (url.pathname.endsWith("/auth/me")) return reply({ id: 1, role: "SUPER_ADMIN", firstName: "Synthetic", lastName: "Admin" })
        if (url.pathname.endsWith("/admin/analytics/acquisition")) {
          requests.push(url.search)
          return reply({ trackingConfigured: true, attributionSince: "2026-12-01T12:00:00Z",
            channels: [row("GOOGLE", 100, 80, 10, 5, 4), row("META", 60, 40, 8, 4, 3), row("UNATTRIBUTED", 10, 10, 0, 0, 0)] })
        }
        if (url.pathname.endsWith("/admin/analytics/signup")) return reply({ pageViews: 0, uniqueVisitors: 0, funnel: counts, trackingConfigured: true, countries: [], errors: [] })
        if (url.pathname.endsWith("/admin/analytics")) return reply({ visits: 170, uniqueVisitors: 130, companies: 1, locations: 1, trackingConfigured: true, trackingSince: null, countries: [] })
        return reply([])
      }
      if (url.origin !== host) return route.abort()
      if (url.pathname === "/") return route.fulfill({ path: join(build, "index.html") })
      if (/^\/assets\/[\w.-]+$/.test(url.pathname)) return route.fulfill({ path: join(build, url.pathname.slice(1)) })
      return route.abort()
    })
    await page.goto(host + "/#overview")
    const section = page.locator(".acquisition-analytics")
    const wide = width > 700
    const headerRole = wide ? "rowheader" : "columnheader"
    await section.getByRole(headerRole, { name: "Google" }).waitFor()
    const google = wide
      ? section.getByRole("row").filter({ has: page.getByRole("rowheader", { name: "Google" }) }).getByRole("cell")
      : section.locator(".acquisition-mobile-table tbody tr td:first-of-type")
    assert.deepEqual(await google.allTextContents(), ["100", "80", "10", "10", "5",
      new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 }).format(.05),
      new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 }).format(.5)])
    assert.equal(await section.getByRole(headerRole, { name: "Meta" }).count(), 1)
    const unattributed = wide ? section.getByRole("row").last().getByRole("cell") :
      section.locator(".acquisition-mobile-table tbody tr td:last-of-type")
    assert.deepEqual((await unattributed.allTextContents()).slice(-2), [
      new Intl.NumberFormat(language, { style: "percent", maximumFractionDigits: 1 }).format(0), "—"])
    const table = section.locator(".acquisition-table")
    assert.ok(await table.evaluate(el => el.getBoundingClientRect().width <= innerWidth))
    if (!wide) assert.ok(await table.evaluate(el => el.scrollWidth <= el.clientWidth))
    const refreshed = page.waitForResponse(response => response.url().includes("/admin/analytics/acquisition?"))
    await page.locator(".platform-analytics-filters select").selectOption("7")
    await refreshed
    await page.waitForFunction(() => document.querySelector(".acquisition-analytics tbody") !== null)
    assert.ok(requests.length >= 2)
    assert.notEqual(requests[0], requests[1])
    if (process.env.ACQUISITION_SCREENSHOTS) await section.screenshot({ path: join(process.env.ACQUISITION_SCREENSHOTS, `acquisition-${language}-${width}.png`) })
    assert.deepEqual(errors, [])
    await page.close()
    console.log("PASS acquisition comparison", language, width)
  }
} finally { await browser.close() }
