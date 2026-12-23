import assert from "node:assert/strict";
import test from "node:test";
import { ADS, findAd } from "../lib/ads";

test("an ad link opens its own question, and anything else opens the normal page", () => {
  assert.equal(findAd("parents"), "parents");
  for (const key of ["", "PARENTS", "unknown", "constructor", undefined, ["parents", "pet"]]) assert.equal(findAd(key), undefined);
});

test("a second question only uses a name the first one asked for", () => {
  for (const ad of Object.values(ADS)) {
    if (ad.then.includes("{name}")) assert.equal("into" in ad && ad.into, "person");
  }
});
