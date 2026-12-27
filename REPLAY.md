# Build, mount and cite

This original [Lane 3](https://github.com/HiveForensics-AI/knolo-core/issues/294) project uses the [pack sharing](https://github.com/HiveForensics-AI/knolo-core/blob/386962ea771253944ed2f33ac99b098270770d76/docs/guides/pack-share-mount.md), [portable receipt](https://github.com/HiveForensics-AI/knolo-core/blob/386962ea771253944ed2f33ac99b098270770d76/docs/guides/receipt-bundle.md) and [verified answer](https://github.com/HiveForensics-AI/knolo-core/blob/386962ea771253944ed2f33ac99b098270770d76/docs/guides/verified-answer.md) guides. The [pack-share smoke example](https://github.com/HiveForensics-AI/knolo-core/tree/386962ea771253944ed2f33ac99b098270770d76/examples/pack-share) supplies the protocol pattern. No upstream sample text or code is packed.

## Rebuild

Install once as in [README](README.md). Use Node 22 with @knolo/box 0.1.2 for V5 files export, @knolo/cli 6.2.11 for mounting and receipts and @knolo/mcp 0.2.4 for retrieval. [package.json](package.json) fixes transitive versions too. Use a local filesystem supporting hard links for CLI output.

```sh
node replay.mjs
node replay.mjs create rebuilt
```

The first command compares a clean build with [pin.json](proof/pin.json) and replays the saved evidence. The optional second command writes a new complete set to a directory that must not exist yet. Compare the image digests. Fresh receipts have their own IDs, times and bundle digests.

[replay.mjs](replay.mjs) stages exactly five Markdown notes as UTF-8 with LF endings in an isolated temporary home. It runs Box init with an explicit files root, build, then export under Apache-2.0. Only the files image and reader policy travel. The CSV and calculator are separate so the calculations can be checked independently.

## Local agent

Run `node replay.mjs ask "How does a median gap handle irregular sampling?"` for the highest ranked document. The local client checks the byte digest, adds a temporary mount by digest, compares both pins, starts native MCP on stdio and calls `knolo_verify`, `knolo_search` and `knolo_get`. It discards temporary audit records on normal exit. Use public questions only. Search matches words and parts of words. A partial match can be irrelevant. For questions about stream length, check the [minimum sample count](notes/bypass.md) and the cutoff rule together.

For an existing stdio host, run these commands from the project root after checking the digests against an independently trusted copy of the README. Use a fresh, local config outside the public package.

```sh
mkdir ../cutoff-reader
node_modules/.bin/knolo mount add sha256:ebbab669516a0e04da38ab04af29536f3052aaf7e5ec2915eccb0fd18c8738a0 \
  --path "$PWD/proof/cutoff.v5" --policy "$PWD/proof/policy.json" \
  --config "$PWD/../cutoff-reader/mcp.json" --audit-dir "$PWD/../cutoff-reader/audit" \
  --id cutoff --agent reader
```

Check both fields in the generated mount against [the pin](proof/pin.json). Configure the host to launch `node_modules/.bin/knolo-mcp --config ../cutoff-reader/mcp.json` from the project root. Keep the generated config and audit directory private. Use the receipt ID from the search hit for a fresh export.

```sh
node_modules/.bin/knolo receipt export "$ID" --config ../cutoff-reader/mcp.json --redact --out ../cutoff-reader/new.json
```

Redaction drops caller information and the original record digest. The query stays visible.

## Check the supplied citation alone

```sh
node_modules/.bin/knolo receipt verify proof/split.receipt.json --pack proof/cutoff.v5
node_modules/.bin/knolo receipt cite proof/split.receipt.json --pack proof/cutoff.v5
```

The saved question is “Which action arm fails at 14.883 Hz?” It retrieves [the split](notes/split.md). Cite the **proposed endpoint** decision together with [the citation object](proof/cite.txt), receipt and pinned image. The returned `allow` is permission to read. The receipt binds the query result and authorization to the image. It does not certify any answer sentence, underlying measurement or private calculation.
