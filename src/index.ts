#!/usr/bin/env bun
/**
 * Crypto Terminal - Bloomberg-style CLI for crypto markets
 * 
 * A real-time cryptocurrency market terminal with:
 * - Live price data from CoinGecko (free, no API key)
 * - Binance ticker data for additional market depth
 * - Global market statistics
 * - Multiple view modes (markets, gainers, losers, volume)
 * - Keyboard navigation optimized for terminal/agentic use
 * 
 * Usage:
 *   bun run src/index.ts              # Start terminal
 *   bun run src/index.ts --test       # Run tests
 *   bun run src/index.ts --json       # JSON output mode (for scripting)
 *   bun run src/index.ts --csv        # CSV output mode
 *   bun run src/index.ts --watch      # Watch mode with auto-refresh
 * 
 * Keyboard shortcuts:
 *   1-5    Switch views
 *   J/K    Navigate list
 *   G/g    Go to top/bottom
 *   S      Cycle sort
 *   R      Toggle auto-refresh
 *   Q/Ctrl+C  Quit
 */

import { coinGecko, type CoinMarket } from './api/coingecko.js';
import { binance, type BinanceTicker } from './api/binance.js';
import { TerminalRenderer, type GlobalStats } from './terminal/renderer.js';

// CLI argument parsing
const args = process.argv.slice(2);
const isTest = args.includes('--test');
const isJson = args.includes('--json');
const isCsv = args.includes('--csv');
const isWatch = args.includes('--watch');

class CryptoTerminal {
  private renderer: TerminalRenderer;
  private refreshTimer: any = null;
  private lastUpdate: Date | null = null;

  constructor() {
    this.renderer = new TerminalRenderer();
  }

  async fetchAllData(): Promise<{ markets: CoinMarket[]; binanceTickers: BinanceTicker[]; globalStats: GlobalStats }> {
    const [marketsResult, binanceData, global] = await Promise.allSettled([
      coinGecko.getMarkets('usd', 100, 1),
      binance.get24hrTicker(),
      coinGecko.getGlobal(),
    ]);

    let markets: CoinMarket[] = [];
    if (marketsResult.status === 'fulfilled') markets = marketsResult.value;

    let binanceTickers: BinanceTicker[] = [];
    if (binanceData.status === 'fulfilled' && Array.isArray(binanceData.value)) {
      binanceTickers = binanceData.value;
    }

    let globalStats: GlobalStats = {
      totalMarketCap: 0,
      totalVolume: 0,
      btcDominance: 0,
      ethDominance: 0,
      marketChange: 0,
      activeCryptos: 0,
    };
    if (global.status === 'fulfilled') {
      const g = global.value.data;
      globalStats = {
        totalMarketCap: g.total_market_cap?.usd || 0,
        totalVolume: g.total_volume?.usd || 0,
        btcDominance: g.market_cap_percentage?.btc || 0,
        ethDominance: g.market_cap_percentage?.eth || 0,
        marketChange: g.market_cap_change_percentage_24h_usd || 0,
        activeCryptos: g.active_cryptocurrencies || 0,
      };
    }

    return { markets, binanceTickers, globalStats };
  }

  async refresh() {
    try {
      const data = await this.fetchAllData();
      this.renderer.setMarkets(data.markets);
      this.renderer.setBinanceTickers(data.binanceTickers);
      this.renderer.setGlobalStats(data.globalStats);
      this.lastUpdate = new Date();
      
      if (isJson || isCsv) {
        console.log(`Last updated: ${this.lastUpdate.toISOString()}`);
      }
    } catch (error) {
      console.error('Error fetching data:', error);
    }
  }

  start() {
    if (isJson) {
      this.outputJson();
    } else if (isCsv) {
      this.outputCsv();
    } else {
      this.startTerminal();
    }
  }

  async outputJson() {
    const data = await this.fetchAllData();
    console.log(JSON.stringify({
      timestamp: new Date().toISOString(),
      global: data.globalStats,
      markets: data.markets.slice(0, 100).map(m => ({
        id: m.id,
        symbol: m.symbol,
        name: m.name,
        price: m.current_price,
        marketCap: m.market_cap,
        volume: m.total_volume,
        change24h: m.price_change_percentage_24h,
        btcDominance: m.market_cap_rank,
      })),
      binanceCount: data.binanceTickers.length,
    }, null, 2));
  }

