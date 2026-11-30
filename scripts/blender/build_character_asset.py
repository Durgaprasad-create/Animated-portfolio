"""
Phase 2 Character Asset Builder & Exporter (Blender 5.3+)

Builds an original young male anime character inspired by A Silent Voice from a
legally verified CC0 VRoid base (`HairSample_Male.vrm`), customizing:
  - Dark charcoal-navy casual hoodie texture & PBR cloth material
  - Relaxed matte black trousers
  - Sculpted minimalist low-top sneakers with off-white cupsoles & laces
  - Ergonomically fitted minimal fabric backpack + contoured shoulder straps
  - Natural dark charcoal messy hair & warm hazel-charcoal eyes
  - Proper PBR Principled BSDF shading (replacing unlit VRM emission shaders)
  - Clean seamless `Idle` (120f @ 30fps) and `Walk` (32f @ 30fps) skeletal clips

Outputs:
  - Editable Blender source: `artwork/blender/durga-character.blend`
  - Browser-ready optimized GLB: `public/models/character/character.glb`

Execute in background mode:
  blender --background --factory-startup --python scripts/blender/build_character_asset.py
"""

from __future__ import annotations

import math
import shutil
from pathlib import Path
import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


FPS = 30
IDLE_FRAMES = 120
WALK_FRAMES = 32


def ensure_paths(repo_root: Path) -> tuple[Path, Path, Path]:
    source_vrm = repo_root / "artwork" / "blender" / "sources" / "HairSample_Male.vrm"
    if not source_vrm.exists():
        raise FileNotFoundError(
            f"Missing CC0 character base at {source_vrm}. "
            "Run `node scripts/assets/fetch-character-base.mjs` first."
        )

    blend_out = repo_root / "artwork" / "blender" / "durga-character.blend"
    glb_out = repo_root / "public" / "models" / "character" / "character.glb"
    blend_out.parent.mkdir(parents=True, exist_ok=True)
    glb_out.parent.mkdir(parents=True, exist_ok=True)
    return source_vrm, blend_out, glb_out


def remap_image_pixels(
    img: bpy.types.Image,
    fn,
    target_size: tuple[int, int] | None = None,
) -> None:
    if target_size is not None and (img.size[0] != target_size[0] or img.size[1] != target_size[1]):
        img.scale(target_size[0], target_size[1])

    w, h = img.size[0], img.size[1]
    arr = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(arr)
    rgba = arr.reshape((h, w, 4))
    rgba = fn(rgba)
    rgba = np.clip(rgba, 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()


def customize_textures() -> None:
    # 1. Hoodie: convert white/blue shaded hoodie -> deep charcoal-navy (#242A36 look)
    top_img = bpy.data.images.get("M00_006_01_Tops_01")
    if top_img is not None:
        def grade_hoodie(rgba: np.ndarray) -> np.ndarray:
            rgb = rgba[..., :3]
            lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
            # Preserve crease contrast while mapping bright folds into deep slate-navy
            shaped = np.power(np.clip(lum, 0.0, 1.0), 1.45)
            out = np.empty_like(rgba)
            out[..., 0] = 0.032 + shaped * 0.125
            out[..., 1] = 0.042 + shaped * 0.145
            out[..., 2] = 0.064 + shaped * 0.195
            out[..., 3] = rgba[..., 3]
            return out

        remap_image_pixels(top_img, grade_hoodie, target_size=(1024, 1024))

    # 2. Trousers: relaxed matte charcoal-black (#16181E)
    bot_img = bpy.data.images.get("M00_001_01_Bottoms_01")
    if bot_img is not None:
        def grade_trousers(rgba: np.ndarray) -> np.ndarray:
            rgb = rgba[..., :3]
            lum = 0.2126 * rgb[..., 0] + 0.7152 * rgb[..., 1] + 0.0722 * rgb[..., 2]
            shaped = np.power(np.clip(lum, 0.0, 1.0), 1.15)
            out = np.empty_like(rgba)
            out[..., 0] = 0.018 + shaped * 0.165
            out[..., 1] = 0.020 + shaped * 0.175
            out[..., 2] = 0.026 + shaped * 0.198
            out[..., 3] = rgba[..., 3]
            return out

        remap_image_pixels(bot_img, grade_trousers, target_size=(1024, 1024))

    # 3. Hair: neutralize violet highlight -> natural dark charcoal-brown/black
    hair_img = bpy.data.images.get("F00_000_Hair_00")
    if hair_img is not None:
        def grade_hair(rgba: np.ndarray) -> np.ndarray:
            rgb = rgba[..., :3]
            lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
            out = np.empty_like(rgba)
            out[..., 0] = lum * 0.92 + 0.008
            out[..., 1] = lum * 0.88 + 0.007
            out[..., 2] = lum * 0.86 + 0.008
            out[..., 3] = rgba[..., 3]
            return out

        remap_image_pixels(hair_img, grade_hair, target_size=(512, 1024))

    # 4. Eye iris: warm calm dark umber-hazel instead of vivid cobalt blue
    iris_img = bpy.data.images.get("M00_000_00_EyeIris_00")
    if iris_img is not None:
        def grade_iris(rgba: np.ndarray) -> np.ndarray:
            r, g, b = rgba[..., 0], rgba[..., 1], rgba[..., 2]
            lum = 0.22 * r + 0.45 * g + 0.33 * b
            out = np.empty_like(rgba)
            out[..., 0] = lum * 0.72 + 0.035
            out[..., 1] = lum * 0.50 + 0.022
            out[..., 2] = lum * 0.36 + 0.018
            out[..., 3] = rgba[..., 3]
            return out

        remap_image_pixels(iris_img, grade_iris, target_size=(512, 256))

    # 4b. De-fringe and deepen eyebrow, eyeline, and eyelash RGB so alpha blend has zero white halo
    for img_name, ink_rgb in (
        ("M00_000_00_FaceBrow_00", (0.018, 0.016, 0.018)),
        ("M00_000_00_FaceEyeline_00", (0.014, 0.012, 0.014)),
        ("M00_000_00_FaceEyelash_00", (0.014, 0.012, 0.014)),
    ):
        face_line_img = bpy.data.images.get(img_name)
        if face_line_img is not None:
            def clean_ink_alpha(rgba: np.ndarray, rgb=ink_rgb) -> np.ndarray:
                out = np.empty_like(rgba)
                alpha = rgba[..., 3]
                # Replace white matte background bleed with crisp dark ink color
                out[..., 0] = np.where(alpha > 0.01, rgb[0], 0.0)
                out[..., 1] = np.where(alpha > 0.01, rgb[1], 0.0)
                out[..., 2] = np.where(alpha > 0.01, rgb[2], 0.0)
                out[..., 3] = alpha
                return out

            remap_image_pixels(face_line_img, clean_ink_alpha)

    # 5. Downscale body skin texture cleanly for web budget
    body_img = bpy.data.images.get("M00_001_00_Body_00")
    if body_img is not None:
        remap_image_pixels(body_img, lambda x: x, target_size=(1024, 1024))


def convert_materials_to_pbr() -> None:
    """Replace VRM unlit emission graphs with clean Principled BSDF materials."""
    settings = {
        "HAIR": (0.64, 0.15, "CLIP", 0.40, 0.0),
        "Tops": (0.88, 0.10, "OPAQUE", 0.5, 0.0),
        "Bottoms": (0.86, 0.10, "OPAQUE", 0.5, 0.0),
        "SKIN": (0.80, 0.08, "OPAQUE", 0.5, 0.0),
        "FaceBrow": (0.78, 0.04, "BLEND", 0.2, 0.0),
        "FaceEyelash": (0.75, 0.04, "BLEND", 0.2, 0.0),
        "FaceEyeline": (0.75, 0.04, "BLEND", 0.2, 0.0),
        "FaceMouth": (0.72, 0.06, "BLEND", 0.2, 0.0),
        "EyeWhite": (0.55, 0.10, "OPAQUE", 0.5, 0.05),
        "EyeIris": (0.35, 0.22, "BLEND", 0.2, 0.04),
        "EyeHighlight": (0.25, 0.20, "BLEND", 0.2, 0.45),
        "EyeExtra": (0.45, 0.10, "BLEND", 0.2, 0.0),
    }

    for mat in bpy.data.materials:
        if mat.name in {"SneakerUpper", "SneakerSole", "SneakerLaces", "BackpackFabric", "BackpackPocket", "BackpackHardware"}:
            continue
        if not mat.node_tree:
            continue

        tex_image = None
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE" and node.image is not None:
                tex_image = node.image
                break

        roughness, spec, alpha_mode, cutoff, emissive_strength = (0.78, 0.10, "OPAQUE", 0.5, 0.0)
        for key, cfg in settings.items():
            if key in mat.name:
                roughness, spec, alpha_mode, cutoff, emissive_strength = cfg
                break

        nt = mat.node_tree
        nt.nodes.clear()

        output = nt.nodes.new("ShaderNodeOutputMaterial")
        output.location = (350, 0)

        bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
        bsdf.location = (60, 0)
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = 0.0
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = spec
        if "Emission Strength" in bsdf.inputs:
            bsdf.inputs["Emission Strength"].default_value = emissive_strength

        nt.links.new(bsdf.outputs["BSDF"], output.inputs["Surface"])

        if tex_image is not None:
            tex_node = nt.nodes.new("ShaderNodeTexImage")
            tex_node.location = (-260, 0)
            tex_node.image = tex_image
            nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
            if alpha_mode != "OPAQUE":
                nt.links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])
            if emissive_strength > 0.0 and "Emission Color" in bsdf.inputs:
                nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Emission Color"])

        if hasattr(mat, "blend_method"):
            mat.blend_method = alpha_mode
        if hasattr(mat, "alpha_threshold"):
            mat.alpha_threshold = cutoff
        mat.use_backface_culling = False


