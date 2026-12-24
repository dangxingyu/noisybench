"""Conservative post hoc answer extraction (Python 3.11, stdlib only).

extract(raw, kind, options) -> str | None

Order of work:
  1. Anything valid under the published strict rule is returned unchanged.
  2. Otherwise a commitment must sit on the first or final non-blank line.
  3. The rest of the reply is then searched for evidence against it. Competing
     choices, revisions and negations all give None.

The reply is only ever treated as inert text. The function has no access to
gold answers, tasks, arms or models.
"""

import json
import re
import unicodedata
from typing import NamedTuple

MAX_CHARS = 200_000  # applies only to replies that fail the strict rule

_CODE = re.compile(r"[A-Z0-9]{4}")
_NON_ANSWER_CODES = {"NONE", "NULL"}

# Markup that may wrap a value. Bounded repeats keep matching cheap.
_OPENW = r"(?:\\boxed\{|[*_`\"'“‘(\[{$]){0,6}"
_CLOSEW = r"[*_`\"'”’)\]}$]{0,6}"

_OPENING = re.compile(r"[*_`\"'“‘(]{0,6}")
_MIRROR = {"(": ")", "“": "”", "‘": "’"}

_BULLET = re.compile(r"(?:[-*+•>#]{1,6}|\d{1,3}[.)])\s+")
_FENCE = re.compile(r"(`{3,}|~{3,})[ \t]*[A-Za-z0-9_-]*")

_LABEL = re.compile(
    r"[*_]{0,3}(?:(?:my|the)\s+)?(?:(?:final|best|correct)\s+)?"
    r"(?:answer|choice|guess)"
    r"(?:[*_]{0,3}\s*:|\s+is\b\s*:?)[*_]{0,3}\s+",
    re.IGNORECASE,
)

# What may separate a value from a same-line caveat or option text. A comma is
# deliberately absent ("B, A"), as is plain whitespace ("A guess", "A is wrong").
_DELIMITER = re.compile(r"\s*[.:;)](?=\s|$)|\s+[-–—]{1,2}(?=\s)|\s*—")
_PARENTHESIS = re.compile(r"\s*\(([^()]*(?:\([^()]*\)[^()]*)*)\)(.*)$")

# Unwrapped letters that read as algebra: "E - V + F = 2", "E: 30".
_MATH_ANY = re.compile(r"\s*[-–−]\s*(?:\d|[A-Za-z](?:\s+[=+\-−×/]|=))")
_MATH_E = re.compile(
    r"\s*(?:\([^()]*\))?\s*[:\-–—−]?\s*"
    r"(?:\d|[=≥≤<>×+*/^−]|[A-Za-z](?:\s+[=+\-−×/]|=))"
)

_NEGATIVE_TAIL = re.compile(
    r"\W*(?:(?:is|it's|this|that|probably|clearly|definitely|likely|certainly)\W+){0,3}"
    r"(?:wrong|incorrect|false|impossible|eliminated|excluded|rejected|unlikely"
    r"|ruled\s+out"
    r"|not\s+(?:(?:the|a|an|my)\s+)?(?:(?:correct|right|final|valid)\s+)?"
    r"(?:answer|choice|option|correct|possible|it))\b(?!\s+to\b)",
    re.IGNORECASE,
)
_NOT_RIGHT_TAIL = re.compile(r"\W*(?:(?:is|this|that)\W+){0,2}not\s+right\b", re.IGNORECASE)

# Text directly before a final-line value that stops it being a commitment.
_BAD_LEAD = re.compile(
    r"\b(?:not|wrong|incorrect|eliminated?|rul(?:e|ed|ing)\s+out|reject(?:ed)?"
    r"|excluded?|example|format)(?:\s+(?:answer|option|choice|is|are|be)){0,3}\s*:$"
    r"|\b(?:not|and|or|of|by|than|the|symbol|variable|denoted|equals)$",
    re.IGNORECASE,
)

