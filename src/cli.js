#!/usr/bin/env node
// Usage: node src/cli.js <pair-address> <decimals0> <decimals1>
//        [--symbol0 USDC] [--symbol1 WETH] [--rpc <url>]
import { fetchPairPrice, formatReserve } from "./index.js";

const args = process.argv.slice(2);
const flag = (name) => (args.includes(name) ? args[args.indexOf(name) + 1] : undefined);
const flagValues = new Set(["--symbol0", "--symbol1", "--rpc"].map(flag).filter(Boolean));
const positional = args.filter((a) => !a.startsWith("--") && !flagValues.has(a));
const [pair, dec0, dec1] = positional;

if (!pair || dec0 === undefined || dec1 === undefined || args.includes("--help")) {
  console.error("usage: dex-pair-price <pair-address> <decimals0> <decimals1> [--symbol0 X] [--symbol1 Y] [--rpc <url>]");
  console.error("example (Uniswap V2 USDC/WETH): dex-pair-price 0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc 6 18 --symbol0 USDC --symbol1 WETH");
  process.exit(args.includes("--help") ? 0 : 1);
}

const symbol0 = flag("--symbol0") ?? "token0";
const symbol1 = flag("--symbol1") ?? "token1";

try {
  const r = await fetchPairPrice(pair, Number(dec0), Number(dec1), {
    rpc: flag("--rpc") ?? "https://ethereum-rpc.publicnode.com",
  });
  console.log(`pair:     ${r.pair}`);
  console.log(`reserve0: ${formatReserve(r.reserve0, Number(dec0))} ${symbol0} (raw ${r.reserve0})`);
  console.log(`reserve1: ${formatReserve(r.reserve1, Number(dec1))} ${symbol1} (raw ${r.reserve1})`);
  console.log(`price:    1 ${symbol0} = ${r.price0In1} ${symbol1}`);
  console.log(`price:    1 ${symbol1} = ${r.price1In0} ${symbol0}`);
} catch (err) {
  console.error(`error: ${err.message}`);
  process.exit(1);
}