def make_pbr_material(
    name: str,
    color: tuple[float, float, float, float],
    roughness: float,
    metallic: float = 0.0,
    specular: float = 0.18,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    if getattr(mat, "node_tree", None) is None:
        mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf is not None:
        bsdf.inputs["Base Color"].default_value = color
        bsdf.inputs["Roughness"].default_value = roughness
        bsdf.inputs["Metallic"].default_value = metallic
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = specular
    return mat


def strip_loafers_and_hidden_feet(body: bpy.types.Object) -> None:
    """Remove old loafer geometry, turn ankle skin below cuff into dark socks, and hide inner foot."""
    shoe_mat_idx = next(
        (i for i, m in enumerate(body.data.materials) if m and "Shoes" in m.name),
        -1,
    )
    skin_mat_idx = next(
        (i for i, m in enumerate(body.data.materials) if m and "Body_00_SKIN" in m.name),
        -1,
    )

    sock_mat = make_pbr_material("AnkleSocks", (0.020, 0.022, 0.028, 1.0), roughness=0.90, specular=0.08)
    body.data.materials.append(sock_mat)
    sock_mat_idx = len(body.data.materials) - 1

    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.faces.ensure_lookup_table()

    to_delete = []
    for face in bm.faces:
        if face.material_index == shoe_mat_idx:
            to_delete.append(face)
        elif face.material_index == skin_mat_idx:
            avg_z = sum(v.co.z for v in face.verts) / len(face.verts)
            if avg_z < 0.088:
                to_delete.append(face)
            elif avg_z < 0.135:
                face.material_index = sock_mat_idx

    if to_delete:
        bmesh.ops.delete(bm, geom=to_delete, context="FACES")

    bm.to_mesh(body.data)
    bm.free()
    body.data.update()

    if shoe_mat_idx >= 0:
        old_mat = body.data.materials[shoe_mat_idx]
        body.data.materials.pop(index=shoe_mat_idx)
        if old_mat and old_mat.users == 0:
            bpy.data.materials.remove(old_mat)


def build_sneaker_half(
    bm: bmesh.types.BMesh,
    side_sign: float,
    x_center: float,
    upper_mat_idx: int,
    sole_mat_idx: int,
    laces_mat_idx: int,
) -> None:
    """Build one clean low-top minimalist sneaker with crisp horizontal cupsole seam."""
    # Stations along Y (heel -0.088 to toe +0.186): (y, half_width, z_bottom, z_top, x_offset)
    stations = [
        (-0.088, 0.032, 0.002, 0.078, 0.000),
        (-0.068, 0.040, 0.000, 0.094, 0.000),
        (-0.032, 0.043, 0.000, 0.098, 0.000),
        (0.015, 0.044, 0.000, 0.092, 0.001 * side_sign),
        (0.060, 0.046, 0.000, 0.080, 0.002 * side_sign),
        (0.105, 0.047, 0.000, 0.064, 0.002 * side_sign),
        (0.145, 0.043, 0.001, 0.050, 0.001 * side_sign),
        (0.172, 0.032, 0.002, 0.038, 0.000),
        (0.184, 0.017, 0.005, 0.029, -0.001 * side_sign),
    ]

    sole_height = 0.022
    # Fixed perimeter angle distribution so ring indices align identically at the sole seam:
    # i=0 (bottom center), i=1..2 (sole bottom outer), i=3 (sole top edge right),
    # i=4..12 (canvas upper arch), i=13 (sole top edge left), i=14..15 (sole bottom inner)
    n_seg = 16
    sole_seam_indices = {0, 1, 2, 13, 14, 15}  # quads strictly inside sole indices belong to sole!
    rows = []

    # Precompute clean normalized perimeter angles with exact ring stops at cupsole rim
    rim_ang = 0.16
    arc_pts = []
    # Bottom arc: -pi/2 -> 0 + rim_ang (4 steps: indices 0,1,2,3)
    for k in range(4):
        t = k / 3.0
        ang = -math.pi * 0.5 + t * (math.pi * 0.5 + rim_ang)
        arc_pts.append((ang, k < 3))
    # Upper crown arc: rim_ang -> pi - rim_ang (10 steps: indices 4..12, shared rim ends)
    for k in range(1, 9):
        t = k / 9.0
        ang = rim_ang + t * (math.pi - 2.0 * rim_ang)
        arc_pts.append((ang, False))
    # Left rim back to bottom: pi - rim_ang -> 3*pi/2 (indices 12,13,14,15)
    for k in range(4):
        t = k / 3.0
        ang = (math.pi - rim_ang) + t * (math.pi * 0.5 + rim_ang)
        arc_pts.append((ang, k > 0))

    n_seg = len(arc_pts)
    sole_ring_flags = [is_sole for _, is_sole in arc_pts]

    for y, hw, z_bot, z_top, dx in stations:
        cx = x_center + dx
        ring = []
        for idx, (ang, _) in enumerate(arc_pts):
            ca = math.cos(ang)
            sa = math.sin(ang)
            if idx in (0, 1, 2, 14, 15):
                # Flat rubber sole bottom & outer bevel
                z = z_bot if idx in (0, 1, 15) else z_bot + 0.004
                x = cx + ca * (hw * 1.02)
            elif idx in (3, 12):
                # Exact horizontal cupsole rim edge loop
                z = z_bot + sole_height
                x = cx + ca * (hw * 1.03)
            elif idx in (13,):
                z = z_bot + 0.011
                x = cx + ca * (hw * 1.03)
            else:
                # Upper canvas curve cleanly above cupsole rim
                t = max(0.0, min(1.0, (sa - math.sin(rim_ang)) / (1.0 - math.sin(rim_ang))))
                z = (z_bot + sole_height) + (z_top - (z_bot + sole_height)) * (t ** 0.72)
                x = cx + ca * (hw * (0.98 - 0.16 * t))
            ring.append(bm.verts.new((x, y, z)))
        rows.append(ring)

    for s in range(len(stations) - 1):
        for i in range(n_seg):
            j = (i + 1) % n_seg
            v00 = rows[s][i]
            v01 = rows[s][j]
            v11 = rows[s + 1][j]
            v10 = rows[s + 1][i]
            f = bm.faces.new((v00, v10, v11, v01))
            f.smooth = True
            in_sole = i in (12, 13, 14, 15, 0, 1, 2)
            f.material_index = sole_mat_idx if in_sole else upper_mat_idx
            _ = sole_seam_indices
            _ = sole_ring_flags

    # Cap heel and toe with pole vertices so Subsurf produces smooth rounded ends without sawtooth
    heel_center = bm.verts.new(
        (
            sum(v.co.x for v in rows[0]) / n_seg,
            stations[0][0] - 0.004,
            sum(v.co.z for v in rows[0]) / n_seg,
        )
    )
    for i in range(n_seg):
        j = (i + 1) % n_seg
        f = bm.faces.new((rows[0][j], rows[0][i], heel_center))
        f.material_index = sole_mat_idx if i in (12, 13, 14, 15, 0, 1, 2) else upper_mat_idx
        f.smooth = True

    toe_center = bm.verts.new(
        (
            sum(v.co.x for v in rows[-1]) / n_seg,
            stations[-1][0] + 0.005,
            stations[-1][2] + sole_height * 0.65,
        )
    )
    for i in range(n_seg):
        j = (i + 1) % n_seg
        f = bm.faces.new((rows[-1][i], rows[-1][j], toe_center))
        f.material_index = sole_mat_idx if i in (12, 13, 14, 15, 0, 1, 2) else upper_mat_idx
        f.smooth = True

    # Add 4 clean minimalist flat lace bars across the vamp
    for k in range(4):
        ly = 0.028 + k * 0.017
        lz = 0.088 - k * 0.0050
        lw = 0.022 - k * 0.0015
        ret = bmesh.ops.create_cube(bm, size=1.0)
        for v in ret["verts"]:
            v.co.x = x_center + v.co.x * (lw * 2.0) + 0.001 * side_sign
            v.co.y = ly + v.co.y * 0.0065
            v.co.z = lz + v.co.z * 0.0045
        for f in bm.faces:
            if all(v in ret["verts"] for v in f.verts):
                f.material_index = laces_mat_idx
                f.smooth = True


def create_sneakers(armature: bpy.types.Object) -> bpy.types.Object:
    upper_mat = make_pbr_material("SneakerUpper", (0.028, 0.032, 0.042, 1.0), roughness=0.86, specular=0.12)
    sole_mat = make_pbr_material("SneakerSole", (0.74, 0.75, 0.78, 1.0), roughness=0.72, specular=0.18)
    laces_mat = make_pbr_material("SneakerLaces", (0.68, 0.70, 0.73, 1.0), roughness=0.82, specular=0.12)

    mesh_data = bpy.data.meshes.new("Sneakers")
    mesh_data.materials.append(upper_mat)
    mesh_data.materials.append(sole_mat)
    mesh_data.materials.append(laces_mat)

    bm_all = bmesh.new()
    for side_sign, x_center in [(-1.0, -0.051), (1.0, 0.051)]:
        bm_half = bmesh.new()
        build_sneaker_half(bm_half, side_sign, x_center, 0, 1, 2)
        # Merge into bm_all via temporary mesh
        tmp = bpy.data.meshes.new("_tmp_sneaker")
        bm_half.to_mesh(tmp)
        bm_half.free()
        bm_all.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)

    bmesh.ops.recalc_face_normals(bm_all, faces=bm_all.faces)
    bm_all.to_mesh(mesh_data)
    bm_all.free()

    obj = bpy.data.objects.new("Sneakers", mesh_data)
    bpy.context.collection.objects.link(obj)

    subsurf = obj.modifiers.new("Subsurf", "SUBSURF")
    subsurf.levels = 1
    subsurf.render_levels = 1
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="Subsurf")

    # Assign exact Foot & ToeBase bone weights smoothly
    vg_l_foot = obj.vertex_groups.new(name="J_Bip_L_Foot")
    vg_l_toe = obj.vertex_groups.new(name="J_Bip_L_ToeBase")
    vg_r_foot = obj.vertex_groups.new(name="J_Bip_R_Foot")
    vg_r_toe = obj.vertex_groups.new(name="J_Bip_R_ToeBase")

    for v in obj.data.vertices:
        is_left = v.co.x < 0.0
        t = min(1.0, max(0.0, (v.co.y - 0.082) / 0.036))
        if is_left:
            if 1.0 - t > 0.0:
                vg_l_foot.add([v.index], 1.0 - t, "REPLACE")
            if t > 0.0:
                vg_l_toe.add([v.index], t, "REPLACE")
        else:
            if 1.0 - t > 0.0:
                vg_r_foot.add([v.index], 1.0 - t, "REPLACE")
            if t > 0.0:
                vg_r_toe.add([v.index], t, "REPLACE")

    obj.parent = armature
    arm_mod = obj.modifiers.new("Armature", "ARMATURE")
    arm_mod.object = armature
    return obj


