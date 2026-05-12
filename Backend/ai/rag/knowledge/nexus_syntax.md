# NEXUS Custom Indicator Syntax Guide

## Available Variables
These variables are available in every NEXUS indicator:

```python
close   # pandas Series — closing prices (most recent = last)
open    # pandas Series — opening prices
high    # pandas Series — high prices
low     # pandas Series — low prices
volume  # pandas Series — trading volume

# Helper functions
def sma(series, period):
    return series.rolling(window=period, min_periods=1).mean()

def ema(series, period):
    return series.ewm(span=period, adjust=False).mean()

def rsi(series, period=14):
    delta = series.diff()
    gain  = delta.clip(lower=0).rolling(period).mean()
    loss  = (-delta.clip(upper=0)).rolling(period).mean()
    rs    = gain / loss.replace(0, 1e-8)
    return 100 - (100 / (1 + rs))

def stdev(series, period):
    return series.rolling(window=period).std()
```

## Output Rules
- result must be a pandas Series
- result is plotted as a line on the chart
- Values should be price-scale (not normalized 0-1)
- NaN values are skipped in plotting

## Minimal Working Example
```python
# Simple 20-period SMA
result = close.rolling(window=20).mean()
```

## Common Patterns

### Overlay Indicators (plotted on price chart)
```python
# Bollinger Bands — upper band
bb_period = 20
bb_std    = 2
result    = close.rolling(bb_period).mean() + bb_std * close.rolling(bb_period).std()
```

### Oscillators (plotted in separate panel)
```python
# RSI — standard 14 period
delta  = close.diff()
gain   = delta.clip(lower=0).rolling(14).mean()
loss   = (-delta.clip(upper=0)).rolling(14).mean()
rs     = gain / loss.replace(0, 1e-8)
result = 100 - (100 / (1 + rs))
```

### Volume-based Indicators
```python
# Volume-Weighted Average Price (VWAP)
typical_price = (high + low + close) / 3
result        = (typical_price * volume).cumsum() / volume.cumsum()
```

## Error Handling
```python
# Always handle division safely
result = numerator / denominator.replace(0, 1e-8)

# Always use min_periods to avoid NaN at start
result = close.rolling(window=20, min_periods=1).mean()
```

## Important Notes
- Do NOT import external libraries (numpy, pandas are available)
- Do NOT use loops over rows (use vectorized pandas operations)
- Do NOT print or log anything
- result variable MUST be defined at end of script
- Series must have same index as close
