# Integer timestamps and precision loss in epoch seconds

Subtract the earlier timestamp from the later one while both are integer nanoseconds. Divide the difference by one billion to get seconds for the [rate calculation](clock.md). Converting each epoch timestamp to floating point first can round away part of a short interval and change a cutoff decision.

Read the timestamp column as integer nanoseconds in state.parquet. The qpos name identifies a column. In the OpenArm fixture use episodes/3/action/arms/right for the second episode, whose ID is 3.

Subtracting float seconds since the epoch gives about 14.882684 Hz for half the right action rate. Integer subtraction gives 14.882680644 Hz. A request of 14.882682 Hz would pass the float comparison and fail the integer one. At 14.883 Hz the decision is unchanged. Compare exact ratios before rounding for display.

[Right action file](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/tests/fixture/dataset_0.4.0_qpos/episodes/3/action/arms/right/state.parquet)