def create_minimal_backpack(
    armature: bpy.types.Object,
    body: bpy.types.Object,
) -> bpy.types.Object:
    """Create a tailored minimal fabric backpack fitted flush to the hoodie back & shoulders."""
    fabric_mat = make_pbr_material("BackpackFabric", (0.022, 0.026, 0.035, 1.0), roughness=0.88, specular=0.10)
    pocket_mat = make_pbr_material("BackpackPocket", (0.032, 0.037, 0.049, 1.0), roughness=0.86, specular=0.12)
    hardware_mat = make_pbr_material("BackpackHardware", (0.14, 0.16, 0.20, 1.0), roughness=0.36, metallic=0.65, specular=0.45)

    depsgraph = bpy.context.evaluated_depsgraph_get()
    body_bvh = BVHTree.FromObject(body, depsgraph)

    def back_y_at(x: float, z: float) -> float:
        hit, _, _, _ = body_bvh.ray_cast(Vector((x, -0.45, z)), Vector((0.0, 1.0, 0.0)), 0.6)
        if hit is not None:
            return min(-0.095, hit.y)
        return -0.118

    mesh_data = bpy.data.meshes.new("Backpack")
    mesh_data.materials.append(fabric_mat)
    mesh_data.materials.append(pocket_mat)
    mesh_data.materials.append(hardware_mat)

    bm = bmesh.new()

    # 1. Main pack shell (softly tapered minimal daypack, z=1.05..1.375)
    # Cross-sections: (z, half_w, depth_extra)
    slices = [
        (1.050, 0.102, 0.062),
        (1.080, 0.122, 0.105),
        (1.160, 0.128, 0.118),
        (1.250, 0.124, 0.114),
        (1.325, 0.108, 0.096),
        (1.365, 0.084, 0.066),
        (1.380, 0.056, 0.035),
    ]
    n_ring = 16
    pack_rings = []
    for z, hw, depth in slices:
        ring = []
        for i in range(n_ring):
            ang = (2.0 * math.pi * i) / n_ring
            ca = math.cos(ang)
            sa = math.sin(ang)
            # Superellipse square-rounded profile
            sx = math.copysign(abs(ca) ** 0.72, ca) * hw
            y_surf = back_y_at(sx * 0.75, min(1.34, z))
            if sa >= 0:
                # Inner back panel hugs hoodie cleanly
                sy = y_surf - 0.003 - (0.012 * (1.0 - sa))
            else:
                # Outer rounded volume away from back
                sy = y_surf - 0.015 - (max(0.0, -sa) ** 0.78) * depth
            ring.append(bm.verts.new((sx, sy, z)))
        pack_rings.append(ring)

    for s in range(len(slices) - 1):
        for i in range(n_ring):
            j = (i + 1) % n_ring
            f = bm.faces.new((pack_rings[s][i], pack_rings[s + 1][i], pack_rings[s + 1][j], pack_rings[s][j]))
            f.material_index = 0
            f.smooth = True

    f_bot = bm.faces.new(pack_rings[0][::-1])
    f_bot.material_index = 0
    f_bot.smooth = True
    f_top = bm.faces.new(pack_rings[-1])
    f_top.material_index = 0
    f_top.smooth = True

    # 2. Front minimal zippered pocket panel (lower outer half of backpack)
    p_slices = [
        (1.075, 0.098, 0.122),
        (1.135, 0.104, 0.130),
        (1.205, 0.100, 0.126),
        (1.235, 0.092, 0.118),
    ]
    p_rings = []
    for z, hw, depth in p_slices:
        ring = []
        for i in range(10):
            ang = math.pi + (math.pi * i) / 9.0  # front-facing outer arc (-Y side)
            ca = math.cos(ang)
            sa = math.sin(ang)
            sx = math.copysign(abs(ca) ** 0.75, ca) * hw
            y_surf = back_y_at(sx * 0.7, z)
            sy = y_surf - 0.018 - (max(0.0, -sa) ** 0.8) * depth
            ring.append(bm.verts.new((sx, sy, z)))
        p_rings.append(ring)

    for s in range(len(p_slices) - 1):
        for i in range(9):
            f = bm.faces.new((p_rings[s][i], p_rings[s][i + 1], p_rings[s + 1][i + 1], p_rings[s + 1][i]))
            f.material_index = 1
            f.smooth = True

    # Subtle gunmetal zipper trim & pull tab
    zip_ret = bmesh.ops.create_cube(bm, size=1.0)
    y_zip = back_y_at(0.0, 1.225) - 0.136
    for v in zip_ret["verts"]:
        v.co.x = v.co.x * 0.155
        v.co.y = y_zip + v.co.y * 0.008
        v.co.z = 1.225 + v.co.z * 0.008
    for f in bm.faces:
        if all(v in zip_ret["verts"] for v in f.verts):
            f.material_index = 2
            f.smooth = True

    pull_ret = bmesh.ops.create_cube(bm, size=1.0)
    for v in pull_ret["verts"]:
        v.co.x = 0.036 + v.co.x * 0.009
        v.co.y = (y_zip - 0.005) + v.co.y * 0.005
        v.co.z = 1.213 + v.co.z * 0.020
    for f in bm.faces:
        if all(v in pull_ret["verts"] for v in f.verts):
            f.material_index = 2
            f.smooth = True

    # 3. Top minimal haul loop
    loop_pts = [
        Vector((-0.032, back_y_at(-0.03, 1.35) - 0.038, 1.372)),
        Vector((-0.024, back_y_at(-0.02, 1.35) - 0.044, 1.404)),
        Vector((0.0, back_y_at(0.0, 1.35) - 0.046, 1.412)),
        Vector((0.024, back_y_at(0.02, 1.35) - 0.044, 1.404)),
        Vector((0.032, back_y_at(0.03, 1.35) - 0.038, 1.372)),
    ]
    loop_rings = []
    for k, pt in enumerate(loop_pts):
        tang = (loop_pts[min(len(loop_pts) - 1, k + 1)] - loop_pts[max(0, k - 1)]).normalized()
        side = Vector((0.0, 1.0, 0.0))
        norm = tang.cross(side).normalized()
        r = [
            bm.verts.new(pt - side * 0.009 - norm * 0.003),
            bm.verts.new(pt + side * 0.009 - norm * 0.003),
            bm.verts.new(pt + side * 0.009 + norm * 0.003),
            bm.verts.new(pt - side * 0.009 + norm * 0.003),
        ]
        loop_rings.append(r)
    for k in range(len(loop_rings) - 1):
        for i in range(4):
            j = (i + 1) % 4
            f = bm.faces.new((loop_rings[k][i], loop_rings[k + 1][i], loop_rings[k + 1][j], loop_rings[k][j]))
            f.material_index = 0
            f.smooth = True

    # 4. Ergonomically ray-fitted padded shoulder straps (Left & Right)
    for side in (-1.0, 1.0):
        # Route straps cleanly over outer shoulders (x ~ +-0.125), well clear of the hood rim
        raw_guides = [
            Vector((side * 0.072, back_y_at(side * 0.072, 1.35) - 0.026, 1.362)),
            Vector((side * 0.112, -0.115, 1.405)),
            Vector((side * 0.132, -0.055, 1.448)),
            Vector((side * 0.136, 0.005, 1.456)),
            Vector((side * 0.132, 0.055, 1.438)),
            Vector((side * 0.124, 0.088, 1.400)),
            Vector((side * 0.120, 0.106, 1.345)),
            Vector((side * 0.120, 0.114, 1.285)),
            Vector((side * 0.124, 0.116, 1.225)),
            Vector((side * 0.132, 0.088, 1.168)),
            Vector((side * 0.146, 0.015, 1.118)),
            Vector((side * 0.136, -0.068, 1.085)),
            Vector((side * 0.116, back_y_at(side * 0.11, 1.07) - 0.025, 1.072)),
        ]

        fitted_pts = []
        fitted_norms = []
        for idx, g in enumerate(raw_guides):
            if 1 <= idx <= len(raw_guides) - 2:
                target_axis = Vector((side * 0.075, 0.005, min(1.38, g.z - 0.03)))
                direction = (target_axis - g).normalized()
                hit, nrm, _, _ = body_bvh.ray_cast(g - direction * 0.25, direction, 0.55)
                if hit is not None and nrm is not None and hit.z <= 1.455:
                    offset_pt = hit + nrm.normalized() * 0.0095
                    fitted_pts.append(offset_pt)
                    fitted_norms.append(nrm.normalized())
                    continue
            loc, nrm, _, _ = body_bvh.find_nearest(g)
            if loc is not None and nrm is not None:
                fitted_pts.append(g)
                fitted_norms.append(nrm.normalized())
            else:
                fitted_pts.append(g)
                fitted_norms.append(Vector((side, 0.0, 0.2)).normalized())

        strap_rings = []
        for k, pt in enumerate(fitted_pts):
            tang = (fitted_pts[min(len(fitted_pts) - 1, k + 1)] - fitted_pts[max(0, k - 1)]).normalized()
            out_n = fitted_norms[k]
            width_dir = tang.cross(out_n).normalized()
            half_w = 0.022 if k <= 8 else 0.014
            thick = 0.008 if k <= 8 else 0.005
            corners = [
                pt - width_dir * half_w - out_n * 0.002,
                pt + width_dir * half_w - out_n * 0.002,
                pt + width_dir * (half_w * 0.88) + out_n * thick,
                pt - width_dir * (half_w * 0.88) + out_n * thick,
            ]
            strap_rings.append([bm.verts.new(c) for c in corners])

        for k in range(len(strap_rings) - 1):
            for i in range(4):
                j = (i + 1) % 4
                f = bm.faces.new(
                    (strap_rings[k][i], strap_rings[k + 1][i], strap_rings[k + 1][j], strap_rings[k][j])
                )
                f.material_index = 0
                f.smooth = True

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bm.to_mesh(mesh_data)
    bm.free()

    obj = bpy.data.objects.new("Backpack", mesh_data)
    bpy.context.collection.objects.link(obj)

    subsurf = obj.modifiers.new("Subsurf", "SUBSURF")
    subsurf.levels = 1
    subsurf.render_levels = 1
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier="Subsurf")

    # Smooth normalized weights across Spine, Chest, UpperChest
    vg_spine = obj.vertex_groups.new(name="J_Bip_C_Spine")
    vg_chest = obj.vertex_groups.new(name="J_Bip_C_Chest")
    vg_upper = obj.vertex_groups.new(name="J_Bip_C_UpperChest")

    for v in obj.data.vertices:
        z = v.co.z
        if z <= 1.15:
            w_s, w_c, w_u = 0.55, 0.45, 0.0
        elif z <= 1.28:
            t = (z - 1.15) / 0.13
            w_s = 0.55 * (1.0 - t)
            w_c = 0.45 + 0.35 * t
            w_u = 0.20 * t
        else:
            t = min(1.0, (z - 1.28) / 0.18)
            w_s = 0.0
            w_c = 0.80 * (1.0 - t * 0.7)
            w_u = 0.20 + 0.56 * t
        total = w_s + w_c + w_u
        if w_s > 0.0:
            vg_spine.add([v.index], w_s / total, "REPLACE")
        if w_c > 0.0:
            vg_chest.add([v.index], w_c / total, "REPLACE")
        if w_u > 0.0:
            vg_upper.add([v.index], w_u / total, "REPLACE")

    obj.parent = armature
    arm_mod = obj.modifiers.new("Armature", "ARMATURE")
    arm_mod.object = armature
    return obj


