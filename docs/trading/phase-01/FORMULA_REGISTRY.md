# Formula registry — formula set 1.0.0 (`core/indicators.js`), regime methodology 1.2.0 (`core/regime.js`)

All outputs align with input bars. `null` = not ready (warm-up) or unavailable input; never replaced by 0. A `null` inside a window makes that output `null`; EMA/Wilder chains restart after it. Value at bar *i* uses bars 0..*i* only (verified by the prefix test in `tests/trading/test_trading_core.js`).

| Id | Version | Definition | Seeding / edge rules | First ready index | Parity vs technicalindicators 3.1.0 |
|---|---|---|---|---|---|
| sma(n) | 1.0.0 | mean of last n closes | — | n−1 | max diff 1e-13 |
| ema(n) | 1.0.0 | α = 2/(n+1) | seeded with SMA of first n (TA-Lib convention) | n−1 | 7e-14 |
| rsi(n) | 1.0.0 | 100 − 100/(1+avgGain/avgLoss), Wilder RMA (α = 1/n) | seed = SMA of first n changes; no movement → 50; avgLoss 0 → 100 | n | 5e-3 (reference rounds to 2 dp) |
| macd(f,s,sig) | 1.0.0 | EMA_f − EMA_s; signal = EMA_sig(line); hist = line − signal | EMA seeding as above | s+sig−2 | 9e-14 |
| stochastic(n,kS,dS) | 1.0.0 | %K = (C − LL_n)/(HH_n − LL_n)·100, SMA-smoothed by kS; %D = SMA_dS(%K) | zero range → 50 | n+kS+dS−3 | exact (kS = 1) |
| trueRange | 1.0.0 | max(H−L, |H−C₋₁|, |L−C₋₁|) | bar 0 is null (needs previous close) | 1 | — |
| atr(n) | 1.0.0 | Wilder RMA of TR | seed = SMA of first n TRs | n | 2e-15 |
| bollinger(n,k) | 1.0.0 | SMA_n ± k·σ (population σ) | bandwidth = (U−L)/M | n−1 | 1e-13 |
| donchian(n) | 1.0.0 | highest high / lowest low over n bars **including** current | breakout logic compares with the **previous** bar's channel | n−1 | — |
| obv | 1.0.0 | cumulative ±volume by close direction, 0 at bar 0 | unavailable from the first missing volume onward | 0 | exact |
| adx(n) / ±DI | 1.0.0 | Wilder: smoothed TR/+DM/−DM (seed = sum of first n), DX = 100·|+DI−−DI|/(+DI+−DI), ADX = RMA_n(DX) | zero denominators → 0 | 2n−1 | 3e-14 |
| vwap | 1.0.0 | Σ(typical·vol)/Σvol, reset at each session key | refuses (all null, reason) when any volume is missing | 0 | — |
| pivotsClassic | 1.0.0 | P=(H+L+C)/3, R1=2P−L, S1=2P−H, R2=P+(H−L), S2=P−(H−L) from the **previous** period | — | — | hand test |
| logReturns | 1.0.0 | ln(Cᵢ/Cᵢ₋₁) | requires positive prices | 1 | hand test |
| realizedVol(n, ppy) | 1.0.0 | sample σ of n log returns × √ppy | annualization convention supplied by caller (1h crypto: 8760) | n | hand test |
| swingLevels(k) | 1.0.0 | swing high/low with k bars each side | `confirmedAtIndex = i + k`; consumers must ignore levels confirmed after the decision bar | — | hand test |

## Regime / confluence 1.2.0 (closed bars only; provisional bars throw)
| Group | Normalized contribution | Weight |
|---|---|---|
| Trend | clamp((EMA9 − EMA21)/ATR14/2, −1, 1) | 1 |
| Momentum (correlated: RSI, stochastic %K, MACD hist) | mean of (RSI−50)/50, (%K−50)/50, clamp(hist/ATR) — **one vote** | 1 |
| Structure | clamp((close − mid)/half-width) against the previous bar's Donchian(20) | 1 |
| Volume | clamp(ΔOBV₁₀ / Σvolume₁₀); no vote without volume | 0.5 |
| Volatility (non-directional) | ATR/close percentile over ≤100 bars: ≥80 % high, ≤20 % low | — |

Composite = weighted mean of available groups. Regime: ADX ≥ 25 and |trend| ≥ 0.3 → trend-up/down; ADX < 20 → range; otherwise transition; qualifier "volatile" when volatility is high. Conflict = two groups with |value| ≥ 0.2 and opposite signs. Sensitivity re-runs with slow EMA 18/21/26/34.
