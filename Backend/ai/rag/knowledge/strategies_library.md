# Trading Strategy Indicator Library

## Momentum Strategies

### RSI Divergence Signal
```python
# RSI divergence — price makes new high but RSI does not
# Signal line above 0 = bullish divergence
period  = 14
delta   = close.diff()
gain    = delta.clip(lower=0).rolling(period).mean()
loss    = (-delta.clip(upper=0)).rolling(period).mean()
rs      = gain / loss.replace(0, 1e-8)
rsi     = 100 - (100 / (1 + rs))

price_change = close.diff(5)
rsi_change   = rsi.diff(5)

# Positive = bullish divergence (price falling, RSI rising)
result = rsi_change - price_change.apply(lambda x: x/close.mean()*100)
```
Strategy: Enter long when result crosses above 0 (bullish divergence).

### MACD Crossover Signal
```python
# MACD histogram — positive = bullish momentum
ema12     = close.ewm(span=12, adjust=False).mean()
ema26     = close.ewm(span=26, adjust=False).mean()
macd      = ema12 - ema26
signal    = macd.ewm(span=9, adjust=False).mean()
result    = macd - signal  # histogram
# Positive and rising = bullish momentum
```
Strategy: Enter when histogram crosses from negative to positive.

### Stochastic Crossover
```python
# Stochastic %K and %D
period     = 14
smooth     = 3
lowest_low  = low.rolling(period).min()
highest_high = high.rolling(period).max()
k_fast      = (close - lowest_low) / (highest_high - lowest_low + 1e-8) * 100
result      = k_fast.rolling(smooth).mean()  # %K smoothed
# Signal: %K crosses above 20 from below = buy
```

### Momentum Breakout
```python
# Price momentum — rate of acceleration
short_mom = close.pct_change(3) * 100
long_mom  = close.pct_change(14) * 100
result    = short_mom - long_mom
# Positive = accelerating upward = strong buy signal
```

## Volatility Strategies

### Bollinger Band Squeeze
```python
# BB squeeze — low volatility precedes big moves
period    = 20
bb_std    = 2
kc_mult   = 1.5
sma20     = close.rolling(period).mean()
bb_width  = 2 * bb_std * close.rolling(period).std()
tr1       = high - low
tr2       = (high - close.shift()).abs()
tr3       = (low  - close.shift()).abs()
tr        = tr1.combine(tr2, max).combine(tr3, max)
atr       = tr.rolling(period).mean()
kc_width  = 2 * kc_mult * atr
result    = bb_width - kc_width
# Negative = squeeze (low volatility) = breakout coming
```
Strategy: When result crosses from negative to positive = breakout signal.

### ATR Channel Breakout
```python
# Breakout above ATR channel = strong momentum
period   = 14
mult     = 2
tr1      = high - low
tr2      = (high - close.shift()).abs()
tr3      = (low  - close.shift()).abs()
tr       = tr1.combine(tr2, max).combine(tr3, max)
atr      = tr.rolling(period).mean()
baseline = close.rolling(period).mean()
result   = (close - baseline) / atr
# Above +2 = strong bullish breakout
# Below -2 = strong bearish breakdown
```

## Mean Reversion Strategies

### RSI Mean Reversion
```python
# Distance from RSI midpoint — mean reversion signal
period = 14
delta  = close.diff()
gain   = delta.clip(lower=0).rolling(period).mean()
loss   = (-delta.clip(upper=0)).rolling(period).mean()
rs     = gain / loss.replace(0, 1e-8)
rsi    = 100 - (100 / (1 + rs))
result = rsi - 50  # distance from neutral
# Below -20 = oversold, expect bounce
# Above +20 = overbought, expect reversal
```

### Z-Score Mean Reversion
```python
# Price z-score — how many std devs from mean
period  = 20
mean_   = close.rolling(period).mean()
std_    = close.rolling(period).std()
result  = (close - mean_) / std_.replace(0, 1e-8)
# Below -2 = oversold | Above +2 = overbought
```

## Trend Following Strategies

### Trend Strength Index
```python
# ADX-inspired trend strength (0-100)
period   = 14
up_move  = high.diff()
dn_move  = -low.diff()
plus_dm  = up_move.where((up_move > dn_move) & (up_move > 0), 0)
minus_dm = dn_move.where((dn_move > up_move) & (dn_move > 0), 0)
tr1      = high - low
tr2      = (high - close.shift()).abs()
tr3      = (low  - close.shift()).abs()
tr       = tr1.combine(tr2, max).combine(tr3, max)
atr      = tr.ewm(span=period, adjust=False).mean()
plus_di  = 100 * plus_dm.ewm(span=period).mean() / atr
minus_di = 100 * minus_dm.ewm(span=period).mean() / atr
dx       = 100 * (plus_di - minus_di).abs() / (plus_di + minus_di + 1e-8)
result   = dx.ewm(span=period, adjust=False).mean()
# Above 25 = trending | Above 50 = strong trend
```

### EMA Crossover Signal
```python
# Fast/slow EMA crossover — trend change signal
fast_period = 9
slow_period = 21
fast_ema    = close.ewm(span=fast_period, adjust=False).mean()
slow_ema    = close.ewm(span=slow_period, adjust=False).mean()
result      = fast_ema - slow_ema
# Crosses above 0 = bullish trend start
# Crosses below 0 = bearish trend start
```

## Multi-Indicator Strategies

### Combined Momentum Score
```python
# Composite momentum: RSI + ROC + MACD histogram
period   = 14
delta    = close.diff()
gain     = delta.clip(lower=0).rolling(period).mean()
loss     = (-delta.clip(upper=0)).rolling(period).mean()
rs       = gain / loss.replace(0, 1e-8)
rsi      = 100 - (100 / (1 + rs))

roc      = close.pct_change(period) * 100
ema12    = close.ewm(span=12, adjust=False).mean()
ema26    = close.ewm(span=26, adjust=False).mean()
macd_hist = (ema12 - ema26) - (ema12 - ema26).ewm(span=9).mean()

rsi_norm   = (rsi - 50) / 50
roc_norm   = roc / 10
macd_norm  = macd_hist / close * 1000
result     = (rsi_norm + roc_norm + macd_norm) / 3 * 50 + 50
# Above 60 = strong bullish | Below 40 = strong bearish
```

### Volatility-Adjusted Momentum
```python
# Momentum adjusted for current volatility
period   = 14
momentum = close.pct_change(period) * 100
vol      = close.pct_change().rolling(period).std() * 100
result   = momentum / vol.replace(0, 1e-8)
# High value = strong momentum relative to volatility
```
