"""
Phase 1 Blender-to-GLB asset pipeline verification script.

Executed in background mode:
  blender --background --factory-startup --python scripts/blender/generate_test_asset.py

Creates a clean temporary calibration 3D object with basic PBR materials and a
named animation clip (`LabBeaconCycle`), saves the editable source file to
`artwork/blender/test-animation.blend`, and exports browser-ready glTF binary
to `public/models/test-animation.glb`.
"""

from __future__ import annotations

import math
from pathlib import Path
import bpy


def ensure_directories(repo_root: Path) -> tuple[Path, Path]:
    blend_dir = repo_root / "artwork" / "blender"
    models_dir = repo_root / "public" / "models"
    blend_dir.mkdir(parents=True, exist_ok=True)
    models_dir.mkdir(parents=True, exist_ok=True)
    return blend_dir / "test-animation.blend", models_dir / "test-animation.glb"


def create_principled_material(
    name: str,
    base_color: tuple[float, float, float, float],
    metallic: float,
    roughness: float,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    if getattr(mat, "node_tree", None) is None:
        mat.use_nodes = True
    node_tree = mat.node_tree
    assert node_tree is not None
    bsdf = node_tree.nodes.get("Principled BSDF")
    if bsdf is not None:
        bsdf.inputs["Base Color"].default_value = base_color
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
    return mat


def build_calibration_asset() -> bpy.types.Object:
    bpy.ops.wm.read_factory_settings(use_empty=True)

    scene = bpy.context.scene
    scene.render.fps = 30
    scene.frame_start = 1
    scene.frame_end = 120

    ceramic_mat = create_principled_material(
        name="LabMorningCeramic",
        base_color=(0.91, 0.93, 0.96, 1.0),
        metallic=0.05,
        roughness=0.28,
    )
    gold_mat = create_principled_material(
        name="LabWarmGold",
        base_color=(0.86, 0.67, 0.36, 1.0),
        metallic=0.72,
        roughness=0.24,
    )

    bpy.ops.object.empty_add(type="PLAIN_AXES", location=(0.0, 0.0, 0.9))
    pivot = bpy.context.active_object
    assert pivot is not None
    pivot.name = "CalibrationPivot"

    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=0.42, location=(0.0, 0.0, 0.9))
    core = bpy.context.active_object
    assert core is not None
    core.name = "CalibrationCore"
    core.data.materials.append(ceramic_mat)
    bpy.ops.object.shade_smooth()
    core.parent = pivot
    core.matrix_parent_inverse = pivot.matrix_world.inverted()

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.68,
        minor_radius=0.045,
        major_segments=48,
        minor_segments=18,
        location=(0.0, 0.0, 0.9),
        rotation=(math.radians(65.0), 0.0, 0.0),
    )
    ring = bpy.context.active_object
    assert ring is not None
    ring.name = "CalibrationRing"
    ring.data.materials.append(gold_mat)
    bpy.ops.object.shade_smooth()
    ring.parent = pivot
    ring.matrix_parent_inverse = pivot.matrix_world.inverted()

    # Keyframe a smooth 120-frame (4.0s @ 30fps) calibration loop
    keyframes = [
        (1, (0.0, 0.0, 0.90), (0.0, 0.0, 0.0), (1.00, 1.00, 1.00)),
        (30, (0.0, 0.0, 1.08), (0.0, 0.0, math.pi * 0.5), (1.06, 1.06, 1.06)),
        (60, (0.0, 0.0, 0.90), (0.0, 0.0, math.pi * 1.0), (1.00, 1.00, 1.00)),
        (90, (0.0, 0.0, 1.08), (0.0, 0.0, math.pi * 1.5), (1.06, 1.06, 1.06)),
        (120, (0.0, 0.0, 0.90), (0.0, 0.0, math.pi * 2.0), (1.00, 1.00, 1.00)),
    ]

    for frame, loc, rot, scale in keyframes:
        pivot.location = loc
        pivot.rotation_euler = rot
        pivot.scale = scale
        pivot.keyframe_insert(data_path="location", frame=frame)
        pivot.keyframe_insert(data_path="rotation_euler", frame=frame)
        pivot.keyframe_insert(data_path="scale", frame=frame)

    if pivot.animation_data and pivot.animation_data.action:
        pivot.animation_data.action.name = "LabBeaconCycle"

    # Secondary subtle tilt animation on the orbital ring inside the same named action
    ring_frames = [
        (1, (math.radians(65.0), 0.0, 0.0)),
        (60, (math.radians(42.0), math.radians(24.0), math.pi)),
        (120, (math.radians(65.0), 0.0, math.pi * 2.0)),
    ]
    for frame, rot in ring_frames:
        ring.rotation_euler = rot
        ring.keyframe_insert(data_path="rotation_euler", frame=frame)

    if ring.animation_data and ring.animation_data.action:
        ring.animation_data.action.name = "LabRingOrbit"

    return pivot


def main() -> None:
    repo_root = Path(__file__).resolve().parents[2]
    blend_path, glb_path = ensure_directories(repo_root)

    build_calibration_asset()

    bpy.ops.wm.save_as_mainfile(filepath=str(blend_path))
    print(f"[blender-pipeline] Saved editable Blender source: {blend_path}")

    bpy.ops.export_scene.gltf(
        filepath=str(glb_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_animations=True,
        export_animation_mode="ACTIONS",
        export_frame_range=True,
        export_force_sampling=True,
    )
    print(
        f"[blender-pipeline] Exported GLB ({glb_path.stat().st_size} bytes): {glb_path}"
    )


if __name__ == "__main__":
    main()
