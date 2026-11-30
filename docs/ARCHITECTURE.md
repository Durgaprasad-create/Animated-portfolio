# World and portfolio architecture

The public homepage and guarded `/dev/mindspace` route load `src/app/MindspaceExplorer.tsx`. The explorer owns camera presets, attribution and loading feedback. `src/experience/mindspace/MindspaceWorld.tsx` owns the city model, lighting and materials. Both routes use one Blender export and the shared orbit camera. Older environment and scene lab bookmarks redirect to the city lab.

The character and animation labs retain independent calibration stages. The walking rig, smartphone, transition controller and portfolio overlay remain reusable. A future host can supply a world renderer and ground-height sampler to `MorningWalkViewport`. The city explorer does not mount the story. Standalone portfolio routes remain accessible without WebGL.

The earlier environment, original story composition, assets and end-to-end tests are preserved in the local Git tag `archive/pre-mindspace-home`.
