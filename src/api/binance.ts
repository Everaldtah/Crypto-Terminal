// Binance Public API client - No API key required
// Note: May return 451 from restricted regions
const BASE_URL = 'https://api.binance.com/api/v3';

export interface BinanceTicker {
  symbol: string;
  priceChange: string;
  priceChangePercent: string;
  weightedAvgPrice: string;
  lastPrice: string;
  volume: string;
  quoteVolume: string;
  highPrice: string;
  lowPrice: string;
}

export interface BinanceKline {
  openTime: number;
  open: string;
  high: string;
  low: string;
  close: string;
  volume: string;
  closeTime: number;
}

export class BinanceAPI {
  private baseUrl = BASE_URL;

  private async fetch<T>(endpoint: string, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(`${this.baseUrl}${endpoint}`);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
    
    const response = await fetch(url.toString());
    if (!response.ok) {
      if (response.status === 451) {
        throw new Error('Binance API error: 451 (Geographic restriction)');
      }
      throw new Error(`Binance API error: ${response.status}`);
    }
    return response.json();
  }

  async get24hrTicker(symbol?: string): Promise<BinanceTicker[] | BinanceTicker> {
    if (symbol) {
      return this.fetch<BinanceTicker>('/ticker/24hr', { symbol: symbol.toUpperCase() });
    }
    return this.fetch<BinanceTicker[]>('/ticker/24hr');
  }

  async getPrice(symbol?: string): Promise<{ [key: string]: string } | { [key: string]: string }> {
    if (symbol) {
      const data = await this.fetch<{ price: string }>('/ticker/price', { symbol: symbol.toUpperCase() });
      return { [symbol.toUpperCase()]: data.price };
    }
    return this.fetch<{ [key: string]: string }>('/ticker/price');
  }

  async getKlines(symbol: string, interval = '1h', limit = 100): Promise<BinanceKline[]> {
    return this.fetch<BinanceKline[]>('/klines', {
      symbol: symbol.toUpperCase(),
      interval,
      limit: String(limit),
    });
  }

  async getOrderBook(symbol: string, limit = 20): Promise<any> {
    return this.fetch('/depth', { symbol: symbol.toUpperCase(), limit: String(limit) });
  }

  async getExchangeInfo(): Promise<any> {
    return this.fetch('/exchangeInfo');
  }

  async getBestOrderBook(symbol: string): Promise<any> {
    return this.fetch('/ticker/bookTicker', { symbol: symbol.toUpperCase() });
  }

  // Check if Binance is accessible
  async isAvailable(): Promise<boolean> {
    try {
      await this.fetch('/ping');
      return true;
    } catch {
      return false;
    }
  }
}

export const binance = new BinanceAPI();