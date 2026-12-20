import ast
import json
import subprocess
import sys
from dataclasses import dataclass

FORBIDDEN_NODES = (
    ast.Import,
    ast.ImportFrom,
    ast.Global,
    ast.Nonlocal,
    ast.AsyncFunctionDef,
    ast.AsyncFor,
    ast.AsyncWith,
    ast.With,
    ast.Await,
    ast.Yield,
    ast.YieldFrom,
)

FORBIDDEN_NAMES = {
    "__import__",
    "eval",
    "exec",
    "compile",
    "open",
    "input",
    "breakpoint",
    "getattr",
    "setattr",
    "delattr",
    "globals",
    "locals",
    "vars",
    "dir",
    "memoryview",
    "object",
    "type",
}

_RUNNER_SCRIPT = r"""
import io, json, sys, contextlib

def safe_range(*args):
    r = range(*args)
    if len(r) > 10000:
        raise ValueError("Range limit exceeded (max 10,000 steps in sandbox).")
    return r

SAFE_BUILTINS = {
    "print": print,
    "len": len,
    "range": safe_range,
    "sum": sum,
    "min": min,
    "max": max,
    "abs": abs,
    "round": round,
    "sorted": sorted,
    "enumerate": enumerate,
    "zip": zip,
    "int": int,
    "float": float,
    "str": str,
    "bool": bool,
    "list": list,
    "dict": dict,
    "tuple": tuple,
    "set": set,
    "True": True,
    "False": False,
    "None": None,
}

code = sys.stdin.read()
buf = io.StringIO()
try:
    namespace = {"__builtins__": SAFE_BUILTINS}
    with contextlib.redirect_stdout(buf):
        exec(compile(code, "<pyrex>", "exec"), namespace, namespace)
    print(json.dumps({"success": True, "stdout": buf.getvalue()[:4000], "error": None}))
except Exception as exc:
    print(json.dumps({"success": False, "stdout": buf.getvalue()[:4000], "error": f"{type(exc).__name__}: {exc}"}))
"""


@dataclass
class ExecutionResult:
    success: bool
    stdout: str
    error: str | None = None


def validate_ast(code: str) -> str | None:
    """Return an error string if the code contains disallowed syntax, else None."""
    if len(code) > 4000:
        return "Code exceeds 4,000 character limit."
    try:
        tree = ast.parse(code, mode="exec")
    except SyntaxError as exc:
        line_info = f"line {exc.lineno}" if exc.lineno else "syntax"
        return f"SyntaxError ({line_info}): {exc.msg}"

    for node in ast.walk(tree):
        if isinstance(node, FORBIDDEN_NODES):
            return f"Disallowed syntax in sandbox: {type(node).__name__}"
        if isinstance(node, ast.Name) and (
            node.id in FORBIDDEN_NAMES or node.id.startswith("__")
        ):
            return f"Access to '{node.id}' is not permitted in the sandbox."
        if isinstance(node, ast.Attribute) and node.attr.startswith("__"):
            return f"Access to dunder attribute '{node.attr}' is not permitted."
    return None


def execute_python_safely(code: str, timeout_seconds: float = 2.0) -> ExecutionResult:
    """Validate AST and execute beginner Python code in an isolated subprocess."""
    validation_error = validate_ast(code)
    if validation_error:
        return ExecutionResult(success=False, stdout="", error=validation_error)

    try:
        proc = subprocess.run(
            [sys.executable, "-I", "-X", "utf8", "-c", _RUNNER_SCRIPT],
            input=code,
            text=True,
            encoding="utf-8",
            capture_output=True,
            timeout=timeout_seconds,
        )
    except subprocess.TimeoutExpired:
        return ExecutionResult(
            success=False,
            stdout="",
            error="TimeoutError: Code took longer than 2 seconds (check for infinite loops!).",
        )

    if proc.returncode != 0 and not proc.stdout.strip():
        return ExecutionResult(
            success=False,
            stdout="",
            error=proc.stderr.strip() or "Execution failed in sandbox.",
        )

    try:
        data = json.loads(proc.stdout.strip().splitlines()[-1])
        return ExecutionResult(
            success=bool(data.get("success")),
            stdout=str(data.get("stdout", "")),
            error=data.get("error"),
        )
    except (json.JSONDecodeError, IndexError):
        return ExecutionResult(
            success=False,
            stdout="",
            error=proc.stderr.strip() or "Unexpected sandbox output.",
        )