def set_bone_rot(arm: bpy.types.Object, name: str, x_deg: float, y_deg: float, z_deg: float, frame: int) -> None:
    pb = arm.pose.bones.get(name)
    if pb is None:
        return
    pb.rotation_mode = "XYZ"
    pb.rotation_euler = (math.radians(x_deg), math.radians(y_deg), math.radians(z_deg))
    pb.keyframe_insert(data_path="rotation_euler", frame=frame)


def set_bone_loc(arm: bpy.types.Object, name: str, loc: tuple[float, float, float], frame: int) -> None:
    pb = arm.pose.bones.get(name)
    if pb is None:
        return
    pb.location = loc
    pb.keyframe_insert(data_path="location", frame=frame)


def reset_all_pose_bones(arm: bpy.types.Object) -> None:
    for pb in arm.pose.bones:
        pb.rotation_mode = "XYZ"
        pb.rotation_euler = (0.0, 0.0, 0.0)
        pb.location = (0.0, 0.0, 0.0)


def apply_relaxed_fingers(arm: bpy.types.Object, frame: int, curl_boost: float = 0.0) -> None:
    for side, sgn in (("L", 1.0), ("R", -1.0)):
        for finger, base_curl in (("Index", 18.0), ("Middle", 22.0), ("Ring", 26.0), ("Little", 30.0)):
            c1 = base_curl + curl_boost
            c2 = (base_curl + 10.0) + curl_boost
            c3 = (base_curl + 4.0) + curl_boost * 0.5
            set_bone_rot(arm, f"J_Bip_{side}_{finger}1", 0.0, 0.0, sgn * c1, frame)
            set_bone_rot(arm, f"J_Bip_{side}_{finger}2", 0.0, 0.0, sgn * c2, frame)
            set_bone_rot(arm, f"J_Bip_{side}_{finger}3", 0.0, 0.0, sgn * c3, frame)

        # Tuck thumb gently inward toward palm instead of sticking straight out
        set_bone_rot(arm, f"J_Bip_{side}_Thumb1", -6.0, -sgn * 8.0, sgn * 16.0, frame)
        set_bone_rot(arm, f"J_Bip_{side}_Thumb2", 0.0, -sgn * 6.0, sgn * 14.0, frame)
        set_bone_rot(arm, f"J_Bip_{side}_Thumb3", 0.0, 0.0, sgn * 10.0, frame)