_REVISION = re.compile(
    r"\bon\s(?:second|further)\s(?:thought|reflection)\b"
    r"|\bchang(?:e|ed|ing)\smy\s(?:mind|answer|choice|guess)\b"
    r"|\b(?:scratch|strike)\sthat\b"
    r"|\bcorrection\s?[:,—–-]"
    r"|\b(?:take|took)\s(?:that|it)\sback\b"
    r"|\b(?:disregard|ignore)\s(?:that|this|my|the\s(?:above|previous|first|earlier))\b"
    r"|\blet\sme\s(?:revise|reconsider|correct|rethink|redo)\b"
    r"|\brevis(?:e|ed|ing)\s(?:my\s|the\s)?(?:final\s)?(?:answer|choice|guess)\b"
    r"|\bupdated\s(?:answer|choice|guess)\b"
    r"|\bi\s(?:meant|misspoke)\b"
    r"|\bwait\s?[,.:;!—–-]"
    r"|\bnot\s(?:my|a|an|the)\s(?:final\s|actual\s|real\s)?answer\b"
    r"|\banswer\s?[*_]{0,3}:[*_]{0,3}\s?(?:none|neither|both|unknown|n/a|null)\b",
    re.IGNORECASE,
)


class _Commit(NamedTuple):
    value: str
    tails: tuple[str, ...]
    wrapped: bool
    strong: bool  # may be chosen; weak ones only count as conflicts
    negated: bool


def _json_string(text):
    """Decode text if the whole of it is one JSON string, else None."""
    if not text.startswith('"'):
        return None
    try:
        value = json.loads(text)
    except (ValueError, RecursionError):
        return None
    return value if isinstance(value, str) else None


def _legal(value, kind, options):
    if kind == "text4":
        return _CODE.fullmatch(value) is not None
    return value in options


def _has_hidden_characters(text):
    return any(
        ch not in "\t\n\r" and unicodedata.category(ch) in {"Cc", "Cf", "Cs"}
        for ch in text
    )


def _read_lines(text):
    """Return [(line, fenced, blank_before)], or None for unusable fences.

    A fenced block must be closed and hold exactly one non-blank line.
    """
    result = []
    blank = False
    source = iter(text.splitlines())
    for original in source:
        line = original.strip()
        if not line:
            blank = True
            continue
        if not line.startswith(("```", "~~~")):
            result.append((line, False, blank))
            blank = False
            continue
        opening = _FENCE.fullmatch(line)
        if opening is None:
            return None
        body = []
        for inner in source:
            inner = inner.strip()
            if inner == opening.group(1):
                break
            if inner:
                body.append(inner)
        else:
            return None
        if len(body) != 1:
            return None
        result.append((body[0], True, blank))
        blank = False
    return result


def _split_tail(rest):
    """Split what follows a value into caveat parts; None if not a caveat."""
    if not rest.strip():
        return ()
    delimiter = _DELIMITER.match(rest)
    if delimiter:
        tail = rest[delimiter.end():].strip()
        return (tail,) if tail else ()
    bracket = _PARENTHESIS.match(rest)
    if bracket:
        after = bracket.group(2).strip()
        if not after or after[0] in ".,:;!-–—":
            return tuple(part for part in (bracket.group(1).strip(), after) if part)
    return None


def _parse_value(line, kind, value_re, fenced):
    opening = _OPENING.match(line).group()
    found = value_re.match(line, len(opening))
    if found is None:
        return None
    value = found.group()
    closing = "".join(_MIRROR.get(ch, ch) for ch in reversed(opening))
    wrapped = bool(opening) or fenced

    tails = None
    rest = ""
    # Punctuation can sit inside the wrapper: "**A.** text".
    for punctuation in ("", ".", ":", ")") if closing else ("",):
        end = punctuation + closing
        if not line.startswith(end, found.end()):
            continue
        rest = line[found.end() + len(end):]
        if not punctuation:
            tails = _split_tail(rest)
        elif not rest or rest[0].isspace():
            tails = (rest.strip(),) if rest.strip() else ()
        if tails is not None:
            break
    if tails is None:
        return None

    if tails and not wrapped:
        if kind == "text4":
            return None  # "2024: ..." or "NOTE: ..." is prose
        if kind == "choice" and (
            _MATH_ANY.match(rest) or (value == "E" and _MATH_E.match(rest))
        ):
            return None

    strong = not (fenced and tails)
    if kind == "text4":
        if value in _NON_ANSWER_CODES:
            strong = False
        elif not wrapped and not any(ch.isdigit() for ch in value):
            strong = False
    negated = any(
        _NEGATIVE_TAIL.match(tail)
        or (kind == "choice" and _NOT_RIGHT_TAIL.match(tail))
        for tail in tails
    )
    return _Commit(value, tails, wrapped, strong, negated)


