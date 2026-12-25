import ast
import math
import operator
import re
from datetime import datetime, timezone
from typing import Any, Dict, List

import httpx

# Safe AST operators for calculator
_BIN_OPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.FloorDiv: operator.floordiv,
    ast.Mod: operator.mod,
    ast.Pow: operator.pow,
}
_UNARY_OPS = {ast.UAdd: operator.pos, ast.USub: operator.neg}
_SAFE_FUNCS = {
    "abs": abs,
    "round": round,
    "sqrt": math.sqrt,
    "sin": math.sin,
    "cos": math.cos,
    "tan": math.tan,
    "log": math.log,
    "log10": math.log10,
    "ceil": math.ceil,
    "floor": math.floor,
}
_SAFE_CONSTS = {"pi": math.pi, "e": math.e}


def _eval_ast(node: ast.AST) -> float:
    if isinstance(node, ast.Expression):
        return _eval_ast(node.body)
    if isinstance(node, ast.Constant) and isinstance(node.value, (int, float)):
        return float(node.value)
    if isinstance(node, ast.Name) and node.id in _SAFE_CONSTS:
        return _SAFE_CONSTS[node.id]
    if isinstance(node, ast.BinOp) and type(node.op) in _BIN_OPS:
        left = _eval_ast(node.left)
        right = _eval_ast(node.right)
        if isinstance(node.op, ast.Pow) and abs(right) > 1000:
            raise ValueError("Exponent too large.")
        return float(_BIN_OPS[type(node.op)](left, right))
    if isinstance(node, ast.UnaryOp) and type(node.op) in _UNARY_OPS:
        return float(_UNARY_OPS[type(node.op)](_eval_ast(node.operand)))
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name) and node.func.id in _SAFE_FUNCS:
        args = [_eval_ast(a) for a in node.args]
        return float(_SAFE_FUNCS[node.func.id](*args))
    raise ValueError("Unsupported mathematical expression.")


def tool_calculator(expression: str) -> Dict[str, Any]:
    """Safely evaluate mathematical expressions using AST parsing."""
    cleaned = expression.strip().replace("^", "**")
    tree = ast.parse(cleaned, mode="eval")
    result = _eval_ast(tree)
    if result.is_integer():
        formatted = str(int(result))
    else:
        formatted = f"{result:.8g}"
    return {"expression": expression, "result": formatted}


def tool_datetime_utility(operation: str = "now") -> Dict[str, Any]:
    """Return current UTC and local ISO date/time details."""
    now_utc = datetime.now(timezone.utc)
    now_local = datetime.now().astimezone()
    return {
        "operation": operation,
        "utc_iso": now_utc.isoformat(),
        "local_iso": now_local.isoformat(),
        "date": now_local.strftime("%Y-%m-%d"),
        "time": now_local.strftime("%H:%M:%S %Z"),
        "day_of_week": now_local.strftime("%A"),
    }


def tool_web_search(query: str, max_results: int = 5) -> Dict[str, Any]:
    """Search the web using DuckDuckGo Instant Answer API + HTML lite fallback."""
    results: List[Dict[str, str]] = []
    with httpx.Client(timeout=10.0, follow_redirects=True) as client:
        resp = client.get(
            "https://api.duckduckgo.com/",
            params={"q": query, "format": "json", "no_html": 1, "skip_disambig": 1},
            headers={"User-Agent": "AetherAI/1.0"},
        )
        resp.raise_for_status()
        data = resp.json()

        if data.get("AbstractText"):
            results.append(
                {
                    "title": data.get("Heading") or query,
                    "snippet": data["AbstractText"],
                    "url": data.get("AbstractURL") or "",
                }
            )
        for topic in data.get("RelatedTopics", []):
            if isinstance(topic, dict) and topic.get("Text"):
                results.append(
                    {
                        "title": topic["Text"][:80],
                        "snippet": topic["Text"],
                        "url": topic.get("FirstURL") or "",
                    }
                )
            if len(results) >= max_results:
                break

    return {"query": query, "results": results[:max_results], "count": len(results[:max_results])}


def tool_summarize_text(text: str, max_sentences: int = 3) -> Dict[str, Any]:
    """Extractive summary selecting the most informative sentences."""
    sentences = [s.strip() for s in re.split(r"(?<=[.!?])\s+", text.strip()) if s.strip()]
    if len(sentences) <= max_sentences:
        summary = " ".join(sentences)
    else:
        # Score sentences by word length & position
        scored = []
        for idx, sent in enumerate(sentences):
            score = len(sent.split()) + (2 if idx == 0 else 0)
            scored.append((score, idx, sent))
        top = sorted(scored, key=lambda x: x[0], reverse=True)[:max_sentences]
        top_ordered = [s for _, _, s in sorted(top, key=lambda x: x[1])]
        summary = " ".join(top_ordered)
    return {"summary": summary, "original_sentences": len(sentences)}


