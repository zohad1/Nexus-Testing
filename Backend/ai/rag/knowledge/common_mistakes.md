# Common Mistakes and Fixes in NEXUS Indicators

## Error: result not defined
```python
# WRONG — forgot to assign to result
sma = close.rolling(20).mean()
# Missing: result = ...

# CORRECT
result = close.rolling(20).mean()
```

## Error: Cannot import numpy/scipy
```python
# WRONG — numpy not directly importable but available
import numpy as np  # This may not work
result = np.mean(close)

# CORRECT — use pandas built-ins
result = close.rolling(20).mean()
result = close.mean()  # whole series mean
```

## Error: Division by zero
```python
# WRONG — crashes when denominator is 0
result = (high - close) / (high - low)

# CORRECT — safe division
result = (high - close) / (high - low).replace(0, 1e-8)
```

## Error: Using loops (too slow)
```python
# WRONG — row-by-row loop
result_list = []
for i in range(len(close)):
    if close.iloc[i] > close.iloc[i-1]:
        result_list.append(1)
    else:
        result_list.append(-1)
result = pd.Series(result_list)

# CORRECT — vectorized
result = close.diff().apply(lambda x: 1 if x > 0 else -1)
```

## Error: Wrong Series index
```python
# WRONG — creating new series without matching index
result = pd.Series([1, 2, 3])  # index is 0,1,2 not dates

# CORRECT — keep same index as close
result = pd.Series([1, 2, 3], index=close.index[-3:])
# OR better: use vectorized operations that preserve index
result = close.rolling(3).mean()  # index automatically preserved
```

## Error: Using shift() incorrectly
```python
# WRONG — shifting wrong direction
result = close.shift(-1)  # This looks into the future (data leak)

# CORRECT — shift backward (look at past)
result = close.shift(1)   # Previous bar's close
```

## Error: NaN propagation
```python
# WRONG — too strict min_periods causes all NaN at start
result = close.rolling(window=200, min_periods=200).mean()
# Returns NaN for first 199 bars

# CORRECT — use min_periods=1 to get values from bar 1
result = close.rolling(window=20, min_periods=1).mean()
```

## Warning: Lookahead bias
```python
# RISKY — using future data accidentally
result = close.rolling(20, center=True).mean()  # center=True uses future bars

# SAFE — only use past data
result = close.rolling(20, center=False).mean()  # default
```

## Best Practices
1. Always assign final output to `result`
2. Use pandas vectorized operations not loops
3. Use .replace(0, 1e-8) before division
4. Use min_periods=1 in rolling unless you need full window
5. Test with short periods first (5 instead of 20)
6. Add comments explaining what the indicator measures
7. Keep code under 20 lines for readability