def _strip_emphasis(line):
    """Remove one emphasis pair around a whole line: '**B. text**'."""
    for mark in ("**", "__", "*", "_"):
        if len(line) > 2 * len(mark) and line.startswith(mark) and line.endswith(mark):
            inner = line[len(mark):-len(mark)]
            if mark not in inner:
                return inner.strip()
    return line


def _parse_line(line, kind, value_re, fenced=False):
    """Read a line as '[Answer:] VALUE [delimiter caveat]', else None."""
    forms = [line]
    plain = _strip_emphasis(line)
    if plain != line:
        forms.append(plain)
    label = _LABEL.match(plain)
    if label:
        labelled = plain[label.end():].strip()
        forms.extend((labelled, _strip_emphasis(labelled)))
    for form in forms:
        commit = _parse_value(form, kind, value_re, fenced)
        if commit is not None:
            return commit
    return None


def _tail_names_other(commit, kind, options):
    """'**B** (or C)', 'B. C', 'right (maybe left)'."""
    others = [option for option in options if option != commit.value]
    if kind == "text4" or not others:
        return False
    names = "|".join(re.escape(option) for option in others)
    if kind == "side":
        names = f"(?i:{names})"
    pattern = re.compile(
        r"\W*(?i:(?:(?:or|and|maybe|possibly|perhaps|probably|likely|could|might|may|be"
        r"|then|no|wait|actually|but|also|alternatively|option|answer)\W+){0,4})"
        rf"(?:{names})"
        rf"(?=\W*$|{_CLOSEW}[.,;:/)]|{_CLOSEW}\s(?i:also|if|too)\b)"
    )
    return any(pattern.match(tail) for tail in commit.tails)


def _claims_other(prose, kind, value, options):
    """An explicit declaration or selection of a different value."""
    if kind == "choice":
        # Any letter counts, even one that is not a legal option. "I" is skipped
        # as a pronoun, and lowercase needs closing punctuation ("is a guess").
        token = (
            r"(?P<v>[A-HJ-Z](?![A-Za-z0-9])"
            rf"|[a-z](?={_CLOSEW}(?:[.,;!]|$)))"
        )
    elif kind == "side":
        names = "|".join(re.escape(option) for option in options)
        token = rf"(?P<v>(?i:{names}))(?![A-Za-z0-9-])"
    else:
        token = r"(?P<v>[A-Z0-9]{4})(?![A-Za-z0-9])"
    code = "|code" if kind == "text4" else ""

    declared = (
        r"(?i:\b(?:"
        rf"(?:answer|choice|option|pick|selection|guess|estimate|response|verdict"
        rf"|conclusion|solution{code})"
        r"[*_`\"')\]]{0,6}\s?"
        r"(?::|=|->|→|[-–—]|(?:is|was|would\sbe|should\sbe|must\sbe|might\sbe"
        r"|could\sbe|may\sbe|becomes|remains)\b)"
        r"|(?:answer|verdict)\b)"
        r"[*_]{0,3}\s?"
        r"(?:(?:now|actually|really|probably|most|likely|therefore|thus|instead|still"
        r"|definitely|option|choice|answer|is)\b:?\s?|:\s?){0,3})"
        rf"{_OPENW}{token}"
    )
    selected = (
        r"(?i:\b(?:go(?:ing)?\swith|went\swith|choos(?:e|ing)|chose|pick(?:ed|ing)?"
        r"|select(?:ed|ing)?|switch(?:ed|ing)?\sto"
        r"|chang(?:e|ed|ing)\s(?:it\s|this\s|that\s)?to|settl(?:e|ed|ing)\son"
        r"|lean(?:ing)?\s(?:towards?|to)|submit(?:ting)?|guess(?:ing)?|say|meant?"
        r"|prefer)\s(?:(?:option|answer|choice)\s)?)"
        rf"{_OPENW}{token}"
    )
    boxed = rf"\\boxed\{{\s?(?:\\text\{{)?{token}"
    for pattern in (declared, selected, boxed):
        for match in re.finditer(pattern, prose):
            if match.group("v").casefold() != value.casefold():
                return True
    return False