def build_idle_animation(arm: bpy.types.Object, face: bpy.types.Object | None) -> bpy.types.Action:
    reset_all_pose_bones(arm)
    action = bpy.data.actions.new(name="Idle")
    arm.animation_data_create()
    arm.animation_data.action = action

    # Keyframe smooth periodic idle breathing, weight shift & calm glance (frames 1..120)
    sample_frames = list(range(1, IDLE_FRAMES, 6)) + [IDLE_FRAMES]
    for f in sample_frames:
        u = (f - 1) / (IDLE_FRAMES - 1)
        breath = math.sin(2.0 * math.pi * u * 2.0)  # 2 breath cycles in 4s
        sway = math.sin(2.0 * math.pi * u)  # 1 slow weight-shift cycle

        # Subtle natural contrapposto weight shift
        set_bone_loc(arm, "J_Bip_C_Hips", (0.007 * sway, -0.004 + 0.002 * breath, 0.0), f)
        set_bone_rot(arm, "J_Bip_C_Hips", 1.0, 1.5 * sway, -1.2 * sway, f)
        set_bone_rot(arm, "J_Bip_C_Spine", 1.5 + 0.6 * breath, -0.8 * sway, 0.9 * sway, f)
        set_bone_rot(arm, "J_Bip_C_Chest", 1.2 + 1.0 * breath, -0.5 * sway, 0.5 * sway, f)
        set_bone_rot(arm, "J_Bip_C_UpperChest", 0.8 + 0.8 * breath, 0.0, 0.0, f)
        set_bone_rot(arm, "J_Bip_C_Neck", -1.2 - 0.5 * breath, 1.2 * sway, 0.0, f)
        set_bone_rot(arm, "J_Bip_C_Head", -1.5 - 0.4 * breath, 2.2 * sway, -0.6 * sway, f)

        # Relaxed arms resting naturally close to sides, palms turned smoothly inward
        set_bone_rot(arm, "J_Bip_L_Shoulder", 0.0, 0.0, 4.5 - 0.8 * breath, f)
        set_bone_rot(arm, "J_Bip_R_Shoulder", 0.0, 0.0, -4.5 + 0.8 * breath, f)
        set_bone_rot(arm, "J_Bip_L_UpperArm", 2.0 + 1.0 * sway, -6.0, 77.5 - 0.7 * breath, f)
        set_bone_rot(arm, "J_Bip_R_UpperArm", 1.0 - 1.0 * sway, 6.0, -77.5 + 0.7 * breath, f)
        set_bone_rot(arm, "J_Bip_L_LowerArm", 0.0, -17.0 - 1.2 * breath, 0.0, f)
        set_bone_rot(arm, "J_Bip_R_LowerArm", 0.0, 16.0 + 1.2 * breath, 0.0, f)
        set_bone_rot(arm, "J_Bip_L_Hand", -8.0, -4.0, 4.0, f)
        set_bone_rot(arm, "J_Bip_R_Hand", -8.0, 4.0, -4.0, f)

        apply_relaxed_fingers(arm, f, curl_boost=0.0)

        # Grounded natural stance (slight knee softness, feet planted slightly wider than rest)
        set_bone_rot(arm, "J_Bip_L_UpperLeg", 2.0 + 0.8 * sway, 0.0, -2.5, f)
        set_bone_rot(arm, "J_Bip_R_UpperLeg", -2.5 - 0.8 * sway, 0.0, 2.5, f)
        set_bone_rot(arm, "J_Bip_L_LowerLeg", -4.5 - 0.8 * sway, 0.0, 0.0, f)
        set_bone_rot(arm, "J_Bip_R_LowerLeg", -3.0 + 0.5 * sway, 0.0, 0.0, f)
        set_bone_rot(arm, "J_Bip_L_Foot", 2.5, 2.0, 1.5, f)
        set_bone_rot(arm, "J_Bip_R_Foot", 5.0, -2.0, -1.5, f)

        # Gentle secondary hoodie string sway
        set_bone_rot(arm, "J_Sec_L_HoodString1", 1.5 * breath, 0.0, 0.5 * sway, f)
        set_bone_rot(arm, "J_Sec_R_HoodString1", 1.5 * breath, 0.0, 0.5 * sway, f)

    # Periodic calm eye blink on Face shape key `target_10`
    if face is not None and face.data.shape_keys is not None:
        kb = face.data.shape_keys.key_blocks.get("target_10")
        if kb is not None:
            for bf, val in ((1, 0.0), (66, 0.0), (70, 0.92), (75, 0.0), (120, 0.0)):
                kb.value = val
                kb.keyframe_insert(data_path="value", frame=bf)

    return action


