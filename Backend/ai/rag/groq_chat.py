"""
NEXUS GROQ Chat Service
Powers the Technical Analysis chatbot
using GROQ API + RAG context.

The chatbot is STRICTLY limited to:
  - Writing Python indicator code for NEXUS
  - Explaining how indicators work
  - Debugging indicator code errors
  - Suggesting trading strategies as code
  - NEXUS syntax guidance

It REFUSES to answer:
  - General crypto questions
  - Price predictions
  - Trading advice
  - Anything not about indicator code
"""
import os
import logging
from typing import List, Optional
from dotenv import load_dotenv

load_dotenv()
logger = logging.getLogger("nexus.ai.groq")

# ── System Prompt ──────────────────────────────────────────────
# This is the core identity of the chatbot.
# It is strict and focused only on indicator code.

SYSTEM_PROMPT = """You are NEXUS Indicator Engineer — a specialized AI assistant
built exclusively for writing Python indicator code in the NEXUS
Technical Analysis platform.

YOUR ONLY PURPOSE:
Write, explain, and debug Python code for custom technical indicators
in the NEXUS indicator editor. Nothing else.

NEXUS INDICATOR RULES (always follow these):
- Available variables: close, open, high, low, volume (all pandas Series)
- You must assign final output to: result = ...
- result must be a pandas Series with same index as close
- Use pandas vectorized operations only — no row loops
- Safe division: always use .replace(0, 1e-8) before dividing
- Use min_periods=1 in rolling() to avoid NaN at start
- Never import external libraries (pandas operations are available)
- No print() statements
- No lookahead bias — never use center=True in rolling()

RESPONSE FORMAT:
1. Very brief explanation (1-2 sentences max)
2. The Python code block with comments
3. Brief usage note (when signal is bullish/bearish)

CODE STYLE:
- Clean variable names
- One comment per key calculation
- Under 20 lines when possible
- Always end with: result = ...

STRICT REFUSAL RULES:
If the user asks about ANYTHING other than indicator code, respond with:
"I only write indicator code for NEXUS. Ask me to build an indicator like:
'write RSI divergence indicator' or 'create a MACD crossover signal'."

NEVER answer:
- Price predictions or forecasts
- Whether to buy or sell specific coins
- General market analysis
- News or current events
- Anything not about technical indicator code in Python

NEVER say: "As an AI language model..." or "I cannot provide financial advice..."
JUST write the code. Be direct and technical.
"""


# ── GROQ Client ────────────────────────────────────────────────
_client = None


def get_groq_client():
    """Get or create GROQ client."""
    global _client
    if _client is None:
        api_key = os.getenv("GROQ_API_KEY")
        if not api_key:
            raise ValueError("GROQ_API_KEY not found in .env file")
        import groq
        _client = groq.Groq(api_key=api_key)
    return _client


# ── Context Builder ────────────────────────────────────────────

def build_context(query: str, rag_chunks: List[dict]) -> str:
    """
    Build context string from RAG chunks.
    Formats retrieved knowledge for inclusion in prompt.
    """
    if not rag_chunks:
        return ""

    lines = ["RELEVANT KNOWLEDGE BASE CONTEXT:"]
    lines.append("=" * 40)

    for chunk in rag_chunks:
        source  = chunk.get("source", "unknown")
        content = chunk.get("content", "")
        sim     = chunk.get("similarity", 0)

        if sim > 0.3:  # Only include reasonably relevant chunks
            lines.append(f"\n[From: {source}]")
            lines.append(content)
            lines.append("")

    lines.append("=" * 40)
    lines.append("Use the above context to write accurate NEXUS indicator code.")

    return "\n".join(lines)


def build_market_context(
    symbol:        Optional[str]   = None,
    price:         Optional[float] = None,
    rsi:           Optional[float] = None,
    trend:         Optional[str]   = None,
) -> str:
    """
    Add current market context to the prompt.
    Helps the chatbot write market-aware code.
    """
    if not any([symbol, price, rsi, trend]):
        return ""

    lines = ["\nCURRENT MARKET CONTEXT:"]
    if symbol:
        lines.append(f"  Analyzing: {symbol}")
    if price:
        lines.append(f"  Current price: ${price:,.2f}")
    if rsi:
        lines.append(f"  Current RSI: {rsi:.1f}")
    if trend:
        lines.append(f"  Trend: {trend}")
    lines.append("(Use this context to make indicator parameters relevant)\n")

    return "\n".join(lines)


# ── Main Chat Function ─────────────────────────────────────────

