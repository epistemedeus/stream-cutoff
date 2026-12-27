"""Offline recorded-stream check. Python 3.9+, standard library only."""
import csv
import json
import re
import sys
from decimal import Decimal, localcontext
from fractions import Fraction
from pathlib import Path

NS = 10**9


class InputError(ValueError):
    """Safe to show without exposing any input values."""


def cutoff(text):
    if not re.fullmatch(r"(?:[0-9]+(?:\.[0-9]*)?|\.[0-9]+)", text):
        raise InputError("expected a non-negative decimal cutoff in Hz")
    return Fraction(text)


def measure(lines):
    previous = None
    gaps = []
    for i, raw in enumerate(lines, 1):
        line = raw.rstrip(b"\n").removesuffix(b"\r")
        if not re.fullmatch(rb"[+-]?[0-9]+", line):
            raise InputError(f"expected integer nanoseconds on line {i}")
        stamp = int(line)
        if previous is None:
            first = stamp
        else:
            if stamp <= previous:
                raise InputError(f"time did not increase on line {i}")
            gaps.append(stamp - previous)
        previous = stamp
    if not gaps:
        raise InputError("need at least two timestamps")
    gaps.sort()
    k = len(gaps)
    median = Fraction(gaps[(k - 1) // 2] + gaps[k // 2], 2)
    return k + 1, previous - first, median


def exact_decimal(value):
    # Cutoffs are decimal literals and medians are integers or half integers.
    with localcontext() as ctx:
        ctx.prec = value.numerator.bit_length() + value.denominator.bit_length() + 1
        return format(Decimal(value.numerator) / value.denominator, "f")


def display(value):
    with localcontext() as ctx:
        ctx.prec = 12
        return str(Decimal(value.numerator) / Decimal(value.denominator))


def assess(hz, rows, elapsed, gap):
    if rows < 2 or elapsed <= 0 or gap <= 0:
        raise InputError("invalid summary")
    rate = Fraction((rows - 1) * NS, elapsed)
    typical = Fraction(NS, gap)

    def decision(clock):
        if hz == 0:
            return "off"
        if rows <= 15:
            return "bypass"
        return "admit" if hz * 2 < clock else "reject"

    fixed = decision(250)
    return dict(rows=rows, elapsed_ns=elapsed, median_gap_ns=exact_decimal(gap),
                cutoff_hz=exact_decimal(hz), endpoint_hz=display(rate), median_hz=display(typical),
                current_250=fixed,
                nominal_hz=display(hz * rate / 250) if fixed == "admit" else None,
                endpoint_half_hz=display(rate / 2), proposed_endpoint=decision(rate),
                median_half_hz=display(typical / 2), alternative_median=decision(typical))


def examples():
    with Path(__file__).with_name("streams.csv").open(encoding="ascii") as data:
        for episode, mode, side, n, elapsed, gap in list(csv.reader(data))[1:]:
            yield f"{episode}/{mode}/{side}", (int(n), int(elapsed), Fraction(gap))


def main(args):
    if args == ["demo"]:
        from controls import test
        test(assess, cutoff, examples, measure)
        print("Controls passed. Rates in Hz. Decisions for current / endpoint / median.")
        print("stream            endpoint    median    nominal@1    at 14.883            at 15")
        for key, summary in examples():
            report = assess(Fraction(1), *summary)
            def votes(text):
                row = assess(cutoff(text), *summary)
                return "/".join(row[k] for k in ("current_250", "proposed_endpoint", "alternative_median"))
            print(f"{key:16} {float(report['endpoint_hz']):9.5f} {float(report['median_hz']):9.5f}"
                  f" {float(report['nominal_hz']):12.8f}    {votes('14.883'):20} {votes('15')}")
    elif len(args) == 1:
        print(json.dumps(assess(cutoff(args[0]), *measure(sys.stdin.buffer)), indent=2))
    elif len(args) == 2 and args[0] == "examples":
        hz = cutoff(args[1])
        print(json.dumps({key: assess(hz, *summary) for key, summary in examples()}, indent=2))
    else:
        raise InputError("usage: check.py demo | examples HZ | HZ < times.ns")


if __name__ == "__main__":
    try:
        main(sys.argv[1:])
    except InputError as exc:
        sys.exit(f"check: {exc}")
    except (ValueError, OSError, ArithmeticError, AssertionError, csv.Error, MemoryError, ImportError):
        sys.exit("check: input or self-check failed")
