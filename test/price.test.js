import { test } from "node:test";
import assert from "node:assert/strict";
import { decodeReserves, pairPrices, ratioToDecimal, formatReserve } from "../src/index.js";

const word = (v) => v.toString(16).padStart(64, "0");

test("decodes a getReserves fixture (3 ABI words)", () => {
  // 1,000,000 USDC (6 dec) / 500 WETH (18 dec), timestamp 1700000000.
  const hex = "0x" + word(1_000_000_000_000n) + word(500n * 10n ** 18n) + word(1700000000n);
  const reserves = decodeReserves(hex);
  assert.equal(reserves.reserve0, 1_000_000_000_000n);
  assert.equal(reserves.reserve1, 500n * 10n ** 18n);
  assert.equal(reserves.blockTimestampLast, 1700000000);
  assert.throws(() => decodeReserves("0x1234"), RangeError);
  assert.throws(() => decodeReserves("nope"), TypeError);
});

test("price both directions, decimals-adjusted (USDC/WETH shape)", () => {
  const prices = pairPrices(
    { reserve0: 1_000_000_000_000n, reserve1: 500n * 10n ** 18n },
    6, // USDC
    18, // WETH
  );
  assert.equal(prices.price1In0, "2000.0"); // 1 WETH = 2000 USDC
  assert.equal(prices.price0In1, "0.0005"); // 1 USDC = 0.0005 WETH
});

test("same-decimals pair (DAI/WETH shape)", () => {
  const prices = pairPrices(
    { reserve0: 3_000_000n * 10n ** 18n, reserve1: 1000n * 10n ** 18n },
    18,
    18,
  );
  assert.equal(prices.price1In0, "3000.0");
});

test("ratioToDecimal truncates, never rounds up", () => {
  assert.equal(ratioToDecimal(1n, 3n, 6), "0.333333");
  assert.equal(ratioToDecimal(2n, 3n, 6), "0.666666"); // not 0.666667
  assert.equal(ratioToDecimal(10n, 1n), "10.0");
  assert.throws(() => ratioToDecimal(1n, 0n), RangeError);
});

test("empty reserves and bad decimals are rejected", () => {
  assert.throws(() => pairPrices({ reserve0: 0n, reserve1: 1n }, 18, 18), /empty reserve/);
  assert.throws(() => pairPrices({ reserve0: 1n, reserve1: 1n }, -1, 18), RangeError);
  assert.throws(() => pairPrices({ reserve0: 1n, reserve1: 1n }, 18, 99), RangeError);
});

test("formatReserve shows human amounts", () => {
  assert.equal(formatReserve(1_500_000n, 6), "1.5");
  assert.equal(formatReserve(500n * 10n ** 18n, 18), "500.0");
});