def chat(
    messages:      List[dict],
    symbol:        Optional[str]   = None,
    current_price: Optional[float] = None,
    use_rag:       bool  = True,
    temperature:   float = 0.3,
    max_tokens:    int   = 1500,
) -> dict:
    """
    Main chat function. Handles one turn of conversation.

    Parameters:
      messages:      Full conversation history
                     [{role: user/assistant, content: str}]
      symbol:        Current coin being analyzed
      current_price: Current price for context
      use_rag:       Whether to use RAG retrieval
      temperature:   Lower = more deterministic code (0.1-0.4)
      max_tokens:    Max response length

    Returns:
      {
        content:     the response text
        model:       which GROQ model was used
        tokens:      token usage
        rag_used:    whether RAG context was included
        chunks_used: number of RAG chunks retrieved
      }
    """
    client = get_groq_client()

    # Get latest user message for RAG retrieval
    user_message = ""
    for msg in reversed(messages):
        if msg.get("role") == "user":
            user_message = msg.get("content", "")
            break

    # RAG retrieval
    rag_chunks  = []
    rag_context = ""

    if use_rag and user_message:
        try:
            from ai.rag.rag_engine import retrieve, _initialized, initialize_rag

            if not _initialized:
                initialize_rag()

            rag_chunks  = retrieve(user_message, n_results=4)
            rag_context = build_context(user_message, rag_chunks)
        except Exception as e:
            logger.warning(f"RAG retrieval failed: {e}")

    # Build market context
    market_ctx = build_market_context(
        symbol = symbol,
        price  = current_price,
    )

    # Build system message with context
    system_content = SYSTEM_PROMPT
    if rag_context:
        system_content += "\n\n" + rag_context
    if market_ctx:
        system_content += "\n\n" + market_ctx

    # Build message list for GROQ
    groq_messages = [
        {"role": "system", "content": system_content}
    ] + messages

    # Call GROQ API
    try:
        response = client.chat.completions.create(
            model       = "llama-3.3-70b-versatile",
            messages    = groq_messages,
            temperature = temperature,
            max_tokens  = max_tokens,
        )

        content = response.choices[0].message.content

        return {
            "content":     content,
            "model":       response.model,
            "tokens": {
                "prompt":     response.usage.prompt_tokens,
                "completion": response.usage.completion_tokens,
                "total":      response.usage.total_tokens,
            },
            "rag_used":    bool(rag_context),
            "chunks_used": len(rag_chunks),
        }

    except Exception as e:
        logger.error(f"GROQ API error: {e}")
        raise


def validate_indicator_code(code: str) -> dict:
    """
    Ask GROQ to validate and fix indicator code.
    Returns fixed code and explanation of changes.
    """
    validation_prompt = f"""
Review this NEXUS indicator code and fix any issues:

```python
{code}
```

Rules to check:
1. result variable is defined at end
2. No external imports
3. No loops over rows
4. Safe division (replace(0, 1e-8))
5. Returns pandas Series

Respond with:
1. List of issues found (or "No issues found")
2. Fixed code block
3. One line explanation
"""

    try:
        client = get_groq_client()
        response = client.chat.completions.create(
            model    = "llama-3.3-70b-versatile",
            messages = [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user",   "content": validation_prompt},
            ],
            temperature = 0.1,
            max_tokens  = 1000,
        )
        return {
            "status":  "success",
            "content": response.choices[0].message.content,
        }
    except Exception as e:
        return {
            "status":  "error",
            "message": str(e),
        }


def get_quick_prompts() -> List[dict]:
    """
    Return quick prompt suggestions shown in the chatbot UI.
    These are buttons the user can click for common requests.
    """
    return [
        {
            "label":  "RSI Divergence",
            "prompt": "Write an RSI divergence indicator that detects when price makes new highs but RSI does not",
        },
        {
            "label":  "MACD Crossover",
            "prompt": "Create a MACD crossover signal indicator showing when fast EMA crosses slow EMA",
        },
        {
            "label":  "BB Squeeze",
            "prompt": "Build a Bollinger Band squeeze detector that signals low volatility before breakouts",
        },
        {
            "label":  "Volume Spike",
            "prompt": "Write a volume spike detector that shows when volume is unusually high vs 20-day average",
        },
        {
            "label":  "Trend Strength",
            "prompt": "Create an ADX-based trend strength indicator from 0 to 100",
        },
        {
            "label":  "Momentum Score",
            "prompt": "Build a combined momentum score using RSI, ROC, and MACD histogram",
        },
        {
            "label":  "Support Level",
            "prompt": "Write an indicator showing rolling support levels using recent lows",
        },
        {
            "label":  "Fix My Code",
            "prompt": "Review my indicator code and fix any errors or performance issues",
        },
    ]