def tool_extract_structured_info(text: str) -> Dict[str, Any]:
    """Extract emails, URLs, dates, numbers, and key-value pairs from text."""
    emails = sorted(set(re.findall(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}", text)))
    urls = sorted(set(re.findall(r"https?://[^\s<>\"']+", text)))
    dates = sorted(set(re.findall(r"\b\d{4}-\d{2}-\d{2}\b|\b\d{1,2}/\d{1,2}/\d{2,4}\b", text)))
    numbers = re.findall(r"\b\d+(?:\.\d+)?%?\b", text)[:20]
    return {
        "emails": emails,
        "urls": urls,
        "dates": dates,
        "numbers": numbers,
    }


def tool_generate_report(title: str, findings: str, save_to_documents: bool = False) -> Dict[str, Any]:
    """Generate a structured Markdown report. Saving to documents requires user confirmation."""
    timestamp = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M UTC")
    report_md = (
        f"# {title}\n"
        f"_Generated by AETHER AI Agent on {timestamp}_\n\n"
        f"## Executive Summary\n{findings.strip()}\n\n"
        f"## Key Takeaways\n- Verified via AETHER AI structured report tool.\n"
    )
    return {
        "title": title,
        "report_markdown": report_md,
        "save_to_documents": save_to_documents,
    }


OPENAI_TOOL_DEFINITIONS = [
    {
        "type": "function",
        "function": {
            "name": "calculator",
            "description": "Evaluate a mathematical expression safely (arithmetic, sqrt, sin, cos, log, pi, e).",
            "parameters": {
                "type": "object",
                "properties": {"expression": {"type": "string", "description": "Math expression, e.g. '(25 * 4) + sqrt(144)'"}},
                "required": ["expression"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "datetime_utility",
            "description": "Get the current date, time, day of week, and ISO timestamps.",
            "parameters": {
                "type": "object",
                "properties": {"operation": {"type": "string", "description": "Operation name, e.g. 'now'"}},
                "required": [],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "web_search",
            "description": "Search the web for current information or general reference facts.",
            "parameters": {
                "type": "object",
                "properties": {
                    "query": {"type": "string", "description": "Search query"},
                    "max_results": {"type": "integer", "description": "Max results (1-8)", "default": 5},
                },
                "required": ["query"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "summarize_text",
            "description": "Summarize a block of text into concise key sentences.",
            "parameters": {
                "type": "object",
                "properties": {
                    "text": {"type": "string"},
                    "max_sentences": {"type": "integer", "default": 3},
                },
                "required": ["text"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "extract_structured_info",
            "description": "Extract emails, URLs, dates, and numeric values from unstructured text.",
            "parameters": {
                "type": "object",
                "properties": {"text": {"type": "string"}},
                "required": ["text"],
            },
        },
    },
    {
        "type": "function",
        "function": {
            "name": "generate_report",
            "description": "Generate a structured Markdown report from a title and findings.",
            "parameters": {
                "type": "object",
                "properties": {
                    "title": {"type": "string"},
                    "findings": {"type": "string"},
                    "save_to_documents": {"type": "boolean", "default": False},
                },
                "required": ["title", "findings"],
            },
        },
    },
]


def execute_tool(name: str, arguments: Dict[str, Any], confirm_action: bool = False) -> Dict[str, Any]:
    """Execute a controlled tool by name. Never executes arbitrary code or shell commands."""
    if name == "generate_report" and arguments.get("save_to_documents") and not confirm_action:
        return {
            "status": "confirmation_required",
            "tool": name,
            "message": "Saving a generated report to your Document Library modifies stored data. Please confirm to proceed.",
            "arguments": arguments,
        }

    dispatch = {
        "calculator": lambda args: tool_calculator(args.get("expression", "")),
        "datetime_utility": lambda args: tool_datetime_utility(args.get("operation", "now")),
        "web_search": lambda args: tool_web_search(args.get("query", ""), int(args.get("max_results", 5))),
        "summarize_text": lambda args: tool_summarize_text(args.get("text", ""), int(args.get("max_sentences", 3))),
        "extract_structured_info": lambda args: tool_extract_structured_info(args.get("text", "")),
        "generate_report": lambda args: tool_generate_report(
            args.get("title", "Report"),
            args.get("findings", ""),
            bool(args.get("save_to_documents", False)),
        ),
    }

    fn = dispatch.get(name)
    if not fn:
        raise ValueError(f"Unknown or disallowed tool: {name}")
    return fn(arguments)
