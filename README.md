# Check the smoothing cutoff in an OpenArm recording

Ask for 1 Hz in the [recorded example](EVIDENCE.md) and the same filter design gives two very different nominal cutoffs. The right arm's actions get **0.119 Hz** and its observations get **0.999 Hz**. One stream ran at about 30 samples per second and the other at 250.

Check your own timestamps offline with Python, or ask an agent to retrieve the matching example and its citation over MCP.

## Check a private stream

Python 3.9 or newer is enough. Run from this folder, offline. The first command tests the eight examples and malformed controls. The second shows all fields for a chosen cutoff. The third takes your own timestamps.

```sh
python3 -B check.py demo
python3 check.py examples 14.883
python3 check.py 14.883 < times.ns
```

Use one episode, modality and key at a time, before resampling. Supply at least two strictly increasing integer nanoseconds, one per line in recorded order. No header, blanks, commas or decimal seconds. The argument is a non-negative decimal in Hz. The check keeps gaps in memory for the median. Calculations stay on your machine. Keep private input outside this folder and out of agent queries.

| Output | How to read it |
| --- | --- |
| `current_250` | Pinned design. Zero is off. Positive requests on up to 15 rows bypass. Otherwise reject at 125 Hz or above. |
| `nominal_hz` | For admitted requests only, requested Hz times endpoint Hz divided by 250. |
| `proposed_endpoint` | Hypothetical. Same off and bypass rules, then require strictly less than half the endpoint rate. |
| `alternative_median` | Hypothetical. Repeat with the inverse median gap. |

The check compares exact ratios. Displayed rates are rounded. The current column models the pinned rule mathematically. A floating point caller may round a very close request onto the boundary. A valid report exits 0 even for a rejected cutoff. Invalid input exits 1. Inspect disagreement before choosing an estimator. A pause can lower the endpoint average while barely changing the median. For irregular sampling, these are estimates of the design rate. The [calculation](notes/design.md) explains how to interpret them.

## Reproduce the decision

At **14.883 Hz**, episode 3 right action fails the proposed endpoint test and left passes. The median test admits both. The pinned design admits both. At **15 Hz**, both hypothetical tests reject both action arms and admit the observations. If an export requires consistent smoothing, report the failing stream and stop before writing. A silent skip can mix raw and filtered arms.

See [the measurements and source recipe](EVIDENCE.md) and [the original exchange](https://github.com/enactic/openarm_dataset/issues/85#issuecomment-8118352743).

## Ask locally and retrieve the citation

Use Node 22 and npm 10. Only the install needs registry access. Disconnect afterwards.

```sh
npm install --ignore-scripts --no-audit --no-fund --package-lock=false --registry=https://registry.npmjs.org
node replay.mjs
```

```sh
node replay.mjs ask "Should I skip an arm if the cutoff is too high?"
```

Replay rebuilds the image, checks 15 top results through native MCP stdio, exports a fresh receipt and verifies the [saved query](proof/split.receipt.json). It prints [verify](proof/verify.txt) and [cite](proof/cite.txt) and rejects a valid image with the decisions reversed. The receipt verifies which evidence the agent retrieved. Use the local calculation to evaluate your stream.

```text
sha256     ebbab669516a0e04da38ab04af29536f3052aaf7e5ec2915eccb0fd18c8738a0
stateRoot  sha256-a9e040f2c4e9d1bc7a29907abf345a0c7f8d5b1dacc9c39f409a5cc3f0bcd2f2
```

[Build, mount and cite](REPLAY.md) · [License](LICENSE)
