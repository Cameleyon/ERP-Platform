import { test } from "node:test"
import assert from "node:assert/strict"
import { conversionRate } from "../src/utils/acquisitionMetrics.ts"

test("conversion rates use their respective denominators and never invent data", () => {
  assert.equal(conversionRate(2, 10), .2)
  assert.equal(conversionRate(0, 10), 0)
  assert.equal(conversionRate(0, 0), null)
  assert.equal(conversionRate(2, 1), null)
  assert.equal(conversionRate(-1, 10), null)
  assert.equal(conversionRate(NaN, 10), null)
})
