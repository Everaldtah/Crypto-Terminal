import blessed from 'blessed';
import type { CoinMarket } from '../api/coingecko.js';
import type { BinanceTicker } from '../api/binance.js';

export interface GlobalStats {
  totalMarketCap: number;
  totalVolume: number;
  btcDominance: number;
  ethDominance: number;
  marketChange: number;
  activeCryptos: number;
}

export class TerminalRenderer {
  private screen: any;
  private headerBox: any;
  private mainBox: any;
  private tableBox: any;
  private statusBar: any;
  private logBox: any;
  private currentView = 'markets';
  private markets: CoinMarket[] = [];
  private binanceTickers: BinanceTicker[] = [];
  private globalStats: GlobalStats | null = null;
  private logs: string[] = [];
  private autoRefresh = true;
  private refreshInterval = 30;
  private sortBy = 'market_cap';
  private sortAsc = false;
  private selectedIndex = 0;

  constructor() {
    this.screen = blessed.screen({
      smartCSR: true,
      title: 'Crypto Terminal v1.0',
      fullUnicode: true,
    });

    this.headerBox = blessed.box({
      parent: this.screen,
      top: 0,
      left: 0,
      width: '100%',
      height: 3,
      style: { fg: 'green', bg: 'black' },
      tags: true,
    });

    this.mainBox = blessed.box({
      parent: this.screen,
      top: 3,
      left: 0,
      width: '100%',
      height: '85%',
      style: { fg: 'white', bg: 'black' },
      scrollable: true,
      alwaysScroll: true,
    });

    this.statusBar = blessed.box({
      parent: this.screen,
      bottom: 0,
      left: 0,
      width: '100%',
      height: 1,
      style: { fg: 'black', bg: 'green' },
      tags: true,
    });

    this.screen.key(['q', 'C-c'], () => {
      process.exit(0);
    });

    this.screen.key(['1'], () => this.setView('markets'));
    this.screen.key(['2'], () => this.setView('gainers'));
    this.screen.key(['3'], () => this.setView('losers'));
    this.screen.key(['4'], () => this.setView('volume'));
    this.screen.key(['5'], () => this.setView('binance'));
    this.screen.key(['r'], () => this.toggleRefresh());
    this.screen.key(['s'], () => this.cycleSort());
    this.screen.key(['j'], () => this.moveDown());
    this.screen.key(['k'], () => this.moveUp());
    this.screen.key(['g'], () => this.scrollTop());
    this.screen.key(['G'], () => this.scrollBottom());

    this.screen.render();
  }

  private padRight(str: string, len: number): string {
    while (str.length < len) str += ' ';
    return str.slice(0, len);
  }

  private addLog(message: string) {
    const time = new Date().toLocaleTimeString();
    this.logs.unshift(`[${time}] ${message}`);
    if (this.logs.length > 50) this.logs.pop();
  }

  private formatPrice(price: number): string {
    if (price >= 1000) return '$' + price.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    if (price >= 1) return '$' + price.toFixed(4);
    if (price >= 0.01) return '$' + price.toFixed(6);
    return '$' + price.toExponential(4);
  }

  private formatLargeNumber(num: number): string {
    if (num >= 1e12) return '$' + (num / 1e12).toFixed(2) + 'T';
    if (num >= 1e9) return '$' + (num / 1e9).toFixed(2) + 'B';
    if (num >= 1e6) return '$' + (num / 1e6).toFixed(2) + 'M';
    return '$' + num.toLocaleString();
  }

  private formatPercent(percent: number): string {
    const sign = percent >= 0 ? '+' : '';
    const color = percent >= 0 ? 'green' : 'red';
    return `{${color}-fg}${sign}${percent.toFixed(2)}%{/}`;
  }

  private sortMarkets(markets: CoinMarket[]): CoinMarket[] {
    return [...markets].sort((a, b) => {
      let valA: number, valB: number;
      switch (this.sortBy) {
        case 'price': valA = a.current_price; valB = b.current_price; break;
        case 'change': valA = a.price_change_percentage_24h; valB = b.price_change_percentage_24h; break;
        case 'volume': valA = a.total_volume; valB = b.total_volume; break;
        default: valA = a.market_cap; valB = b.market_cap;
      }
      return this.sortAsc ? valA - valB : valB - valA;
    });
  }

