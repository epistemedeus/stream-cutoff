"""Synthetic controls and regression expectations for the public summaries."""
from fractions import Fraction
from io import BytesIO


def test(assess, cutoff, examples, measure):
    def require(condition):
        if not condition:
            raise AssertionError()

    def invalid(fn, arg):
        try:
            fn(arg)
        except ValueError:
            return
        raise AssertionError()

    for text in ("-1", "NaN", "inf", "1/3", "2Hz", "", "1e-4"):
        invalid(cutoff, text)
    for data in (b"", b"1", b"0\n0", b"4\n9\n7", b"1\n2.5", b"0\n\n2",
                 b"0\n1e9", b"1\n\xff", b"1\n2\n2\n4"):
        invalid(measure, BytesIO(data))

    def series(n, step):
        return measure(BytesIO(b"\r\n".join(str(10**18 + i * step).encode() for i in range(n))))

    require(series(16, 1) == (16, 15, 1))
    require(measure(BytesIO(b"-1\n1\n4")) == (3, 5, Fraction(5, 2)))
    for n, text, outcome in [(15, "125", "bypass"), (16, "125", "reject"),
                             (16, "124.999999999999999999", "admit"), (2, "0", "off"),
                             (16, "0", "off")]:
        row = assess(cutoff(text), *series(n, 4000000))
        require(all(row[k] == outcome for k in ("current_250", "proposed_endpoint", "alternative_median")))
        require((row["nominal_hz"] is None) == (outcome != "admit"))
    row = assess(cutoff("10"), *series(16, 50000000))
    require(row["current_250"] == "admit" and row["proposed_endpoint"] == "reject")
    data = dict(examples())
    require(len(data) == 8)
    for key, summary in data.items():
        for text in ("1", "14.883", "15"):
            row = assess(cutoff(text), *summary)
            both = text == "15" and "/action/" in key
            split = text == "14.883" and key == "3/action/right"
            require(row["current_250"] == "admit")
            require(row["proposed_endpoint"] == ("reject" if both or split else "admit"))
            require(row["alternative_median"] == ("reject" if both else "admit"))
    near = assess(cutoff("14.882682"), *data["3/action/right"])
    require(near["proposed_endpoint"] == "reject")
    require(near["endpoint_half_hz"] == "14.8826806438")
    require(assess(cutoff("1"), *data["0/action/right"])["nominal_hz"] == "0.119413283574")
