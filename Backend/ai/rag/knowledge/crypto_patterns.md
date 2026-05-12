# Crypto-Specific Indicator Patterns

## Bitcoin-Specific Patterns

### Bitcoin Dominance Proxy
```python
# BTC trend strength via volume-price relationship
vwap      = (close * volume).cumsum() / volume.cumsum()
deviation = (close - vwap) / vwap * 100
result    = deviation.rolling(7).mean()
# Above 0 = price above institutional average = bullish
```

### Weekend Effect Indicator
```python
# Crypto weekend effect — lower liquidity on weekends
# Note: uses index position as proxy for time
period   = 7
vol_norm = volume / volume.rolling(period * 4).mean()
result   = vol_norm.rolling(period).mean()
# Below 0.8 = low liquidity period (weekend-like)
# Above 1.2 = high liquidity (weekday institutional activity)
```

### Crypto Fear Proxy (Volatility Spike)
```python
# Sudden volatility spike = fear/greed extreme
period   = 20
returns  = close.pct_change()
avg_vol  = returns.rolling(period).std()
curr_vol = returns.rolling(5).std()
result   = curr_vol / avg_vol.replace(0, 1e-8)
# Above 2.0 = fear/greed extreme = potential reversal
# Below 0.5 = very low volatility = breakout incoming
```

## Altcoin Season Indicators

### Altcoin Momentum Index
```python
# Momentum acceleration — altcoin season signal
short_return = close.pct_change(7)  * 100
long_return  = close.pct_change(30) * 100
result       = short_return - (long_return / 4)
# Rising = accelerating better than 30D average = altseason
```

### Volume Surge Detector
```python
# Volume spike detection — unusual activity
period    = 20
vol_avg   = volume.rolling(period).mean()
vol_std   = volume.rolling(period).std()
result    = (volume - vol_avg) / vol_std.replace(0, 1e-8)
# Above 2 = significant volume spike = institutional activity
# Below -1 = very low volume = low conviction move
```

## DeFi and Market Microstructure

### Liquidity-Adjusted RSI
```python
# RSI weighted by volume (higher volume = more reliable signal)
period     = 14
delta      = close.diff()
gain       = delta.clip(lower=0)
loss       = (-delta.clip(upper=0))
vol_weight = volume / volume.rolling(period).mean()
w_gain     = (gain * vol_weight).rolling(period).mean()
w_loss     = (loss * vol_weight).rolling(period).mean()
rs         = w_gain / w_loss.replace(0, 1e-8)
result     = 100 - (100 / (1 + rs))
# Same as RSI but weighted by volume importance
```

### Price Discovery Score
```python
# How efficiently price is discovering new levels
period       = 20
price_range  = high.rolling(period).max() - low.rolling(period).min()
daily_range  = high - low
efficiency   = daily_range / price_range.replace(0, 1e-8)
result       = efficiency.rolling(5).mean() * 100
# High = actively discovering price = trending market
# Low  = ranging/consolidating market
```

## Risk Management Indicators

### Dynamic Stop Loss Level
```python
# ATR-based dynamic stop loss (2 ATR below price)
period = 14
tr1    = high - low
tr2    = (high - close.shift()).abs()
tr3    = (low  - close.shift()).abs()
tr     = tr1.combine(tr2, max).combine(tr3, max)
atr    = tr.rolling(period).mean()
result = close - (2 * atr)
# Plot this as a stop loss level below price
```

### Position Size Score
```python
# Volatility-based position sizing (lower vol = larger position ok)
period   = 20
vol_pct  = close.pct_change().rolling(period).std() * 100
max_vol  = vol_pct.rolling(60).max()
result   = (1 - vol_pct / max_vol.replace(0, 1e-8)) * 100
# Higher score = lower volatility = can take larger position
```