  private renderHeader() {
    let headerText = '{bold}{cyan-fg}CRYPTO TERMINAL{/cyan-fg}{/bold} | ';
    headerText += 'View: {yellow-fg}' + this.currentView.toUpperCase() + '{/yellow-fg} | ';
    headerText += 'Auto: {' + (this.autoRefresh ? 'green' : 'red') + '}' + (this.autoRefresh ? 'ON' : 'OFF') + '{/} | ';
    headerText += 'Sort: {magenta-fg}' + this.sortBy + '{/magenta-fg} | ';
    headerText += '{blue-fg}[1]Markets [2]Gainers [3]Losers [4]Volume [5]Binance [R]efresh [Q]uit{/blue-fg}';
    this.headerBox.setContent(headerText);
  }

  private renderGlobalStats() {
    if (!this.globalStats) return '';
    const g = this.globalStats;
    let text = '{bold}{white-fg}GLOBAL MARKETS{/white-fg}{/bold}\n';
    text += '  {cyan-fg}Total Market Cap:{/cyan-fg} ' + this.formatLargeNumber(g.totalMarketCap) + '\n';
    text += '  {cyan-fg}24h Volume:{/cyan-fg}       ' + this.formatLargeNumber(g.totalVolume) + '\n';
    text += '  {cyan-fg}BTC Dominance:{/cyan-fg}    {yellow-fg}' + g.btcDominance.toFixed(1) + '%{/yellow-fg}\n';
    text += '  {cyan-fg}ETH Dominance:{/cyan-fg}    {yellow-fg}' + g.ethDominance.toFixed(1) + '%{/yellow-fg}\n';
    text += '  {cyan-fg}Market Change:{/cyan-fg}    ' + this.formatPercent(g.marketChange) + '\n';
    text += '  {cyan-fg}Active Cryptos:{/cyan-fg}   {white-fg}' + g.activeCryptos.toLocaleString() + '{/white-fg}\n';
    return text;
  }

  private renderMarketsTable(markets: CoinMarket[], title: string) {
    const sorted = this.sortMarkets(markets);
    const display = sorted.slice(0, 50);
    
    let text = '{bold}{white-fg}' + title + '{/white-fg}{/bold}\n';
    text += '{gray-fg}' + this.padRight('#', 4) + ' ' + this.padRight('Name', 20) + ' ' + this.padRight('Price', 18) + ' ' + this.padRight('24h %', 10) + ' ' + this.padRight('Market Cap', 16) + ' ' + this.padRight('Volume', 14) + '\n';
    text += this.padRight('', 82).replace(/./g, '─') + '{/gray-fg}\n';

    display.forEach((coin, i) => {
      const rank = '#' + coin.market_cap_rank;
      const name = coin.symbol.toUpperCase();
      const fullName = coin.name.length > 14 ? coin.name.slice(0, 12) + '..' : coin.name;
      const change = coin.price_change_percentage_24h;
      const price = this.formatPrice(coin.current_price);
      const mc = this.formatLargeNumber(coin.market_cap);
      const vol = this.formatLargeNumber(coin.total_volume);
      
      const prefix = i === this.selectedIndex ? '>{bg-blue}' : '  ';
      text += prefix + '{white-fg}' + this.padRight(rank, 4) + ' {cyan-fg}' + this.padRight(name, 6) + '{/cyan-fg} ' + this.padRight(fullName, 14) + ' {white-fg}' + this.padRight(price, 18) + '{/white-fg} ' + this.formatPercent(change) + ' ' + this.padRight(mc, 16) + ' ' + this.padRight(vol, 14) + '{/bg-blue}\n';
    });

    return text;
  }

  private renderBinanceTable(tickers: BinanceTicker[]) {
    const display = tickers.slice(0, 50);
    
    let text = '{bold}{yellow-fg}BINANCE 24H TICKERS{/yellow-fg}{/bold}\n';
    text += '{gray-fg}' + this.padRight('Symbol', 12) + ' ' + this.padRight('Price', 18) + ' ' + this.padRight('24h Change', 12) + ' ' + this.padRight('Volume (BTC)', 18) + ' ' + this.padRight('Quote Vol', 16) + '\n';
    text += this.padRight('', 76).replace(/./g, '─') + '{/gray-fg}\n';

    display.forEach((t, i) => {
      const symbol = t.symbol;
      const price = parseFloat(t.lastPrice).toFixed(parseFloat(t.lastPrice) > 1 ? 2 : 6);
      const change = parseFloat(t.priceChangePercent);
      const vol = (parseFloat(t.volume) / 1e8).toFixed(4) + 'B';
      const qvol = this.formatLargeNumber(parseFloat(t.quoteVolume));
      
      text += '{white-fg}' + this.padRight(symbol, 12) + ' ' + this.padRight('$' + price, 18) + ' ' + this.formatPercent(change) + ' ' + this.padRight(vol, 18) + ' ' + this.padRight(qvol, 16) + '{/white-fg}\n';
    });

    return text;
  }

