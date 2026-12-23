# dex-pair-price

Spot price of a Uniswap V2-style pair from `getReserves()`, via a
manual `eth_call` (selector `0x0902f1ac`) to a public RPC.
**Zero dependencies**, Node.js >= 18.

The price is the reserve ratio adjusted for each token's decimals —
passed as arguments, because getting them wrong is the classic
10^12 pricing bug (USDC has 6 decimals, WETH 18). All math is BigInt;
the decimal string truncates at 18 fractional digits, never rounds up.

## Usage

```console
$ node src/cli.js 0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc 6 18 --symbol0 USDC --symbol1 WETH
pair:     0xB4e16d0168e52d35CaCD2c6185b44281Ec28C9Dc
reserve0: 8007851.860226 USDC (raw 8007851860226)
reserve1: 5259.551934357360192242 WETH (raw 5259551934357360192242)
price:    1 USDC = 0.000656799354703462 WETH
price:    1 WETH = 1522.534991605599877836 USDC
```

Real output, 2026-12-23, Uniswap V2 USDC/WETH on Ethereum mainnet.
Prices move every block; yours will differ. `--rpc <url>` overrides
the default public endpoint.

As a library:

```js
import { fetchPairPrice, decodeReserves, pairPrices } from "./src/index.js";

const { price0In1, price1In0 } = await fetchPairPrice(pair, 6, 18);
```

## Test

```console
$ npm test        # node --test, 6 tests, offline fixtures
```

Covers `getReserves` return-data decoding (3 ABI words), both price
directions for a 6/18-decimal pair and an 18/18 pair, truncation
behaviour, and empty-reserve rejection.

## Limitations

- **Spot price only.** It ignores swap fees, slippage, and price
  impact — it is not a quote for any trade size, and a thin or
  manipulated pool gives a manipulated number.
- V2-style pairs only (`getReserves`); Uniswap V3 concentrated
  liquidity has no single reserve ratio and is out of scope.
- You must supply correct decimals and know which token is token0;
  the tool does not call `token0()`/`decimals()` for you.
- One `eth_call` at `latest`; no TWAP, no historical blocks.

## License

MIT
