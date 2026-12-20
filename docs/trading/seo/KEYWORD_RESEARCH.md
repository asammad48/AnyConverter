# Trading Studio keyword research (2026-12-19)

## Method
- **What people type:** Google autocomplete (`suggestqueries.google.com`, US English / Spain Spanish / Denmark Danish) and DuckDuckGo autocomplete (`duckduckgo.com/ac`, same regions), for 49 seed phrases. Autocomplete only shows phrases that many people really search, roughly in order of popularity. Raw answers: `autocomplete_2026-12-19.json`.
- **Who already ranks:** a web search for each shortlisted phrase, noting whether the top results are large platforms (TradingView, Investing.com, exchanges) or small single-tool sites.
- **Limits:** autocomplete gives no exact monthly numbers. Exact volume and difficulty need Google Keyword Planner, Semrush or Ahrefs; check the chosen phrases there when possible.

## What the data showed
| Phrase (as people type it) | Seen in | Who ranks now | Used for |
|---|---|---|---|
| crypto technical analysis tools / app free / website | Google + DDG | review articles, older tool sites (no single dominant tool) | EN title, H1 |
| technical analysis tools free / tool online | Google + DDG | StockCharts, AAII articles, small sites | EN description |
| crypto position size calculator (… with leverage free, … free) | Google #1 for the seed, DDG | small tool sites (Bitsgap, CryptoWinRate, TV-hub) and TradingView scripts | EN FAQ |
| risk reward calculator crypto | Google + DDG | small calculator sites | EN FAQ |
| free backtesting website / backtesting free / backtest tool crypto | Google + DDG | mid-size tools (Gainium, Forex Tester) | EN FAQ |
| bos choch indicator, liquidity sweep indicator, market structure indicator | Google + DDG | only TradingView / MT5 / cTrader scripts, no browser tool | EN FAQ |
| crypto charts live with indicators | Google | Investing.com, FXStreet (large) | EN FAQ only, not title |
| support and resistance indicator, rsi divergence scanner | Google + DDG | TradingView / broker apps | body text |
| trading studio | Google + DDG | office/room design results: not a trading term | brand only |
| análisis técnico bitcoin (hoy) | Google + DDG | news sites | ES title, H1 |
| calculadora de tamaño de posición criptomonedas | Google | small tool sites (MiniWebtool, CryptoWinRate, Bitsgap) | ES FAQ |
| backtesting gratis / backtesting trading gratis | Google + DDG (top suggestions) | Forex Tester, small blogs | ES FAQ |
| gráfico bitcoin tiempo real | Google + DDG | Investing.com, TradingView | ES FAQ |
| teknisk analyse aktier, aktie analyse værktøj | Google + DDG | Nordnet, Danish blogs | DA title, H1 |
| bitcoin kurs graf | Google | price sites | DA FAQ |
| position størrelse, positionsstørrelse beregner | no suggestions | — | not targeted (nobody searches it) |
| backtesting, trading journal free | Danish users type them in English | — | DA FAQ uses "backtesting" |

## Changes made
- **EN:** title "Crypto Technical Analysis Tool Online Free | AnyConverter"; H1 "Crypto Technical Analysis Tool".
- **ES:** title "Análisis Técnico Cripto y Bitcoin Online Gratis | AnyConverter"; H1 "Análisis Técnico Cripto y Bitcoin".
- **DA:** title "Teknisk Analyse af Aktier og Krypto Online Gratis | AnyConverter"; H1 "Teknisk Analyse af Aktier og Krypto".
- In all three languages: meta description (140–160 characters), Open Graph title and description, WebApplication and breadcrumb names, the "How to use" heading, and four new FAQ entries (visible and in the FAQPage schema). The entries cover the position size calculator, free backtesting, BOS/CHoCH and liquidity sweeps, and live charts with indicators.
- Phrases about signals or predictions are not targeted (the studio gives no advice).

## Follow-up (2026-12-20)
- Sitemap: `lastmod` of the three Trading Studio URLs set to 2026-12-20; hreflang alternates, canonical tags and robots.txt checked (unchanged, consistent).
- Homepage studio cards (EN/ES/DA) use the new names as link text.
- Site search (`assets/js/shared.js`): new names and the researched phrases added as keywords and exact intents; the old names stay searchable. Because `/assets/*` is cached for a year, the `shared.js?v=` tag was bumped on every page that loads it.
