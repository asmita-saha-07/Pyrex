import ast
import ctypes
import json
import os
import subprocess
import sys
import tempfile
import threading
from dataclasses import dataclass

# Limit concurrent sandbox subprocesses to protect server CPU/RAM
_SANDBOX_SEMAPHORE = threading.Semaphore(4)

_MATCH_NODES: tuple[type[ast.AST], ...] = tuple(
    getattr(ast, name)
    for name in (
        "Match",
        "MatchValue",
        "MatchSingleton",
        "MatchSequence",
        "MatchMapping",
        "MatchClass",
        "MatchStar",
        "MatchAs",
        "MatchOr",
    )
    if hasattr(ast, name)
)

FORBIDDEN_NODES = (
    ast.Import,
    ast.ImportFrom,
    ast.AsyncFunctionDef,
    ast.AsyncFor,
    ast.AsyncWith,
    ast.With,
    ast.Await,
    ast.Yield,
    ast.YieldFrom,
    ast.GeneratorExp,
) + _MATCH_NODES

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
    "classmethod",
    "staticmethod",
    "super",
    "property",
    "help",
    "license",
    "credits",
    "copyright",
}

# Safe dunder method definitions allowed on beginner OOP classes
ALLOWED_DUNDER_METHODS = {
    "__init__",
    "__str__",
    "__repr__",
    "__len__",
    "__eq__",
    "__ne__",
    "__lt__",
    "__le__",
    "__gt__",
    "__ge__",
    "__add__",
    "__sub__",
    "__mul__",
    "__contains__",
    "__iter__",
    "__next__",
    "__getitem__",
    "__setitem__",
    "__bool__",
    "__hash__",
}

# Introspection & frame-walking attributes that enable sandbox escape via exceptions/generators/format
FORBIDDEN_ATTRS = {
    "format_map",
    "mro",
    "subclasses",
    "tb_frame",
    "tb_next",
    "f_globals",
    "f_locals",
    "f_builtins",
    "f_back",
    "f_code",
    "gi_frame",
    "gi_code",
    "cr_frame",
    "cr_code",
    "ag_frame",
    "ag_code",
    "func_globals",
    "func_code",
    "co_consts",
}

