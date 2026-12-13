"""Read a JavaScript array/object literal as data (never executes it):
strings, numbers, true/false/null, arrays and objects with bare or quoted
keys. Anything else (calls, variables) is an error."""
import json
import re
import sys

TOKEN = re.compile(r'\s+|//[^\n]*|/\*.*?\*/|"(?:\\.|[^"\\])*"|\'(?:\\.|[^\'\\])*\'|-?\d+(?:\.\d+)?(?:[eE][-+]?\d+)?'
                   r'|[A-Za-z_$][\w$]*|[\[\]{}:,]', re.S)
ESCAPES = {"n": "\n", "t": "\t", "r": "\r", "b": "\b", "f": "\f", "v": "\v", "0": "\0"}


def unquote(text):
    body, out, i = text[1:-1], [], 0
    while i < len(body):
        ch = body[i]
        if ch != "\\":
            out.append(ch)
            i += 1
            continue
        nxt = body[i + 1]
        if nxt == "u":
            out.append(chr(int(body[i + 2:i + 6], 16)))
            i += 6
        elif nxt == "x":
            out.append(chr(int(body[i + 2:i + 4], 16)))
            i += 4
        elif nxt == "\n":
            i += 2
        else:
            out.append(ESCAPES.get(nxt, nxt))
            i += 2
    return "".join(out)


def parse(source, start):
    tokens, pos = [], start
    depth = 0
    while True:
        m = TOKEN.match(source, pos)
        if not m:
            raise ValueError(f"unexpected text at {pos}: {source[pos:pos + 40]!r}")
        pos = m.end()
        tok = m.group(0)
        if tok.isspace() or tok.startswith("//") or tok.startswith("/*"):
            continue
        tokens.append(tok)
        if tok in "[{":
            depth += 1
        elif tok in "]}":
            depth -= 1
            if not depth:
                break
    out, i = [], 0
    for i, tok in enumerate(tokens):
        if tok[0] in "\"'":
            out.append(json.dumps(unquote(tok)))
        elif tok in ("true", "false", "null") or tok in "[]{}:," or re.match(r"-?\d", tok):
            out.append(tok)
        elif i + 1 < len(tokens) and tokens[i + 1] == ":":
            out.append(json.dumps(tok))
        elif tok == "undefined":
            out.append("null")
        else:
            raise ValueError(f"not data: {tok}")
    text = "".join(out)
    text = re.sub(r",\s*([\]}])", r"\1", text)
    return json.loads(text)


if __name__ == "__main__":
    source = open(sys.argv[1], encoding="utf-8").read()
    result = {}
    for name, marker in (("lessons", "var lessons = ["), ("cards", "lessonsCards: [")):
        at = source.index(marker)
        result[name] = parse(source, source.index("[", at))
    json.dump(result, open(sys.argv[2], "w", encoding="utf-8"), ensure_ascii=False)
    print(len(result["lessons"]), len(result["cards"]))
