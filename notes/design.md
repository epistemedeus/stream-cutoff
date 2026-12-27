# Fixed 250 Hz design and the nominal cutoff

At OpenArm revision 9b74f34 the loader requests smoothing before resampling. Each stream uses the same rate default. For an admitted request c, the normalized filter parameter is c / 125. At a uniform recorded rate r, the same parameter corresponds to c times r / 250 Hz.

Episode 0 right action has 89 intervals in 2.981242868 seconds. A 1 Hz request implies 0.119413 Hz at 29.853321 Hz. Right observation has 745 intervals in 2.983437461 seconds, giving 0.998848 Hz at 249.711955 Hz. A later choice of export frame rate cannot change the earlier design.

These are nominal equivalents using endpoint averages. Timestamps alone cannot measure signal attenuation or establish which processing a past file actually received. The helper applies a fourth order Butterworth forward and backward. The design frequency should not be interpreted as a measured half power point of that combined response.

[Loader call](https://github.com/enactic/openarm_dataset/blob/9b74f34cf85469ad9a8d2c4a0b97a7c4a4b41d6c/src/openarm_dataset/dataset.py#L556-L563)