# Isolated runner script:
# - Rewrites **, *, and .format() via AST before execution so variable exponents,
#   sequence-repetition bombs, and dynamically constructed format-string attribute
#   traversals are all blocked at runtime.
# - Keeps all helper functions in an isolated globals dict with zero stdlib modules.
# - Supports beginner OOP classes via a guarded __build_class__ (no custom metaclasses
#   or unsafe base classes) and 1-argument type().
# - Clears module globals before invoking user code in an isolated exec frame.
_RUNNER_SCRIPT = r"""
import ast, io, json, sys

if hasattr(sys, "set_int_max_str_digits"):
    sys.set_int_max_str_digits(1000)
sys.setrecursionlimit(200)

try:
    import resource
    # Cap virtual memory (256 MB) and CPU time (2s) on POSIX hosts
    resource.setrlimit(resource.RLIMIT_CPU, (2, 2))
    resource.setrlimit(resource.RLIMIT_AS, (256 * 1024 * 1024, 256 * 1024 * 1024))
except Exception:
    pass


class _BoundedStringIO(io.StringIO):
    def __init__(self, max_chars=8000):
        super().__init__()
        self._max = max_chars
        self._count = 0

    def write(self, s):
        if not isinstance(s, str):
            s = str(s)
        if self._count + len(s) > self._max:
            remaining = max(0, self._max - self._count)
            if remaining:
                super().write(s[:remaining])
                self._count += remaining
            raise MemoryError("Output limit exceeded (max 8,000 characters in sandbox).")
        self._count += len(s)
        return super().write(s)


class _SandboxTransformer(ast.NodeTransformer):
    def visit_BinOp(self, node):
        self.generic_visit(node)
        if isinstance(node.op, ast.Pow):
            return ast.copy_location(
                ast.Call(
                    func=ast.Name(id="_pyrex_safe_pow", ctx=ast.Load()),
                    args=[node.left, node.right],
                    keywords=[],
                ),
                node,
            )
        if isinstance(node.op, ast.Mult):
            return ast.copy_location(
                ast.Call(
                    func=ast.Name(id="_pyrex_safe_mul", ctx=ast.Load()),
                    args=[node.left, node.right],
                    keywords=[],
                ),
                node,
            )
        return node

    def visit_Call(self, node):
        self.generic_visit(node)
        if isinstance(node.func, ast.Attribute) and node.func.attr == "format":
            return ast.copy_location(
                ast.Call(
                    func=ast.Name(id="_pyrex_safe_format", ctx=ast.Load()),
                    args=[node.func.value, *node.args],
                    keywords=node.keywords,
                ),
                node,
            )
        return node


# Build helper functions in an isolated globals dict containing ZERO stdlib modules
_helper_ns = {
    "__builtins__": {},
    "_range": range,
    "_len": len,
    "_pow": pow,
    "_type": type,
    "_orig_build_class": __build_class__,
    "_user_classes": set(),
    "_ValueError": ValueError,
    "_TypeError": TypeError,
    "_MemoryError": MemoryError,
    "_abs": abs,
    "_isinstance": isinstance,
    "_int": int,
    "_float": float,
    "_str": str,
    "_bytes": bytes,
    "_list": list,
    "_tuple": tuple,
}
exec(
    "def safe_range(*args):\n"
    "    r = _range(*args)\n"
    "    if _len(r) > 10000:\n"
    "        raise _ValueError('Range limit exceeded (max 10,000 steps in sandbox).')\n"
    "    return r\n"
    "def safe_pow(a, b, mod=None):\n"
    "    if mod is None and _isinstance(b, (_int, _float)) and _abs(b) > 1000:\n"
    "        raise _ValueError('Exponent too large in sandbox (max 1000).')\n"
    "    return _pow(a, b) if mod is None else _pow(a, b, mod)\n"
    "def safe_mul(a, b):\n"
    "    if _isinstance(a, (_str, _bytes, _list, _tuple)) and _isinstance(b, _int):\n"
    "        if _len(a) * _abs(b) > 200000:\n"
    "            raise _MemoryError('Sequence repetition exceeds sandbox memory limit.')\n"
    "    elif _isinstance(b, (_str, _bytes, _list, _tuple)) and _isinstance(a, _int):\n"
    "        if _len(b) * _abs(a) > 200000:\n"
    "            raise _MemoryError('Sequence repetition exceeds sandbox memory limit.')\n"
    "    return a * b\n"
    "def safe_type(*args):\n"
    "    if _len(args) != 1:\n"
    "        raise _TypeError('type() only accepts 1 argument in the sandbox.')\n"
    "    return _type(args[0])\n"
    "def safe_build_class(func, name, *bases, **kwds):\n"
    "    if kwds:\n"
    "        raise _TypeError('Custom metaclasses or class keywords are not permitted in the sandbox.')\n"
    "    for b in bases:\n"
    "        if b not in _user_classes:\n"
    "            raise _TypeError('Inheriting from built-in or external types is not permitted in the sandbox.')\n"
    "    cls = _orig_build_class(func, name, *bases)\n"
    "    _user_classes.add(cls)\n"
    "    return cls\n"
    "def _validate_format_string(fmt):\n"
    "    i = 0\n"
    "    n = _len(fmt)\n"
    "    while i < n:\n"
    "        ch = fmt[i]\n"
    "        if ch == '{':\n"
    "            if i + 1 < n and fmt[i + 1] == '{':\n"
    "                i += 2\n"
    "                continue\n"
    "            depth = 1\n"
    "            j = i + 1\n"
    "            while j < n and depth > 0:\n"
    "                if fmt[j] == '{':\n"
    "                    depth += 1\n"
    "                elif fmt[j] == '}':\n"
    "                    depth -= 1\n"
    "                j += 1\n"
    "            inner = fmt[i + 1 : j - 1]\n"
    "            field = inner.split('!', 1)[0].split(':', 1)[0]\n"
    "            if '.' in field or '[' in field or ']' in field or '__' in field:\n"
    "                raise _ValueError('Format-string attribute or index lookup is not permitted in the sandbox.')\n"
    "            spec = inner.split(':', 1)[1] if ':' in inner else ''\n"
    "            if '{' in spec:\n"
    "                _validate_format_string(spec)\n"
    "            i = j\n"
    "            continue\n"
    "        i += 1\n"
    "def safe_format(obj, *args, **kwargs):\n"
    "    if _isinstance(obj, _str):\n"
    "        _validate_format_string(obj)\n"
    "        out = _str.format(obj, *args, **kwargs)\n"
    "        if _len(out) > 10000:\n"
    "            raise _MemoryError('Formatted string exceeds sandbox size limit.')\n"
    "        return out\n"
    "    raise _TypeError('format() is only permitted on strings in the sandbox.')\n",
    _helper_ns,
    _helper_ns,
)

SAFE_BUILTINS = {
    "__build_class__": _helper_ns["safe_build_class"],
    "print": print,
    "len": len,
    "range": _helper_ns["safe_range"],
    "pow": _helper_ns["safe_pow"],
    "type": _helper_ns["safe_type"],
    "_pyrex_safe_pow": _helper_ns["safe_pow"],
    "_pyrex_safe_mul": _helper_ns["safe_mul"],
    "_pyrex_safe_format": _helper_ns["safe_format"],
    "sum": sum,
    "min": min,
    "max": max,
    "abs": abs,
    "round": round,
    "divmod": divmod,
    "bin": bin,
    "hex": hex,
    "oct": oct,
    "repr": repr,
    "callable": callable,
    "iter": iter,
    "next": next,
    "sorted": sorted,
    "reversed": reversed,
    "enumerate": enumerate,
    "zip": zip,
    "map": map,
    "filter": filter,
    "any": any,
    "all": all,
    "chr": chr,
    "ord": ord,
    "isinstance": isinstance,
    "int": int,
    "float": float,
    "str": str,
    "bool": bool,
    "bytes": bytes,
    "bytearray": bytearray,
    "complex": complex,
    "slice": slice,
    "list": list,
    "dict": dict,
    "tuple": tuple,
    "set": set,
    "frozenset": frozenset,
    "Exception": Exception,
    "ValueError": ValueError,
    "TypeError": TypeError,
    "ZeroDivisionError": ZeroDivisionError,
    "IndexError": IndexError,
    "KeyError": KeyError,
    "AttributeError": AttributeError,
    "NameError": NameError,
    "RuntimeError": RuntimeError,
    "StopIteration": StopIteration,
    "AssertionError": AssertionError,
    "ArithmeticError": ArithmeticError,
    "LookupError": LookupError,
    "True": True,
    "False": False,
    "None": None,
}

_exec_ns = {"__builtins__": {}, "_exec": exec}
exec("def _run_isolated(compiled, ns):\n    _exec(compiled, ns, ns)\n", _exec_ns, _exec_ns)
_run_isolated = _exec_ns["_run_isolated"]

def _main():
    _sys = sys
    _json = json
    _ast = ast
    _compile = compile
    _buf = _BoundedStringIO(8000)
    _runner = _run_isolated
    _safe_builtins = SAFE_BUILTINS
    _transformer = _SandboxTransformer()
    _code = _sys.stdin.read()

    _orig_stdout = _sys.stdout
    try:
        _tree = _ast.parse(_code, mode="exec")
        _tree = _transformer.visit(_tree)
        _ast.fix_missing_locations(_tree)
        _compiled = _compile(_tree, "<pyrex>", "exec")
        # Clear module globals right before executing untrusted code
        globals().clear()
        _namespace = {"__builtins__": _safe_builtins, "__name__": "__main__"}
        _sys.stdout = _buf
        _runner(_compiled, _namespace)
        _sys.stdout = _orig_stdout
        _orig_stdout.write(
            _json.dumps({"success": True, "stdout": _buf.getvalue()[:4000], "error": None})
        )
    except BaseException as exc:
        _sys.stdout = _orig_stdout
        _orig_stdout.write(
            _json.dumps(
                {
                    "success": False,
                    "stdout": _buf.getvalue()[:4000],
                    "error": f"{type(exc).__name__}: {exc}",
                }
            )
        )

_main()
"""