  async outputCsv() {
    const data = await this.fetchAllData();
    console.log('Rank,Symbol,Name,Price,Market Cap,Volume,24h Change,ATH,ATL');
    data.markets.slice(0, 100).forEach(m => {
      console.log(`${m.market_cap_rank},"${m.symbol}","${m.name}",${m.current_price},${m.market_cap},${m.total_volume},${m.price_change_percentage_24h},${m.ath},${m.atl}`);
    });
  }

  startTerminal() {
    console.log('Initializing Crypto Terminal...');
    this.refresh();

    // Auto-refresh loop
    const refreshLoop = async () => {
      if (this.renderer.getAutoRefresh()) {
        await this.refresh();
      }
      setTimeout(refreshLoop, this.renderer.getRefreshInterval() * 1000);
    };
    refreshLoop();

    // Watch mode - continuous refresh with JSON output
    if (isWatch) {
      const watchLoop = async () => {
        await this.refresh();
        await new Promise(r => setTimeout(r, 5000));
        watchLoop();
      };
      watchLoop();
    }
  }
}

// Tests
async function runTests() {
  console.log('🧪 Running Crypto Terminal Tests...\n');

  let passed = 0;
  let failed = 0;

  const test = async (name: string, fn: () => Promise<boolean>) => {
    try {
      const result = await fn();
      if (result) {
        console.log(`✅ ${name}`);
        passed++;
      } else {
        console.log(`❌ ${name}`);
        failed++;
      }
    } catch (e) {
      console.log(`❌ ${name}: ${e}`);
      failed++;
    }
  };

  await test('CoinGecko API - Get Markets', async () => {
    const markets = await coinGecko.getMarkets('usd', 10, 1);
    return markets.length > 0 && markets[0].current_price > 0;
  });

  await test('CoinGecko API - Get Global Stats', async () => {
    const global = await coinGecko.getGlobal();
    return global.data.active_cryptocurrencies > 0;
  });

  await test('CoinGecko API - Search', async () => {
    const results = await coinGecko.search('bitcoin');
    return results.coins.length > 0;
  });

  await test('CoinGecko API - Get Trending', async () => {
    const trending = await coinGecko.getTrending();
    return trending.coins.length > 0;
  });

  await test('Binance API - Get 24hr Tickers', async () => {
    try {
      const tickers = await binance.get24hrTicker();
      return Array.isArray(tickers) && tickers.length > 0;
    } catch (e: any) {
      console.log('   (Binance may be geo-restricted: ' + e.message + ')');
      return false;
    }
  });

  await test('Binance API - Get BTCUSDT Price', async () => {
    try {
      const price = await binance.getPrice('BTCUSDT');
      return price && parseFloat(Object.values(price)[0] as string) > 0;
    } catch (e: any) {
      console.log('   (Binance may be geo-restricted: ' + e.message + ')');
      return false;
    }
  });

  await test('Binance API - Get Order Book', async () => {
    try {
      const book = await binance.getOrderBook('BTCUSDT', 10);
      return book.bids && book.asks && book.bids.length > 0;
    } catch (e: any) {
      console.log('   (Binance may be geo-restricted: ' + e.message + ')');
      return false;
    }
  });

  await test('Binance API - Get Klines', async () => {
    try {
      const klines = await binance.getKlines('BTCUSDT', '1h', 10);
      return klines.length > 0;
    } catch (e: any) {
      console.log('   (Binance may be geo-restricted: ' + e.message + ')');
      return false;
    }
  });

  await test('Terminal Renderer - Initialization', () => {
    const renderer = new TerminalRenderer();
    return renderer.getAutoRefresh() === true;
  });

  await test('Data Aggregation - Combined Fetch', async () => {
    const terminal = new CryptoTerminal();
    const data = await terminal.fetchAllData();
    // CoinGecko must work, Binance may be geo-restricted
    return data.markets.length > 50;
  });

  console.log(`\n📊 Results: ${passed} passed, ${failed} failed`);
  process.exit(failed > 0 ? 1 : 0);
}

// Main
if (isTest) {
  runTests();
} else {
  const terminal = new CryptoTerminal();
  terminal.start();
}
