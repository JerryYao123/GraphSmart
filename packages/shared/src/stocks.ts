/** Stock prices from Twelve Data with the visitor's own key, and the sums done on them. Everything here describes the past. */
export interface Bar { date: string; close: number }
export interface Prices { bars: Record<string, Bar[]>; missing: Record<string, string> }

const api = "https://api.twelvedata.com";
const month = 21; // trading days

function explain(code: number, message: string): string {
  if (code === 401) return "Twelve Data didn’t accept that key. Check that it was copied in full.";
  if (code === 429) return /day/i.test(message) ? "This key has used up its free requests for today. They come back at midnight UTC." : "That’s more than the free plan allows in one minute. Wait a minute and try again.";
  return message || `Twelve Data returned an error (${code}).`;
}

/** Daily prices, oldest first. During market hours the last one is the current price. Costs one request per symbol, however many days are asked for. */
export async function dailyPrices(symbols: string[], key: string, days: number, get: typeof fetch = fetch): Promise<Prices> {
  const query = new URLSearchParams({ symbol: symbols.join(","), interval: "1day", outputsize: String(days), apikey: key });
  let response: Response;
  try {
    response = await get(`${api}/time_series?${query}`);
  } catch {
    throw new Error("Couldn’t reach Twelve Data. Check your connection. A school network may be blocking api.twelvedata.com.");
  }
  const body = await response.json().catch(() => null);
  const code = body?.code ?? (response.ok ? 0 : response.status);
  // A bad symbol asked for on its own fails the whole answer, but isn't a reason to stop
  if (code && !(symbols.length === 1 && (code === 400 || code === 403 || code === 404))) throw new Error(explain(code, body?.message ?? ""));
  const result: Prices = { bars: {}, missing: {} };
  for (const symbol of symbols) {
    const one = symbols.length === 1 ? body : body?.[symbol];
    if (one?.code === 429) throw new Error(explain(429, one.message ?? ""));
    if (!Array.isArray(one?.values) || !one.values.length) result.missing[symbol] = "No prices for this one on the free plan.";
    else if (one.meta?.currency !== "USD") result.missing[symbol] = "Only stocks priced in US dollars work here.";
    else result.bars[symbol] = one.values.map((v: { datetime: string; close: string }) => ({ date: v.datetime.slice(0, 10), close: Number(v.close) })).filter((b: Bar) => b.close > 0).reverse();
  }
  return result;
}

export interface Match { symbol: string; name: string; type: string }

export async function findStocks(text: string, get: typeof fetch = fetch): Promise<Match[]> {
  const response = await get(`${api}/symbol_search?${new URLSearchParams({ symbol: text, outputsize: "60" })}`);
  const body = await response.json();
  const all: Match[] = (body.data ?? [])
    .filter((m: Record<string, string>) => m.country === "United States" && m.currency === "USD" && /stock|ETF|depositary/i.test(m.instrument_type))
    .map((m: Record<string, string>) => ({ symbol: m.symbol, name: m.instrument_name, type: m.instrument_type }));
  return [...new Map(all.map((m) => [m.symbol, m])).values()].slice(0, 6);
}

/** Adds newer prices to a longer history. */
export function extend(old: Bar[], fresh: Bar[]): Bar[] {
  return fresh.length ? [...old.filter((b) => b.date < fresh[0].date), ...fresh] : old;
}

/** Fractional change over a number of trading days, or null without enough history. */
export function change(bars: Bar[], days: number): number | null {
  const then = bars[bars.length - 1 - days];
  return then ? bars[bars.length - 1].close / then.close - 1 : null;
}

/** The average of the last n closes on each day. */
export function average(bars: Bar[], n: number): (number | null)[] {
  let sum = 0;
  return bars.map((b, i) => {
    sum += b.close - (i >= n ? bars[i - n].close : 0);
    return i >= n - 1 ? sum / n : null;
  });
}

export interface Risk { day: number; badMonth: number; losing: number; fall: number; from: string; to: string }

