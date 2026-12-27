# Episode 3 action arms at 14.883 Hz

The proposed endpoint rule rejects right and admits left. Both arms have 24 qpos rows, hence 23 gaps. Divide 11,500,000,000 by elapsed nanoseconds to get half the endpoint rate.

| Arm | Elapsed ns | Half rate in Hz | Half rate from median gap in Hz |
| --- | ---: | ---: | ---: |
| Right | 772710258 | 14.882681 | 14.918678 |
| Left | 772632312 | 14.884182 | 14.922176 |

The median rule admits both. The fixed 250 Hz design also admits both, for a different reason. At 15 Hz both proposed estimators reject both action arms and admit both observations. Episode 0 makes a useful control at 14.883 Hz because both action half rates exceed 14.92 Hz by endpoints.

For an export meant to smooth every eligible stream, report the episode, modality, key, request and limiting rate and raise ValueError before writing if any stream fails. If the cutoff is too high for one arm, a silent skip mixes raw and smoothed actions in one result. This is a recommendation for the proposed change in [OpenArm #85](https://github.com/enactic/openarm_dataset/issues/85#issuecomment-8118352743).
