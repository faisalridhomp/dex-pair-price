// Spot price of a Uniswap V2-style pair from getReserves(), via a
// manual eth_call. Selector 0x0902f1ac = getReserves() returning
// (uint112 reserve0, uint112 reserve1, uint32 blockTimestampLast).
// Price = reserve ratio adjusted for each token's decimals — getting
// the decimals wrong is the classic 10^12 pricing bug (USDC 6 vs WETH 18).

export const GET_RESERVES_SELECTOR = "0x0902f1ac";

/** Decode getReserves return data (3 ABI words) into BigInts. */
export function decodeReserves(hex) {
  if (typeof hex !== "string" || !/^0x[0-9a-fA-F]*$/.test(hex)) {
    throw new TypeError(`invalid hex return data: ${JSON.stringify(hex)}`);
  }
  const body = hex.slice(2);
  if (body.length < 64 * 3) {
    throw new RangeError(`getReserves return data too short: ${body.length / 2} bytes, want >= 96`);
  }
  const word = (i) => BigInt("0x" + body.slice(i * 64, (i + 1) * 64));
  return {
    reserve0: word(0),
    reserve1: word(1),
    blockTimestampLast: Number(word(2)),
  };
}

/**
 * Exact rational numerator/denominator as a decimal string.
 * Truncates (never rounds) at `places` fractional digits — a spot
 * price quote should not pretend to more precision than it has.
 */
export function ratioToDecimal(numerator, denominator, places = 18) {
  if (denominator === 0n) throw new RangeError("division by zero reserve");
  const scaled = (numerator * 10n ** BigInt(places)) / denominator;
  const digits = scaled.toString().padStart(places + 1, "0");
  const whole = digits.slice(0, -places) || "0";
  const fraction = digits.slice(-places).replace(/0+$/, "");
  return whole + (fraction ? `.${fraction}` : ".0");
}

function checkDecimals(d, name) {
  if (!Number.isInteger(d) || d < 0 || d > 36) {
    throw new RangeError(`${name} must be an integer 0-36, got ${d}`);
  }
}

/**
 * Both directions of the spot price, decimals-adjusted:
 *   price0In1 = (reserve1 / 10^dec1) / (reserve0 / 10^dec0)
 *   price1In0 = its inverse. Product of the two is 1 (up to truncation).
 */
export function pairPrices({ reserve0, reserve1 }, decimals0, decimals1) {
  checkDecimals(decimals0, "decimals0");
  checkDecimals(decimals1, "decimals1");
  if (reserve0 === 0n || reserve1 === 0n) {
    throw new RangeError("pair has an empty reserve; no spot price");
  }
  return {
    price0In1: ratioToDecimal(
      reserve1 * 10n ** BigInt(decimals0),
      reserve0 * 10n ** BigInt(decimals1),
    ),
    price1In0: ratioToDecimal(
      reserve0 * 10n ** BigInt(decimals1),
      reserve1 * 10n ** BigInt(decimals0),
    ),
  };
}

/** Human amounts of each reserve, decimals-adjusted decimal strings. */
export function formatReserve(reserve, decimals) {
  checkDecimals(decimals, "decimals");
  return ratioToDecimal(reserve, 10n ** BigInt(decimals), Math.max(decimals, 1));
}

/** Fetch reserves + prices for a pair contract via public RPC eth_call. */
export async function fetchPairPrice(pair, decimals0, decimals1, { rpc = "https://ethereum-rpc.publicnode.com", fetchImpl = fetch, timeoutMs = 10000 } = {}) {
  if (!/^0x[0-9a-fA-F]{40}$/.test(pair)) {
    throw new TypeError(`invalid pair address: ${JSON.stringify(pair)}`);
  }
  const response = await fetchImpl(rpc, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      jsonrpc: "2.0",
      id: 1,
      method: "eth_call",
      params: [{ to: pair, data: GET_RESERVES_SELECTOR }, "latest"],
    }),
    signal: AbortSignal.timeout(timeoutMs),
  });
  if (!response.ok) throw new Error(`RPC returned HTTP ${response.status}`);
  const body = await response.json();
  if (body.error) throw new Error(`RPC error ${body.error.code}: ${body.error.message}`);
  if (!body.result || body.result === "0x") {
    throw new Error("getReserves returned empty data (not a V2 pair contract?)");
  }
  const reserves = decodeReserves(body.result);
  return { pair, ...reserves, ...pairPrices(reserves, decimals0, decimals1) };
}