/** How rough the ride has been, or null with under a year of prices. */
export function risk(bars: Bar[]): Risk | null {
  if (bars.length < 252) return null;
  const daily = bars.slice(1).map((b, i) => b.close / bars[i].close - 1);
  const mean = daily.reduce((a, b) => a + b, 0) / daily.length;
  const months = bars.slice(month).map((b, i) => b.close / bars[i].close - 1).sort((a, b) => a - b);
  let peak = bars[0], fall = 0, from = peak.date, to = peak.date;
  for (const b of bars) {
    if (b.close > peak.close) peak = b;
    if (b.close / peak.close - 1 < fall) [fall, from, to] = [b.close / peak.close - 1, peak.date, b.date];
  }
  return { day: Math.sqrt(daily.reduce((a, b) => a + (b - mean) ** 2, 0) / (daily.length - 1)), badMonth: Math.min(0, months[Math.floor(months.length * 0.05)]), losing: months.filter((m) => m < 0).length / months.length, fall, from, to };
}

export const warmUp = 200;
export interface Test { dates: string[]; rule: number[]; hold: number[]; trades: number }

/** What $1 became by owning the stock only while it was above its n-day average, against never selling. Each day's choice uses only prices known the day before. */
export function backtest(bars: Bar[], n: number, cost = 0.001): Test | null {
  if (bars.length < warmUp + 60) return null;
  const mean = average(bars, n), result: Test = { dates: [bars[warmUp].date], rule: [1], hold: [1], trades: 0 };
  let value = 1, owned = false;
  for (let i = warmUp; i < bars.length - 1; i++) {
    const want = bars[i].close > mean[i]!;
    if (want !== owned) { value *= 1 - cost; result.trades++; owned = want; }
    if (owned) value *= bars[i + 1].close / bars[i].close;
    result.dates.push(bars[i + 1].date);
    result.rule.push(value);
    result.hold.push(bars[i + 1].close / bars[warmUp].close);
  }
  return result;
}

export const startingCash = 10000;
export interface Trade { at: string; symbol: string; shares: number; price: number }
export interface Account { cash: number; trades: Trade[]; market?: number }
export const newAccount = (): Account => ({ cash: startingCash, trades: [] });

/** Shares owned and what they cost on average. */
export function holdings(account: Account): Record<string, { shares: number; cost: number }> {
  const all: Record<string, { shares: number; cost: number }> = {};
  for (const t of account.trades) {
    const h = (all[t.symbol] ??= { shares: 0, cost: 0 });
    if (t.shares > 0) h.cost = (h.cost * h.shares + t.price * t.shares) / (h.shares + t.shares);
    h.shares += t.shares;
    if (h.shares < 1e-6) delete all[t.symbol];
  }
  return all;
}

/** Buys (or sells, when negative) an amount in dollars. `market` is the S&P 500 fund's price, kept from the first trade for comparison. */
export function trade(account: Account, symbol: string, dollars: number, price: number, market?: number, at = new Date().toISOString()): Account {
  if (!Number.isFinite(dollars) || Math.abs(dollars) < 1) throw new Error("Enter at least $1.");
  const owned = holdings(account)[symbol]?.shares ?? 0;
  if (dollars > account.cash + 0.005) throw new Error("That’s more than your practice cash.");
  if (-dollars > owned * price + 0.005) throw new Error(`You don’t own that much ${symbol}.`);
  // Selling to within a cent of everything sells everything
  const shares = dollars < 0 && -dollars > owned * price - 0.01 ? -owned : dollars / price;
  return { cash: Math.max(0, account.cash - shares * price), trades: [...account.trades, { at, symbol, shares, price }], market: account.trades.length ? account.market : market };
}

/** How the S&P 500 fund has done since the first trade. Uses that day's close if the price at the time wasn't known. */
export function indexGain(account: Account, fund: Bar[] = []): number | null {
  if (!account.trades.length || !fund.length) return null;
  const start = account.market ?? fund.findLast((b) => b.date <= account.trades[0].at.slice(0, 10))?.close;
  return start ? fund[fund.length - 1].close / start - 1 : null;
}

/** Total value, or null while a price is missing. */
export function worth(account: Account, price: (symbol: string) => number | undefined): number | null {
  let total = account.cash;
  for (const [symbol, h] of Object.entries(holdings(account))) {
    const p = price(symbol);
    if (p === undefined) return null;
    total += h.shares * p;
  }
  return total;
}