@dataclass
class ExecutionResult:
    success: bool
    stdout: str
    error: str | None = None


def _clean_subprocess_env() -> dict[str, str]:
    """Return a minimal env stripped of all backend secrets (DB URIs, API/JWT keys)."""
    clean: dict[str, str] = {
        "PYTHONIOENCODING": "utf-8",
        "PYTHONNOUSERSITE": "1",
        "PYTHONDONTWRITEBYTECODE": "1",
    }
    # Preserve minimal Windows/POSIX OS runtime vars needed for Python startup
    for key in ("SYSTEMROOT", "WINDIR", "PATH", "TEMP", "TMP"):
        val = os.environ.get(key)
        if val:
            clean[key] = val
    return clean


def _create_windows_memory_job(max_memory_bytes: int = 256 * 1024 * 1024) -> int | None:
    """Create a Windows Job Object capping child process memory & killing on handle close."""
    if os.name != "nt":
        return None
    try:
        kernel32 = ctypes.windll.kernel32
        kernel32.CreateJobObjectW.restype = ctypes.c_void_p
        kernel32.CreateJobObjectW.argtypes = [ctypes.c_void_p, ctypes.c_wchar_p]
        kernel32.SetInformationJobObject.restype = ctypes.c_bool
        kernel32.SetInformationJobObject.argtypes = [
            ctypes.c_void_p,
            ctypes.c_int,
            ctypes.c_void_p,
            ctypes.c_uint32,
        ]
        kernel32.CloseHandle.argtypes = [ctypes.c_void_p]

        class _IO_COUNTERS(ctypes.Structure):
            _fields_ = [
                ("ReadOperationCount", ctypes.c_uint64),
                ("WriteOperationCount", ctypes.c_uint64),
                ("OtherOperationCount", ctypes.c_uint64),
                ("ReadTransferCount", ctypes.c_uint64),
                ("WriteTransferCount", ctypes.c_uint64),
                ("OtherTransferCount", ctypes.c_uint64),
            ]

        class _JOBOBJECT_BASIC_LIMIT_INFORMATION(ctypes.Structure):
            _fields_ = [
                ("PerProcessUserTimeLimit", ctypes.c_int64),
                ("PerJobUserTimeLimit", ctypes.c_int64),
                ("LimitFlags", ctypes.c_uint32),
                ("MinimumWorkingSetSize", ctypes.c_size_t),
                ("MaximumWorkingSetSize", ctypes.c_size_t),
                ("ActiveProcessLimit", ctypes.c_uint32),
                ("Affinity", ctypes.c_size_t),
                ("PriorityClass", ctypes.c_uint32),
                ("SchedulingClass", ctypes.c_uint32),
            ]

        class _JOBOBJECT_EXTENDED_LIMIT_INFORMATION(ctypes.Structure):
            _fields_ = [
                ("BasicLimitInformation", _JOBOBJECT_BASIC_LIMIT_INFORMATION),
                ("IoInfo", _IO_COUNTERS),
                ("ProcessMemoryLimit", ctypes.c_size_t),
                ("JobMemoryLimit", ctypes.c_size_t),
                ("PeakProcessMemoryUsed", ctypes.c_size_t),
                ("PeakJobMemoryUsed", ctypes.c_size_t),
            ]

        job = kernel32.CreateJobObjectW(None, None)
        if not job:
            return None

        info = _JOBOBJECT_EXTENDED_LIMIT_INFORMATION()
        # JOB_OBJECT_LIMIT_PROCESS_MEMORY (0x100) | JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE (0x2000)
        info.BasicLimitInformation.LimitFlags = 0x00000100 | 0x00002000
        info.ProcessMemoryLimit = max_memory_bytes
        # JobObjectExtendedLimitInformation = 9
        ok = kernel32.SetInformationJobObject(job, 9, ctypes.byref(info), ctypes.sizeof(info))
        if not ok:
            kernel32.CloseHandle(job)
            return None
        return int(job)
    except Exception:
        return None


