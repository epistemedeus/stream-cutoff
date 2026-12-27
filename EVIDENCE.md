# Recompute the split

AungKaung1928 removed the cutoff clamp in [OpenArm #82](https://github.com/enactic/openarm_dataset/pull/82) and raised the separate rate question in [#85](https://github.com/enactic/openarm_dataset/issues/85). The proposed per-stream change belongs to that contributor. This pack supplies an independent timestamp check for the [reply](https://github.com/enactic/openarm_dataset/issues/85#issuecomment-8118352743).

## Read the pinned behavior

Use revision `9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c` throughout.

* [README lines 277 to 278](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/README.md#L277-L278) place smoothing before resampling.
* [The call](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/src/openarm_dataset/dataset.py#L556-L563) passes a positive cutoff without a rate. [The helper](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/src/openarm_dataset/dataset.py#L691-L713) defaults to 250 Hz and bypasses short streams before checking equality.
* [The reader](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/src/openarm_dataset/dataset.py#L665-L689) explains the column name and optional conversion to floating seconds. Use the original timestamp column for exact subtraction.

## From a recorded file to a test

1. Open [the fixture episodes](https://github.com/enactic/openarm_dataset/tree/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/tests/fixture/dataset_0.4.0_qpos/episodes). For every row of [streams.csv](streams.csv) follow `{episode}/{modality}/arms/{arm}/state.parquet`. The stream key ends in `qpos`, a column in that file. Start with [right](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/tests/fixture/dataset_0.4.0_qpos/episodes/3/action/arms/right/state.parquet) and [left](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/tests/fixture/dataset_0.4.0_qpos/episodes/3/action/arms/left/state.parquet) for episode ID 3, the second episode.
2. In your Parquet reader project only `timestamp`. Preserve row order and the underlying signed 64-bit nanoseconds. For instance, in an existing Node 22 environment with hyparquet 1.35.3 the following writes text for the offline check. Run beside one downloaded file. The project itself needs no Parquet library.

```sh
node --input-type=module <<'JS' > times.ns
import { asyncBufferFromFile, parquetReadObjects } from 'hyparquet'
const file = await asyncBufferFromFile('state.parquet')
const rows = await parquetReadObjects({
  file, columns: ['timestamp'], parsers: { timestampFromNanoseconds: ns => ns }
})
for (const { timestamp } of rows) {
  if (typeof timestamp !== 'bigint') throw Error('Expected nanoseconds')
  console.log(timestamp.toString())
}
JS
python3 check.py 14.883 < times.ns
```

3. Compare rows, last minus first, and median successive gap with the CSV. Sort only the gaps. Average the two middle gaps for an even count. Episode 0 left observation gives 4,264,039.5 ns, retaining the half nanosecond lost to integer truncation. Repeat at 1 and 15 Hz. To work directly from the summaries, use `python3 check.py examples 1` and change the argument.

## Why it matters

Both episode 3 action streams have 24 rows. Half the endpoint rate in Hz is `23 * 1000000000 / (2 * elapsed_ns)`. On the right, 772710258 ns gives 14.882681 Hz. On the left, 772632312 ns gives 14.884182 Hz. The median gaps give 14.918678 and 14.922176 Hz respectively. Compare [the decision table](notes/split.md).

Converting each epoch timestamp to binary64 seconds before subtraction gives about 14.882684 Hz on the right, as in the reply. Try **14.882682 Hz** to expose a changed decision. The precise endpoint test rejects it. Both methods reject 14.883 Hz on the right.

For a regression test, compare episode 0 with episode 3 and include the full failing key `3/action/arms/right/qpos`. An all-stream policy should flag that key before any output. This check reproduces the rate decision only. It does not replay the export, compare joint vectors or interpolate samples.
