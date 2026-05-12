# Technical Indicators Reference Library

## Trend Indicators

### Simple Moving Average (SMA)
```python
# SMA — basic trend direction
period = 20
result = close.rolling(window=period, min_periods=1).mean()
```
Use: Identify trend direction. Price above SMA = bullish trend.

### Exponential Moving Average (EMA)
```python
# EMA — faster response to recent prices
period = 12
result = close.ewm(span=period, adjust=False).mean()
```
Use: More responsive than SMA. Used in MACD calculation.

### Double EMA (DEMA)
```python
# DEMA — reduces lag of EMA
period = 21
ema1   = close.ewm(span=period, adjust=False).mean()
ema2   = ema1.ewm(span=period, adjust=False).mean()
result = 2 * ema1 - ema2
```
Use: Faster trend signal with less lag than EMA.

### Hull Moving Average (HMA)
```python
# HMA — very fast moving average
period = 14
wma1   = close.rolling(period // 2).mean()
wma2   = close.rolling(period).mean()
diff   = 2 * wma1 - wma2
result = diff.rolling(int(period ** 0.5)).mean()
```
Use: Fastest moving average with minimal lag.

### VWAP (Volume Weighted Average Price)
```python
# VWAP — institutional price level
typical = (high + low + close) / 3
result  = (typical * volume).cumsum() / volume.cumsum()
```
Use: Key institutional support/resistance level.

## Momentum Indicators

### RSI (Relative Strength Index)
```python
# RSI — overbought/oversold detection
period = 14
delta  = close.diff()
gain   = delta.clip(lower=0).rolling(period).mean()
loss   = (-delta.clip(upper=0)).rolling(period).mean()
rs     = gain / loss.replace(0, 1e-8)
result = 100 - (100 / (1 + rs))
# Overbought: RSI > 70 | Oversold: RSI < 30
```

### Stochastic RSI
```python
# Stochastic RSI — more sensitive RSI
period = 14
delta  = close.diff()
gain   = delta.clip(lower=0).rolling(period).mean()
loss   = (-delta.clip(upper=0)).rolling(period).mean()
rs     = gain / loss.replace(0, 1e-8)
rsi    = 100 - (100 / (1 + rs))
rsi_min = rsi.rolling(period).min()
rsi_max = rsi.rolling(period).max()
result  = (rsi - rsi_min) / (rsi_max - rsi_min + 1e-8) * 100
```

### MACD Line
```python
# MACD — trend momentum crossover
ema12  = close.ewm(span=12, adjust=False).mean()
ema26  = close.ewm(span=26, adjust=False).mean()
result = ema12 - ema26
# Signal line = result.ewm(span=9).mean()
```

### Rate of Change (ROC)
```python
# ROC — percentage momentum
period = 12
result = close.pct_change(periods=period) * 100
```

### Williams %R
```python
# Williams %R — overbought/oversold
period  = 14
highest = high.rolling(period).max()
lowest  = low.rolling(period).min()
result  = (highest - close) / (highest - lowest + 1e-8) * -100
# Overbought: > -20 | Oversold: < -80
```

## Volatility Indicators

### Bollinger Bands Upper
```python
# Bollinger Upper Band — volatility envelope
period  = 20
std_dev = 2
sma20   = close.rolling(period).mean()
result  = sma20 + std_dev * close.rolling(period).std()
```

### Bollinger Bands Lower
```python
# Bollinger Lower Band
period  = 20
std_dev = 2
sma20   = close.rolling(period).mean()
result  = sma20 - std_dev * close.rolling(period).std()
```

### Average True Range (ATR)
```python
# ATR — volatility measurement
period = 14
tr1    = high - low
tr2    = (high - close.shift()).abs()
tr3    = (low  - close.shift()).abs()
tr     = tr1.combine(tr2, max).combine(tr3, max)
result = tr.rolling(period).mean()
```

### Keltner Channel Upper
```python
# Keltner Channel — ATR-based envelope
period = 20
mult   = 2
ema20  = close.ewm(span=period, adjust=False).mean()
tr1    = high - low
tr2    = (high - close.shift()).abs()
tr3    = (low  - close.shift()).abs()
tr     = tr1.combine(tr2, max).combine(tr3, max)
atr    = tr.rolling(period).mean()
result = ema20 + mult * atr
```

## Volume Indicators

### On Balance Volume (OBV)
```python
# OBV — cumulative volume direction
direction = close.diff().apply(lambda x: 1 if x > 0 else -1 if x < 0 else 0)
result    = (volume * direction).cumsum()
```

### Volume Price Trend (VPT)
```python
# VPT — volume weighted price trend
pct_change = close.pct_change()
result     = (pct_change * volume).cumsum()
```

### Chaikin Money Flow (CMF)
```python
# CMF — buying/selling pressure
period = 20
mf_multiplier = ((close - low) - (high - close)) / (high - low + 1e-8)
mf_volume     = mf_multiplier * volume
result        = mf_volume.rolling(period).sum() / volume.rolling(period).sum()
```

## Custom / Advanced

### Supertrend
```python
# Supertrend — trend following
period = 10
mult   = 3
hl2    = (high + low) / 2
tr1    = high - low
tr2    = (high - close.shift()).abs()
tr3    = (low  - close.shift()).abs()
tr     = tr1.combine(tr2, max).combine(tr3, max)
atr    = tr.rolling(period).mean()
upper  = hl2 + mult * atr
lower  = hl2 - mult * atr
result = lower  # basic lower band; use for uptrend signal
```

### Donchian Channel Middle
```python
# Donchian Channel — breakout detection
period = 20
result = (high.rolling(period).max() + low.rolling(period).min()) / 2
```

### Ichimoku Conversion Line
```python
# Ichimoku Tenkan-sen (Conversion Line)
period = 9
result = (high.rolling(period).max() + low.rolling(period).min()) / 2
```