def _assign_process_to_job(job_handle: int, process_handle: int) -> bool:
    if os.name != "nt":
        return False
    try:
        kernel32 = ctypes.windll.kernel32
        kernel32.AssignProcessToJobObject.restype = ctypes.c_bool
        kernel32.AssignProcessToJobObject.argtypes = [ctypes.c_void_p, ctypes.c_void_p]
        return bool(kernel32.AssignProcessToJobObject(ctypes.c_void_p(job_handle), ctypes.c_void_p(process_handle)))
    except Exception:
        return False


def _close_windows_handle(handle: int | None) -> None:
    if os.name != "nt" or not handle:
        return
    try:
        kernel32 = ctypes.windll.kernel32
        kernel32.CloseHandle.argtypes = [ctypes.c_void_p]
        kernel32.CloseHandle(ctypes.c_void_p(handle))
    except Exception:
        pass


def validate_ast(code: str) -> str | None:
    """Return an error string if the code contains disallowed syntax or resource bombs, else None."""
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
        if isinstance(node, ast.ClassDef):
            if node.keywords:
                return "Custom metaclasses or class keywords are not permitted in the sandbox."
            if node.name.startswith("__"):
                return f"Class name '{node.name}' is not permitted in the sandbox."
        if isinstance(node, ast.FunctionDef):
            if node.name.startswith("__") and node.name not in ALLOWED_DUNDER_METHODS:
                return f"Defining dunder method '{node.name}' is not permitted in the sandbox."
        if isinstance(node, ast.Name) and (
            node.id in FORBIDDEN_NAMES or node.id.startswith("__") or node.id.startswith("_pyrex_safe_")
        ):
            return f"Access to '{node.id}' is not permitted in the sandbox."
        if isinstance(node, ast.Attribute):
            if node.attr.startswith("__") or node.attr in FORBIDDEN_ATTRS:
                return f"Access to attribute '{node.attr}' is not permitted in the sandbox."
        # Block format-string dunder/introspection traversal like "{0.__globals__}".format(...)
        if isinstance(node, ast.Constant) and isinstance(node.value, str):
            if ".__" in node.value or "[__" in node.value or "['__" in node.value or '["__' in node.value:
                if "{" in node.value and "}" in node.value:
                    return "Format-string attribute introspection is not permitted in the sandbox."
        # Guard against trivial exponentiation & sequence-multiplication memory bombs
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Pow):
            if isinstance(node.right, ast.Constant) and isinstance(node.right.value, (int, float)):
                if abs(node.right.value) > 1000:
                    return "Exponent exceeds sandbox limit (max 1,000)."
        if isinstance(node, ast.AugAssign) and isinstance(node.op, ast.Pow):
            if isinstance(node.value, ast.Constant) and isinstance(node.value.value, (int, float)):
                if abs(node.value.value) > 1000:
                    return "Exponent exceeds sandbox limit (max 1,000)."
        if isinstance(node, ast.BinOp) and isinstance(node.op, ast.Mult):
            for operand in (node.left, node.right):
                if isinstance(operand, ast.Constant) and isinstance(operand.value, int) and abs(operand.value) > 100_000:
                    if isinstance(node.left, (ast.Constant, ast.List, ast.Tuple)) or isinstance(
                        node.right, (ast.Constant, ast.List, ast.Tuple)
                    ):
                        if any(
                            isinstance(side, (ast.List, ast.Tuple))
                            or (isinstance(side, ast.Constant) and isinstance(side.value, (str, bytes)))
                            for side in (node.left, node.right)
                        ):
                            return "Sequence repetition exceeds sandbox memory limit."
    return None