  private renderStatusBar() {
    const refreshStatus = this.autoRefresh ? '{green-fg}[AUTO REFRESH: ' + this.refreshInterval + 's]{/green-fg}' : '{red-fg}[MANUAL]{/red-fg}';
    const dataStatus = this.markets.length > 0 ? '{green-fg}DATA: ' + this.markets.length + ' coins{/green-fg}' : '{yellow-fg}LOADING...{/yellow-fg}';
    const modeLabel = '{cyan-fg}MODE: ' + this.currentView.toUpperCase() + '{/cyan-fg}';
    const hint = '{blue-fg}[J/K] Navigate [S] Sort [R] Toggle Refresh [1-5] Views [Q] Quit{/blue-fg}';
    
    this.statusBar.setContent(' ' + refreshStatus + ' ' + dataStatus + ' ' + modeLabel + ' ' + hint);
  }

  render() {
    this.renderHeader();
    
    let content = this.renderGlobalStats();
    content += '\n';
    
    switch (this.currentView) {
      case 'markets':
        content += this.renderMarketsTable(this.markets, 'TOP 50 BY MARKET CAP');
        break;
      case 'gainers':
        const gainers = [...this.markets].sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h).slice(0, 50);
        content += this.renderMarketsTable(gainers, 'TOP 50 GAINERS (24H)');
        break;
      case 'losers':
        const losers = [...this.markets].sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h).slice(0, 50);
        content += this.renderMarketsTable(losers, 'TOP 50 LOSERS (24H)');
        break;
      case 'volume':
        const volume = [...this.markets].sort((a, b) => b.total_volume - a.total_volume).slice(0, 50);
        content += this.renderMarketsTable(volume, 'TOP 50 BY VOLUME');
        break;
      case 'binance':
        content += this.renderBinanceTable(this.binanceTickers);
        break;
    }

    this.mainBox.setContent(content);
    this.renderStatusBar();
    this.screen.render();
  }

  setView(view: string) {
    this.currentView = view;
    this.selectedIndex = 0;
    this.addLog('View changed to: ' + view);
    this.render();
  }

  setMarkets(markets: CoinMarket[]) {
    this.markets = markets;
    this.render();
  }

  setBinanceTickers(tickers: BinanceTicker[]) {
    this.binanceTickers = tickers;
    this.render();
  }

  setGlobalStats(stats: GlobalStats) {
    this.globalStats = stats;
    this.render();
  }

  toggleRefresh() {
    this.autoRefresh = !this.autoRefresh;
    this.addLog('Auto-refresh ' + (this.autoRefresh ? 'enabled' : 'disabled'));
    this.render();
    return this.autoRefresh;
  }

  cycleSort() {
    const sorts = ['market_cap', 'price', 'change', 'volume'];
    const idx = sorts.indexOf(this.sortBy);
    this.sortBy = sorts[(idx + 1) % sorts.length];
    this.addLog('Sorted by: ' + this.sortBy);
    this.render();
  }

  moveDown() {
    this.selectedIndex = Math.min(this.selectedIndex + 1, this.markets.length - 1);
    this.render();
  }

  moveUp() {
    this.selectedIndex = Math.max(this.selectedIndex - 1, 0);
    this.render();
  }

  scrollTop() {
    this.selectedIndex = 0;
    this.render();
  }

  scrollBottom() {
    this.selectedIndex = Math.max(0, this.markets.length - 1);
    this.render();
  }

  getAutoRefresh() { return this.autoRefresh; }
  getRefreshInterval() { return this.refreshInterval; }
  getCurrentView() { return this.currentView; }
  getSelectedCoin() { return this.markets[this.selectedIndex] || null; }
}