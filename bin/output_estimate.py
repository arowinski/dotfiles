"""Output tokens of a subagent model call, estimated from what it wrote.

Subagent transcripts record only the stream's opening output count (5-35 tokens per call), so
the count comes from the call's content blocks: visible text and tool input at 2.04 chars per
token, thinking from its signature length, since the thinking text itself isn't kept. Calibrated
2026-10-18 on 7 days of main-session calls, whose counts are complete (signature fit r = 0.994);
checked against 5 headless runs' true totals: +3.7% overall, -7% to +32% per agent.
"""

import json

VISIBLE_CHARS_PER_TOKEN = 2.04
THINKING_TOKENS_PER_SIGNATURE_CHAR = 0.2733
THINKING_OFFSET = 228


def written(block):
    """(visible chars, thinking signature chars) of one content block."""
    kind = block.get("type")
    if kind == "text":
        return len(block.get("text", "")), 0
    if kind == "tool_use":
        return len(json.dumps(block.get("input") or {}, ensure_ascii=False)), 0
    if kind == "thinking":
        return 0, len(block.get("signature") or "")
    return 0, 0


def output_tokens(recorded, chars, signature):
    thinking = max(0, signature * THINKING_TOKENS_PER_SIGNATURE_CHAR - THINKING_OFFSET)
    return max(recorded, round(chars / VISIBLE_CHARS_PER_TOKEN + thinking))


class Calls:
    """Accumulates a transcript's assistant lines, which repeat one API message once per content
    block, into one estimate per message id."""

    def __init__(self):
        self.by_id = {}

    def add(self, msg):
        call = self.by_id.setdefault(msg["id"], {"recorded": 0, "chars": 0, "signature": 0})
        call["recorded"] = max(call["recorded"], (msg.get("usage") or {}).get("output_tokens") or 0)
        for block in msg.get("content") or []:
            if isinstance(block, dict):
                chars, signature = written(block)
                call["chars"] += chars
                call["signature"] += signature

    def output(self, msg_id):
        call = self.by_id[msg_id]
        return output_tokens(call["recorded"], call["chars"], call["signature"])