def _choice_conflict(prose, value, options):
    """Letter-specific evidence: negation, hedged alternatives, pairs."""
    me = re.escape(value)
    start = r"(?<![A-Za-z0-9])"
    end = r"(?![A-Za-z0-9])"
    negations = (
        rf"{start}{me}{_CLOSEW}\s(?i:(?:is|was|looks|seems|appears)\s(?:\w+\s){{0,2}}"
        r"(?:wrong|incorrect|false|impossible|eliminated|excluded|ruled|rejected"
        r"|unlikely)\b)",
        rf"{start}{me}{_CLOSEW}\s(?i:(?:isn't|is\snot|wasn't|was\snot|cannot|can't"
        r"|doesn't|does\snot)\s(?:\w+\s){0,2}"
        r"(?:correct|right|answer|possible|be|fit|work|match|it)\b)",
        r"(?i:\b(?:not|isn't|can't\sbe|cannot\sbe|rul(?:e|es|ed|ing)\sout"
        r"|eliminat(?:e|es|ed|ing)|reject(?:s|ed|ing)?|exclud(?:e|es|ed|ing)|against)"
        rf"\s(?:(?:option|answer|choice)\s)?){_OPENW}{me}{end}",
    )
    if any(re.search(pattern, prose) for pattern in negations):
        return True

    others = "".join(option for option in options if option != value)
    if not others:
        return False
    other = f"[{others}]"
    hedged = (
        r"(?i:\b(?:maybe|perhaps|possibly|probably|likely|leaning|alternatively|otherwise"
        r"|(?:could|might|may|should|must)\s(?:also\s|well\s)?be|it's|it\sis|actually"
        rf"|rather|instead)[,:]?\s(?:(?:option|answer|choice)\s)?){_OPENW}{other}{end}"
    )
    favoured = (
        rf"{start}{other}{_CLOSEW}\s"
        r"(?i:(?:is|was|seems|looks|fits|would\sbe|could\sbe|might\sbe|may\sbe)\s"
        r"(?:(?!not\b|never\b|less\b)\w+\s){0,2}"
        r"(?:correct|right|better|best|likelier|likely|possible|plausible|answer)\b)"
    )
    if re.search(hedged, prose) or re.search(favoured, prose):
        return True

    every = f"[{''.join(options)}]"
    pair = (
        rf"{start}(?P<a>{every}){_CLOSEW}\s?"
        r"(?P<op>(?i:,\s(?:or|and)|and/or|or|and|versus|vs\.?)(?=[\s*_\"'(`])|[/|&,])"
        r"(?=\s?(?i:(?:option|maybe|possibly|perhaps)\s)?"
        rf"{_OPENW}(?P<b>{every}){end})"
    )
    for match in re.finditer(pair, prose):
        first, second = match.group("a"), match.group("b")
        joined = match.group("op").lower() in {"and", "&", ",", ", and"}
        if first != second and (not joined or value in (first, second)):
            return True
    return False


def _side_conflict(prose, value, options):
    # Direction words are normal in explanations, so only clear switches count.
    me = re.escape(value)
    if re.search(rf"(?i:\banswer\s(?:is\snot|isn't)\s){_OPENW}{me}\b", prose):
        return True
    others = "|".join(re.escape(option) for option in options if option != value)
    return bool(others) and re.search(
        rf"(?i:\b(?:actually|rather|instead|no|wait|sorry),?\s){_OPENW}"
        rf"(?i:{others})(?={_CLOSEW}(?:[.,;!]|$))",
        prose,
    ) is not None


