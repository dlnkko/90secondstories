import assert from "node:assert/strict";
import { test } from "node:test";
import { falImageSize } from "../lib/fal-image";

test("every picture size is one GPT Image accepts", () => {
  for (const aspect of ["1:1", "16:9", "9:16"]) {
    for (const resolution of ["1K", "2K"]) {
      const { width, height } = falImageSize(aspect, resolution);
      assert.ok(width % 16 === 0 && height % 16 === 0, `${aspect} ${resolution}`);
      assert.ok(width * height >= 655_360 && width * height <= 8_294_400, `${aspect} ${resolution}`);
    }
  }
  assert.deepEqual(falImageSize("1:1", "1K"), { width: 1024, height: 1024 });
});