def build_walk_animation(arm: bpy.types.Object) -> bpy.types.Action:
    reset_all_pose_bones(arm)
    action = bpy.data.actions.new(name="Walk")
    arm.animation_data_create()
    arm.animation_data.action = action

    # Seamless 32-frame human walk cycle @ 30fps (~1.067s per full stride)
    for f in range(1, WALK_FRAMES + 1):
        u = (f - 1) / (WALK_FRAMES - 1)
        ph = 2.0 * math.pi * u  # 0 = R heel strike; pi = L heel strike

        # Hips bob (lowest during weight absorption, highest at passing), sway & twist
        hip_bob = -0.024 + 0.020 * math.sin(2.0 * ph - math.pi * 0.35)
        hip_sway = 0.016 * math.cos(ph)
        hip_yaw = 5.5 * math.cos(ph)
        hip_tilt = 2.6 * math.cos(ph)

        set_bone_loc(arm, "J_Bip_C_Hips", (hip_sway, hip_bob, 0.0), f)
        set_bone_rot(arm, "J_Bip_C_Hips", 3.5, hip_yaw, hip_tilt, f)

        # Torso forward lean & natural counter-rotation against hips
        set_bone_rot(arm, "J_Bip_C_Spine", 3.2, -2.5 * math.cos(ph), -1.2 * math.cos(ph), f)
        set_bone_rot(arm, "J_Bip_C_Chest", 2.2, -3.2 * math.cos(ph), -1.0 * math.cos(ph), f)
        set_bone_rot(arm, "J_Bip_C_UpperChest", 1.2, -1.8 * math.cos(ph), 0.0, f)

        # Stabilized calm head looking softly forward
        set_bone_rot(arm, "J_Bip_C_Neck", -2.5, 1.5 * math.cos(ph), 0.0, f)
        set_bone_rot(arm, "J_Bip_C_Head", -3.0 + 0.8 * math.sin(2.0 * ph), 3.0 * math.cos(ph), 0.0, f)

        # Leg kinematics helper (R at phase=ph, L at phase=ph+pi)
        for side, offset, sgn in (("R", 0.0, 1.0), ("L", math.pi, -1.0)):
            p = ph + offset
            # Thigh swing: +23 deg forward at contact (p=0), -18 deg back at pushoff (p=pi)
            thigh_x = 22.0 * math.cos(p) + 2.5 * math.sin(p) + 2.5
            # Knee bend: small absorption bend at p=0.45, big passing swing bend at p=3pi/2
            swing_bend = max(0.0, -math.sin(p))  # peaks at p=1.5*pi (passing swing forward)
            absorb_bend = max(0.0, math.sin(p)) * max(0.0, math.cos(p)) * 1.4
            knee_x = -(6.0 + 42.0 * (swing_bend ** 1.15) + 12.0 * absorb_bend)

            # Foot & toe pitch for heel-strike -> flat -> push-off
            foot_x = 12.0 * math.cos(p) - 14.0 * max(0.0, -math.cos(p + 0.4))
            toe_x = 22.0 * max(0.0, -math.cos(p + 0.25))

            set_bone_rot(arm, f"J_Bip_{side}_UpperLeg", thigh_x, 0.0, sgn * 1.8, f)
            set_bone_rot(arm, f"J_Bip_{side}_LowerLeg", knee_x, 0.0, 0.0, f)
            set_bone_rot(arm, f"J_Bip_{side}_Foot", foot_x, 0.0, -sgn * 1.2, f)
            set_bone_rot(arm, f"J_Bip_{side}_ToeBase", toe_x, 0.0, 0.0, f)

        # Opposing arm swing (Left arm forward when Right leg forward -> -cos(ph) on Left, +cos(ph) on Right?
        #Wait: +X on UpperArm pitches arm FORWARD! When R leg is forward (ph=0), L arm swings forward (+X)!)
        for side, arm_p, z_drop, elbow_sign in (("L", 1.0, 76.5, -1.0), ("R", -1.0, -76.5, 1.0)):
            swing_val = arm_p * math.cos(ph)  # +1 when swinging forward
            arm_x = 16.5 * swing_val + 1.5
            elbow_y = elbow_sign * (18.0 + 16.0 * max(0.0, swing_val + 0.25))

            set_bone_rot(arm, f"J_Bip_{side}_Shoulder", 1.5 * swing_val, 0.0, -elbow_sign * 4.5, f)
            set_bone_rot(arm, f"J_Bip_{side}_UpperArm", arm_x, elbow_sign * 5.0, z_drop, f)
            set_bone_rot(arm, f"J_Bip_{side}_LowerArm", 0.0, elbow_y, 0.0, f)
            set_bone_rot(arm, f"J_Bip_{side}_Hand", -6.0, elbow_sign * 4.0, -elbow_sign * 3.0, f)

        apply_relaxed_fingers(arm, f, curl_boost=4.0)

        # Subtle drawstring & hood bounce
        set_bone_rot(arm, "J_Sec_L_HoodString1", 3.5 * math.sin(2.0 * ph), 0.0, 2.0 * math.cos(ph), f)
        set_bone_rot(arm, "J_Sec_R_HoodString1", 3.5 * math.sin(2.0 * ph), 0.0, 2.0 * math.cos(ph), f)

    return action