def _text4_conflict(prose, value):
    if re.search(
        rf"(?i:\b(?:not|isn't|cannot\sbe|can't\sbe)\s){_OPENW}{value}(?![A-Za-z0-9])",
        prose,
    ):
        return True
    patterns = (
        # Any other wrapped code.
        r"[\"'`“‘*]([A-Z0-9]{4})[\"'`”’*]",
        # Any other bare code mixing letters and digits.
        r"(?<![A-Za-z0-9])(?=[A-Z]{0,3}[0-9])(?=[0-9]{0,3}[A-Z])([A-Z0-9]{4})(?![A-Za-z0-9])",
        # A code offered as an alternative.
        rf"(?i:\b(?:or|maybe|possibly|perhaps)\s|/\s?){_OPENW}([A-Z0-9]{{4}})(?![A-Za-z0-9])",
    )
    return any(
        match.group(1) != value
        for pattern in patterns
        for match in re.finditer(pattern, prose)
    )


def extract(raw, kind, options):
    """Return the single committed answer in raw, or None."""
    if not isinstance(raw, str) or kind not in ("choice", "side", "text4"):
        return None
    if kind == "text4":
        options = ()
    else:
        if not isinstance(options, (list, tuple)) or not options:
            return None
        if not all(isinstance(option, str) and option for option in options):
            return None
        options = tuple(dict.fromkeys(options))

    # 1. Published strict rule.
    text = raw.strip()
    decoded = _json_string(text)
    strict = text if decoded is None else decoded
    if _legal(strict, kind, options):
        return strict

    # 2. Anything beyond the strict rule.
    if len(text) > MAX_CHARS:
        return None
    if decoded is not None:
        text = decoded.strip()
        if _json_string(text) is not None:
            return None  # nested JSON
    if not text or _has_hidden_characters(text):
        return None

    if kind == "choice":
        if not all(re.fullmatch(r"[A-Z]", option) for option in options):
            return None
        value_re = re.compile(f"[{''.join(options)}]")
    elif kind == "side":
        if not all(re.fullmatch(r"[A-Za-z]+", option) for option in options):
            return None
        longest_first = sorted(options, key=len, reverse=True)
        value_re = re.compile("|".join(longest_first))
    else:
        value_re = _CODE

    lines = _read_lines(text)
    if not lines:
        return None

    first_line, first_fenced, _ = lines[0]
    last_line, last_fenced, _ = lines[-1]
    chosen = _parse_line(first_line, kind, value_re, first_fenced)
    if chosen is not None and chosen.strong and not chosen.negated:
        # "A" broken from the sentence it starts: "A\npancake was ...".
        if len(lines) > 1 and not chosen.wrapped and not chosen.tails:
            following, _, blank_before = lines[1]
            if not blank_before and following[0].islower():
                return None
    else:
        chosen = _parse_line(last_line, kind, value_re, last_fenced)
        if chosen is None or not chosen.strong or chosen.negated:
            return None
        if len(lines) > 1 and _BAD_LEAD.search(lines[-2][0].rstrip("*_ ")):
            return None
    value = chosen.value

    # 3. Look for evidence against the commitment, line by line then in prose.
    for line, fenced, _ in lines:
        for _ in range(3):
            line = _BULLET.sub("", line, count=1) if _BULLET.match(line) else line
        commit = _parse_line(line, kind, value_re, fenced)
        if commit is not None:
            if commit.value == value:
                if commit.negated or _tail_names_other(commit, kind, options):
                    return None
            elif not commit.negated:
                return None
        elif kind != "text4":
            # A lone value in the wrong case, or a letter that is not an option.
            alone = line.strip("*_`\"'“”‘’()[]{}$.: ")
            if kind == "choice":
                lone_value = re.fullmatch(r"[A-Za-z]", alone) is not None
            else:
                lone_value = alone.casefold() in {o.casefold() for o in options}
            if lone_value and alone.casefold() != value.casefold():
                return None

    prose = " ".join(text.split()).replace("’", "'")
    if _REVISION.search(prose) or _claims_other(prose, kind, value, options):
        return None
    if kind == "choice":
        conflict = _choice_conflict(prose, value, options)
    elif kind == "side":
        conflict = _side_conflict(prose, value, options)
    else:
        conflict = _text4_conflict(prose, value)
    return None if conflict else value
