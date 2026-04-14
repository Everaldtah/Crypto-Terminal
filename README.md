# Crypto Terminal

A Bloomberg-type CLI terminal for cryptocurrency markets. Real-time data from CoinGecko and Binance public APIs — no API keys required.

![Terminal Preview](https://img.shields.io/badge/Terminal-CLI-green) ![Node](https://img.shields.io/badge/Node.js-Bun-orange) ![API](https://img.shields.io/badge/API-CoinGecko-blue) ![License](https://img.shields.io/badge/License-MIT-yellow)

## Features

- **Real-time Market Data** from CoinGecko (100+ coins)
- **Binance Ticker Data** for deep order book visibility
- **Global Statistics** - Total market cap, BTC/ETH dominance, 24h volume
- **Multiple Views**: Markets, Top Gainers, Top Losers, Volume Leaders, Binance
- **Keyboard Navigation** - Vim-style controls (J/K, G, S)
- **Scriptable Output** - JSON and CSV modes for automation
- **Agentic Ready** - Optimized for AI/cli automation workflows

## Installation

```bash
# Clone the repo
git clone https://github.com/Everaldtah/Crypto-Terminal.git
cd Crypto-Terminal

# Install dependencies (Bun recommended)
bun install

# Or with npm
npm install
```

## Quick Start

```bash
# Start the interactive terminal
bun run src/index.ts

# Get JSON output (for scripting)
bun run src/index.ts --json

# Get CSV output (for spreadsheets)
bun run src/index.ts --csv

# Watch mode (continuous 5s refresh)
bun run src/index.ts --watch

# Run tests
bun run src/index.ts --test
```

## Keyboard Controls

| Key | Action |
|-----|--------|
| `1` | Markets view (by market cap) |
| `2` | Gainers view (top 24h gains) |
| `3` | Losers view (top 24h losses) |
| `4` | Volume view (by trading volume) |
| `5` | Binance view (all Binance tickers) |
| `J` / `K` | Navigate up/down |
| `G` / `g` | Jump to bottom/top |
| `S` | Cycle sort (market_cap, price, change, volume) |
| `R` | Toggle auto-refresh |
| `Q` / `Ctrl+C` | Quit |

## Output Formats

### Terminal Mode (Default)
Interactive TUI with:
- Global market statistics header
- Sorted/filterable coin tables
- Color-coded price changes (green/red)
- Status bar with mode and refresh info

### JSON Mode (`--json`)
```bash
bun run src/index.ts --json
```
Outputs real-time data:
```json
{
  "timestamp": "2026-04-14T07:59:01.833Z",
  "global": {
    "totalMarketCap": 2606039393190.3926,
    "totalVolume": 129261842975.65762,
    "btcDominance": 57.25,
    "ethDominance": 11.00,
    "marketChange": 4.49,
    "activeCryptos": 17665
  },
  "markets": [
    { "id": "bitcoin", "symbol": "btc", "name": "Bitcoin", "price": 74542, ... },
    { "id": "ethereum", "symbol": "eth", "name": "Ethereum", "price": 2376.82, ... }
  ]
}
```

### CSV Mode (`--csv`)
```bash
bun run src/index.ts --csv > markets.csv
```
Outputs standard CSV: Rank, Symbol, Name, Price, Market Cap, Volume, 24h Change, ATH, ATL

## API Sources

### CoinGecko (Primary)
- **Endpoint**: `https://api.coingecko.com/api/v3`
- **Rate Limit**: 10-30 calls/minute (free tier)
- **No API key required** for basic endpoints
- **Data**: Market cap, prices, 24h change, volume, ATH/ATL, sparklines

### Binance (Supplementary)
- **Endpoint**: `https://api.binance.com/api/v3`
- **Rate Limit**: 1200 requests/minute
- **No API key required** for market data
- **Data**: 24h tickers, order book depth, klines, prices

## Agentic Usage

### Cron Job Example
```bash
# Add to crontab for periodic market snapshots
*/5 * * * * cd /path/to/Crypto-Terminal && bun run src/index.ts --json >> /var/log/crypto-market.json
```

### Monitoring Script
```bash
#!/bin/bash
# Check if BTC drops below threshold
PRICE=$(bun run src/index.ts --json | jq '.markets[] | select(.symbol=="btc") | .price')
if (( $(echo "$PRICE < 40000" | bc -l) )); then
  echo "⚠️ BTC below $40,000: $PRICE"
fi
```

### Docker Integration
```dockerfile
FROM oven/bun:latest
WORKDIR /app
COPY . .
CMD ["bun", "run", "src/index.ts", "--json"]
```

## Project Structure

```
Crypto-Terminal/
├── src/
│   ├── index.ts           # Main entry point
│   ├── api/
│   │   ├── coingecko.ts   # CoinGecko API client
│   │   └── binance.ts     # Binance API client
│   └── terminal/
│       └── renderer.ts    # Blessed terminal UI
├── package.json
├── README.md
└── LICENSE
```

## Configuration

The terminal works out-of-the-box with no configuration. For production/automation:

### Environment Variables (optional)
```bash
# Increase rate limit awareness
COINGECKO_RATE_LIMIT=30

# Debug mode
DEBUG=false
```

## Troubleshooting

### "API error: 429"
CoinGecko rate limit hit. Wait 60 seconds and retry. The terminal auto-handles this in watch mode.

### "API error: 404"
Symbol not found on Binance. Try different symbol format (e.g., `BTCUSDT` vs `BTC-USDT`).

### Terminal rendering issues
Ensure TERM is set: `export TERM=xterm-256color`

## License

MIT License - Use freely for personal and commercial projects.

## Contributing

1. Fork the repo
2. Create a feature branch
3. Submit a PR

## Disclaimer

This tool is for informational purposes only. Not financial advice. Always do your own research before making investment decisions.