def push_to_nla(arm: bpy.types.Object, action: bpy.types.Action, track_name: str) -> None:
    track = arm.animation_data.nla_tracks.new()
    track.name = track_name
    strip = track.strips.new(name=track_name, start=1, action=action)
    strip.action_frame_start = action.frame_range[0]
    strip.action_frame_end = action.frame_range[1]


def main() -> None:
    repo_root = Path(__file__).resolve().parents[2]
    source_vrm, blend_out, glb_out = ensure_paths(repo_root)

    # Copy VRM temporarily as .glb so Blender's built-in glTF importer accepts it cleanly
    temp_glb = blend_out.parent / "_tmp_import_base.glb"
    shutil.copyfile(source_vrm, temp_glb)

    try:
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=str(temp_glb))
    finally:
        if temp_glb.exists():
            temp_glb.unlink()

    scene = bpy.context.scene
    scene.render.fps = FPS
    scene.frame_start = 1
    scene.frame_end = IDLE_FRAMES

    # Clean unused VRoid placeholder Icosphere
    ico = bpy.data.objects.get("Icosphere")
    if ico is not None:
        bpy.data.objects.remove(ico, do_unlink=True)

    armature = next(obj for obj in bpy.data.objects if obj.type == "ARMATURE")
    body = bpy.data.objects["Body"]
    face = bpy.data.objects.get("Face")

    customize_textures()
    convert_materials_to_pbr()
    strip_loafers_and_hidden_feet(body)
    create_sneakers(armature)
    create_minimal_backpack(armature, body)

    # Author Idle & Walk animations
    idle_action = build_idle_animation(armature, face)
    walk_action = build_walk_animation(armature)

    # Register both clips cleanly as NLA tracks and keep Idle posed as default
    armature.animation_data_create()
    push_to_nla(armature, idle_action, "Idle")
    push_to_nla(armature, walk_action, "Walk")

    if face is not None and face.data.shape_keys and face.data.shape_keys.animation_data:
        sk_action = face.data.shape_keys.animation_data.action
        if sk_action is not None:
            sk_action.name = "Idle_FaceBlink"
            sk_track = face.data.shape_keys.animation_data.nla_tracks.new()
            sk_track.name = "Idle"
            sk_strip = sk_track.strips.new(name="Idle", start=1, action=sk_action)
            sk_strip.action_frame_start = sk_action.frame_range[0]
            sk_strip.action_frame_end = sk_action.frame_range[1]
            face.data.shape_keys.animation_data.action = None

    # Set Idle as active preview action on Frame 1
    armature.animation_data.action = idle_action
    scene.frame_set(1)

    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(blend_out))
    print(f"[character-pipeline] Saved editable .blend: {blend_out}")

    # Export clean glTF binary with NLA tracks (`Idle`, `Walk`) and optimized WebP textures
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
    print(
        f"[character-pipeline] Exported GLB ({glb_out.stat().st_size} bytes): {glb_out}"
    )


if __name__ == "__main__":
    main()
