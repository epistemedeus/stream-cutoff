# Irregular sampling and the median gap

Check for missing samples and clock resets before estimating a rate. Keep one episode, modality and stream key per check. Use original row order before resampling. Reject duplicate or decreasing times. Sorting rows can hide a bad clock.

For endpoint Hz, divide the number of intervals (rows minus one) by the elapsed time in seconds. A long pause increases the elapsed time and lowers the rate. For median Hz, divide one by the median successive gap in seconds. For an even number of gaps, sort the gaps and average the middle two. The median estimates a typical cadence and can hide long pauses.

Compare both decisions. If they differ, inspect gap sizes and the purpose of the export before choosing a convention. Neither estimate defines a unique physical Nyquist limit for irregular samples. Even agreement cannot establish uniform timing.

For private data, run `python3 check.py 14.883 < times.ns` in the project with one nanosecond reading per line. Replace the example cutoff with your request. Keep private readings out of search questions and receipts. See [how to preserve precision](precision.md) when calculating gaps.