def execute_python_safely(code: str, timeout_seconds: float = 2.0) -> ExecutionResult:
    """Validate AST and execute beginner Python code in an isolated, secret-free subprocess."""
    validation_error = validate_ast(code)
    if validation_error:
        return ExecutionResult(success=False, stdout="", error=validation_error)

    acquired = _SANDBOX_SEMAPHORE.acquire(timeout=3.0)
    if not acquired:
        return ExecutionResult(
            success=False,
            stdout="",
            error="Sandbox is busy right now. Please retry in a moment.",
        )

    job_handle: int | None = None
    proc: subprocess.Popen[str] | None = None
    try:
        job_handle = _create_windows_memory_job(256 * 1024 * 1024)
        proc = subprocess.Popen(
            [sys.executable, "-I", "-X", "utf8", "-c", _RUNNER_SCRIPT],
            stdin=subprocess.PIPE,
            stdout=subprocess.PIPE,
            stderr=subprocess.PIPE,
            text=True,
            encoding="utf-8",
            env=_clean_subprocess_env(),
            cwd=tempfile.gettempdir(),
        )
        if job_handle is not None and hasattr(proc, "_handle"):
            _assign_process_to_job(job_handle, int(proc._handle))

        stdout_text, _ = proc.communicate(input=code, timeout=timeout_seconds)
        returncode = proc.returncode
    except subprocess.TimeoutExpired:
        if proc is not None:
            proc.kill()
            try:
                proc.communicate(timeout=1.0)
            except Exception:
                pass
        return ExecutionResult(
            success=False,
            stdout="",
            error="TimeoutError: Code took longer than 2 seconds (check for infinite loops!).",
        )
    finally:
        _close_windows_handle(job_handle)
        _SANDBOX_SEMAPHORE.release()

    if returncode != 0 and not stdout_text.strip():
        return ExecutionResult(
            success=False,
            stdout="",
            error="MemoryError: Process exceeded sandbox memory or execution limit."
            if os.name == "nt" and returncode not in (0, 1)
            else "Execution failed in sandbox.",
        )

    try:
        data = json.loads(stdout_text.strip().splitlines()[-1])
        return ExecutionResult(
            success=bool(data.get("success")),
            stdout=str(data.get("stdout", "")),
            error=data.get("error"),
        )
    except (json.JSONDecodeError, IndexError):
        return ExecutionResult(
            success=False,
            stdout="",
            error="Unexpected sandbox output.",
        )
