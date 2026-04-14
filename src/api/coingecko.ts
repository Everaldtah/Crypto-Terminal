// CoinGecko API client - Free tier, no API key required
const BASE_URL = 'https://api.coingecko.com/api/v3';

export interface CoinMarket {
  id: string;
  symbol: string;
  name: string;
  image: string;
  current_price: number;
  market_cap: number;
  market_cap_rank: number;
  total_volume: number;
  high_24h: number;
  low_24h: number;
  price_change_24h: number;
  price_change_percentage_24h: number;
  circulating_supply: number;
  total_supply: number;
  ath: number;
  ath_change_percentage: number;
  ath_date: string;
  atl: number;
  atl_change_percentage: number;
  atl_date: string;
  last_updated: string;
  sparkline_in_7d?: { price: number[] };
}

export interface GlobalData {
  data: {
    active_cryptocurrencies: number;
    upcoming_icos: number;
    ongoing_icos: number;
    ended_icos: number;
    markets: number;
    total_market_cap: { [key: string]: number };
    total_volume: { [key: string]: number };
    market_cap_percentage: { [key: string]: number };
    market_cap_change_percentage_24h_usd: number;
    updated_at: number;
  };
}

export interface TrendingCoin {
  id: string;
  name: string;
  symbol: string;
  market_cap_rank: number;
  score: number;
}

class CoinGeckoAPI {
  private async fetch<T>(endpoint: string, params: Record<string, string | number> = {}): Promise<T> {
    const url = new URL(`${BASE_URL}${endpoint}`);
    Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, String(v)));
    
    const response = await fetch(url.toString());
    if (!response.ok) {
      throw new Error(`CoinGecko API error: ${response.status}`);
    }
    return response.json();
  }

  async getMarkets(currency = 'usd', perPage = 100, page = 1): Promise<CoinMarket[]> {
    return this.fetch<CoinMarket[]>('/coins/markets', {
      vs_currency: currency,
      order: 'market_cap_desc',
      per_page: perPage,
      page,
      sparkline: 'false',
      price_change_percentage: '24h',
    });
  }

  async getGlobal(): Promise<GlobalData> {
    return this.fetch<GlobalData>('/global');
  }

  async getCoin(id: string): Promise<any> {
    return this.fetch(`/coins/${id}`, { localization: 'false', tickers: 'false', community_data: 'false', developer_data: 'false' });
  }

  async getMarketChart(id: string, currency = 'usd', days = 7): Promise<any> {
    return this.fetch(`/coins/${id}/market_chart`, { vs_currency: currency, days });
  }

  async search(query: string): Promise<{ coins: Array<{ id: string; name: string; symbol: string; market_cap_rank: number }> }> {
    return this.fetch('/search', { query });
  }

  async getTrending(): Promise<{ coins: Array<{ item: TrendingCoin }> }> {
    return this.fetch('/search/trending');
  }

  async getTopGainers(limit = 20): Promise<CoinMarket[]> {
    const markets = await this.getMarkets('usd', limit, 1);
    return markets.sort((a, b) => b.price_change_percentage_24h - a.price_change_percentage_24h);
  }

  async getTopLosers(limit = 20): Promise<CoinMarket[]> {
    const markets = await this.getMarkets('usd', limit, 1);
    return markets.sort((a, b) => a.price_change_percentage_24h - b.price_change_percentage_24h);
  }

  async getVolumeLeaders(limit = 20): Promise<CoinMarket[]> {
    const markets = await this.getMarkets('usd', limit * 3, 1);
    return markets.sort((a, b) => b.total_volume - a.total_volume).slice(0, limit);
  }
}

export const coinGecko = new CoinGeckoAPI();
