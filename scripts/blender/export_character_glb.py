"""
Re-export `artwork/blender/durga-character.blend` -> `public/models/character/character.glb`
without rebuilding from the upstream VRM source. Useful after manual edits in Blender GUI.

Execute in background mode:
  blender --background artwork/blender/durga-character.blend --python scripts/blender/export_character_glb.py
"""

from __future__ import annotations

from pathlib import Path
import bpy


def main() -> None:
    repo_root = Path(__file__).resolve().parents[2]
    glb_out = repo_root / "public" / "models" / "character" / "character.glb"
    glb_out.parent.mkdir(parents=True, exist_ok=True)

    bpy.ops.export_scene.gltf(
        filepath=str(glb_out),
        export_format="GLB",
        export_yup=True,
        export_apply=False,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=85,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_frame_range=False,
        export_force_sampling=True,
        export_def_bones=False,
        export_skins=True,
        export_morph=True,
        export_morph_animation=True,
    )
    print(f"[character-pipeline] Exported GLB ({glb_out.stat().st_size} bytes): {glb_out}")


if __name__ == "__main__":
    main()
