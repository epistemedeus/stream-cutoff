# How many samples do I need to smooth a stream?

You need at least 16 samples. Count the rows in just one stream at a time. Each row is one sample.

The pinned loader skips smoothing at zero. With a positive cutoff, 15 rows or fewer bypass filtering before the rate comparison. For longer recordings (16 or more rows), the current design admits positive cutoffs below 125 Hz and rejects requests at or above 125 Hz. There is no nominal equivalent to report when off, bypassed or rejected.

In a proposed per-stream design keep that order and replace 125 with half the chosen estimate. Test 15 and 16 rows at the exact boundary and immediately below it. Negative requests are invalid. The local rate check needs at least two strictly increasing timestamps even when smoothing is off.

[Filter helper](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/src/openarm_dataset/dataset.py#L691-L713)
