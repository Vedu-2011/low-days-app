import { test as base } from "@playwright/test";

/**
 * Each test gets its own made-up client address, so the real "10 links per hour per address" limit
 * (tested in tests/unit/share.test.ts) is not hit by a long test run. The limit itself stays on.
 */
let counter = 0;
export const test = base.extend({
  extraHTTPHeaders: async ({}, provide, testInfo) => {
    counter += 1;
    await provide({ "x-forwarded-for": `10.${testInfo.workerIndex}.${Math.floor(counter / 250)}.${counter % 250}` });
  },
});
export { expect } from "@playwright/test";
