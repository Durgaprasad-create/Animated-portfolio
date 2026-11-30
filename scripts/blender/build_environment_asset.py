"""
Builds the morning Japanese-inspired suburban street 3D architectural base and
foliage geometry for Durga Prasad's interactive portfolio in Blender 5.3+.

Coordinate convention:
  Authored in Three.js world space helpers (tx right, ty up, tz toward camera / -tz down street)
  and converted cleanly to Blender Z-up space: (tx, -tz, ty), so glTF Y-up export matches
  1:1 without object-level rotation hacks or inverted winding.

Outputs:
  - artwork/blender/morning-street.blend
  - public/models/environment/morning-street.glb
"""

from __future__ import annotations

import math
import os
import random
import bpy
import bmesh
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
REPO_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, "..", ".."))
RAW_TEX_DIR = os.path.join(REPO_ROOT, "artwork", "textures", "environment", "raw")
PAINTED_TEX_DIR = os.path.join(REPO_ROOT, "artwork", "textures", "environment", "painted")
BLEND_OUT = os.path.join(REPO_ROOT, "artwork", "blender", "morning-street.blend")
GLB_OUT = os.path.join(REPO_ROOT, "public", "models", "environment", "morning-street.glb")

os.makedirs(os.path.dirname(BLEND_OUT), exist_ok=True)
os.makedirs(os.path.dirname(GLB_OUT), exist_ok=True)


def v3(tx: float, ty: float, tz: float) -> Vector:
    """Convert Three.js world point (x right, y up, z toward camera) -> Blender Z-up."""
    return Vector((tx, -tz, ty))


def clear_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for collection in list(bpy.data.collections):
        bpy.data.collections.remove(collection)
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.scene.unit_settings.scale_length = 1.0


def load_image_tex(filename: str) -> bpy.types.Image:
    directory, basename = (PAINTED_TEX_DIR, filename.removeprefix("painted/")) if filename.startswith("painted/") else (RAW_TEX_DIR, filename)
    path = os.path.join(directory, basename)
    img = bpy.data.images.load(path, check_existing=True)
    return img


def make_pbr_material(
    name: str,
    color: tuple[float, float, float, float] = (0.85, 0.85, 0.82, 1.0),
    roughness: float = 0.86,
    metallic: float = 0.0,
    specular: float = 0.24,
    image_file: str | None = None,
    alpha_clip: bool = False,
    alpha_blend: bool = False,
    fixed_alpha: float = 1.0,
    emission_strength: float = 0.0,
) -> bpy.types.Material:
    mat = bpy.data.materials.new(name=name)
    if getattr(mat, "node_tree", None) is None:
        mat.use_nodes = True

    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (360, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (60, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular

    if image_file is not None:
        tex_node = nt.nodes.new("ShaderNodeTexImage")
        tex_node.location = (-260, 0)
        tex_node.image = load_image_tex(image_file)
        nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Base Color"])
        if alpha_clip:
            nt.links.new(tex_node.outputs["Alpha"], bsdf.inputs["Alpha"])
        if emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
            nt.links.new(tex_node.outputs["Color"], bsdf.inputs["Emission Color"])
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    else:
        bsdf.inputs["Base Color"].default_value = color
        if emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = color
            bsdf.inputs["Emission Strength"].default_value = emission_strength

    if alpha_clip:
        mat.blend_method = "CLIP"
        mat.alpha_threshold = 0.45
        mat.use_backface_culling = False
    elif alpha_blend:
        mat.blend_method = "BLEND"
        bsdf.inputs["Alpha"].default_value = fixed_alpha
        mat.use_backface_culling = False
    else:
        mat.use_backface_culling = True

    return mat


def create_mesh_object(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material, collection: bpy.types.Collection) -> bpy.types.Object:
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    collection.objects.link(obj)
    return obj


def apply_box_uvs(bm: bmesh.types.BMesh, scale_u: float = 2.0, scale_v: float = 2.0, u_offset: float = 0.0, v_offset: float = 0.0) -> None:
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in face.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                u, v = co.x / scale_u, co.y / scale_v
            elif ax >= ay:
                u, v = co.y / scale_u, co.z / scale_v
            else:
                u, v = co.x / scale_u, co.z / scale_v
            loop[uv_layer].uv = (u + u_offset, v + v_offset)


def add_three_box(
    bm: bmesh.types.BMesh,
    x0: float,
    x1: float,
    y0: float,
    y1: float,
    z0: float,
    z1: float,
) -> list[bmesh.types.BMesh]:
    """Add an axis-aligned box specified in Three.js world bounds (z0 < z1, y0 < y1, x0 < x1)."""
    cx = (x0 + x1) * 0.5
    cy = (y0 + y1) * 0.5
    cz = (z0 + z1) * 0.5
    sx = abs(x1 - x0)
    sy = abs(y1 - y0)
    sz = abs(z1 - z0)
    mat_scale = Matrix.Diagonal((sx, sz, sy, 1.0))
    mat_trans = Matrix.Translation(v3(cx, cy, cz))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=mat_trans @ mat_scale)
    verts = ret["verts"]
    faces = list({f for v in verts for f in v.link_faces})
    bmesh.ops.recalc_face_normals(bm, faces=faces)
    return faces


def add_quad_facing(
    bm: bmesh.types.BMesh,
    bl: Vector,
    br: Vector,
    tr: Vector,
    tl: Vector,
    desired_normal_three: Vector,
    uv_rect: tuple[float, float, float, float] = (0.0, 0.0, 1.0, 1.0),
) -> None:
    """Create a single-sided UV-mapped quad in Blender space checking front normal."""
    uv_layer = bm.loops.layers.uv.verify()
    verts = [bm.verts.new(bl), bm.verts.new(br), bm.verts.new(tr), bm.verts.new(tl)]
    face = bm.faces.new(verts)
    desired_bl = Vector((desired_normal_three.x, -desired_normal_three.z, desired_normal_three.y))
    face.normal_update()
    if face.normal.dot(desired_bl) < 0.0:
        face.normal_flip()
        uvs = [(uv_rect[0], uv_rect[1]), (uv_rect[0], uv_rect[3]), (uv_rect[2], uv_rect[3]), (uv_rect[2], uv_rect[1])]
        # Re-map UVs by matching actual corner positions after flip
        corner_map = {
            verts[0]: (uv_rect[0], uv_rect[1]),
            verts[1]: (uv_rect[2], uv_rect[1]),
            verts[2]: (uv_rect[2], uv_rect[3]),
            verts[3]: (uv_rect[0], uv_rect[3]),
        }
        for loop in face.loops:
            loop[uv_layer].uv = corner_map[loop.vert]
    else:
        uvs = [(uv_rect[0], uv_rect[1]), (uv_rect[2], uv_rect[1]), (uv_rect[2], uv_rect[3]), (uv_rect[0], uv_rect[3])]
        for loop, uv in zip(face.loops, uvs):
            loop[uv_layer].uv = uv


def road_crown_y(tx: float) -> float:
    t = max(-1.0, min(1.0, tx / 3.35))
    return 0.028 * (1.0 - t * t)


def add_cylinder_between(
    bm: bmesh.types.BMesh,
    p0: Vector,
    p1: Vector,
    r0: float,
    r1: float,
    segments: int = 8,
) -> None:
    direction = p1 - p0
    length = direction.length
    if length < 1e-5:
        return
    mid = (p0 + p1) * 0.5
    quat = direction.normalized().to_track_quat("Z", "Y")
    mat = Matrix.Translation(mid) @ quat.to_matrix().to_4x4()
    ret = bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r0,
        radius2=r1,
        depth=length,
        matrix=mat,
    )
    bmesh.ops.recalc_face_normals(bm, faces=list({f for v in ret["verts"] for f in v.link_faces}))


def build_road_and_sidewalks(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    z_front, z_back = 18.0, -78.0

    # 1. Crowned Asphalt Road
    bm_road = bmesh.new()
    uv_layer = bm_road.loops.layers.uv.verify()
    nx, nz = 10, 28
    xs = [-3.35 + 6.7 * i / nx for i in range(nx + 1)]
    zs = [z_front + (z_back - z_front) * j / nz for j in range(nz + 1)]
    grid: list[list[bmesh.types.BMVert]] = []
    for j, tz in enumerate(zs):
        row = []
        for i, tx in enumerate(xs):
            ty = road_crown_y(tx)
            row.append(bm_road.verts.new(v3(tx, ty, tz)))
        grid.append(row)
    for j in range(nz):
        for i in range(nx):
            f = bm_road.faces.new([grid[j][i], grid[j][i + 1], grid[j + 1][i + 1], grid[j + 1][i]])
            for loop in f.loops:
                co = loop.vert.co
                loop[uv_layer].uv = (co.x / 2.8, co.y / 2.8)
    bmesh.ops.recalc_face_normals(bm_road, faces=bm_road.faces)
    create_mesh_object("CityRoadAsphalt", bm_road, mats["road"], col)

    # 2. Road Paint Markings (Crosswalk + Stop Bars + Center Dashes)
    bm_paint = bmesh.new()
    # Crosswalk bars at tz = -12.5 .. -9.5
    for i in range(7):
        bx0 = -2.85 + i * 0.88
        bx1 = bx0 + 0.44
        by = road_crown_y((bx0 + bx1) * 0.5) + 0.008
        add_three_box(bm_paint, bx0, bx1, by - 0.003, by + 0.004, -12.4, -9.6)
    # Stop bars
    add_three_box(bm_paint, 0.25, 3.10, 0.020, 0.032, -8.45, -8.05)
    add_three_box(bm_paint, -3.10, -0.25, 0.020, 0.032, -13.95, -13.55)
    # A quiet local street uses edge markings and a crossing without a center stripe.
    # Curb edge solid white shoulder lines
    add_three_box(bm_paint, -3.12, -2.99, 0.006, 0.015, z_back, z_front)
    add_three_box(bm_paint, 2.99, 3.12, 0.006, 0.015, z_back, z_front)
    create_mesh_object("RoadMarkingsWhite", bm_paint, mats["road_paint"], col)

    # 3. Curbs, Concrete Sidewalks, Tree Pit Borders, Yellow Tactile Paving
    bm_curb = bmesh.new()
    bm_walk = bmesh.new()
    bm_tactile = bmesh.new()
    bm_soil = bmesh.new()
    bm_yard = bmesh.new()

    tree_z_left = [3.5, -4.5, -18.5, -28.0, -39.5, -52.5, -65.5]
    tree_z_right = [0.5, -8.8, -23.5, -34.0, -45.5, -58.5, -70.0]

    for side in (-1.0, 1.0):
        # Concrete gutter channel & curb stone
        gx0, gx1 = (3.34, 3.55) if side > 0 else (-3.55, -3.34)
        add_three_box(bm_curb, gx0, gx1, -0.02, 0.025, z_back, z_front)
        cx0, cx1 = (3.42, 3.66) if side > 0 else (-3.66, -3.42)
        add_three_box(bm_curb, cx0, cx1, 0.0, 0.165, z_back, z_front)
        # Top inner bevel trim strip along curb
        bx0, bx1 = (3.42, 3.47) if side > 0 else (-3.47, -3.42)
        add_three_box(bm_curb, bx0, bx1, 0.145, 0.168, z_back, z_front)

        # Raised sidewalk pavement slab
        wx0, wx1 = (3.64, 6.28) if side > 0 else (-6.28, -3.64)
        add_three_box(bm_walk, wx0, wx1, -0.02, 0.160, z_back, z_front)

        # Japanese yellow tactile guiding strip at tx = +-4.55m (pauses cleanly across crosswalk waiting zone)
        tx0, tx1 = (4.42, 4.70) if side > 0 else (-4.70, -4.42)
        add_three_box(bm_tactile, tx0, tx1, 0.158, 0.168, -9.2, z_front)
        add_three_box(bm_tactile, tx0, tx1, 0.158, 0.168, z_back, -12.8)
        # Tactile warning apron pad facing crosswalk
        px0, px1 = (3.66, 4.42) if side > 0 else (-4.42, -3.66)
        add_three_box(bm_tactile, px0, px1, 0.158, 0.169, -12.4, -9.6)

        # Stone planter rims & dark soil around tree pits
        tzs = tree_z_right if side > 0 else tree_z_left
        px_c = 4.05 * side
        for tz in tzs:
            add_three_box(bm_curb, px_c - 0.56, px_c + 0.56, 0.155, 0.215, tz - 0.56, tz - 0.46)
            add_three_box(bm_curb, px_c - 0.56, px_c + 0.56, 0.155, 0.215, tz + 0.46, tz + 0.56)
            add_three_box(bm_curb, px_c - 0.56, px_c - 0.46, 0.155, 0.215, tz - 0.46, tz + 0.46)
            add_three_box(bm_curb, px_c + 0.46, px_c + 0.56, 0.155, 0.215, tz - 0.46, tz + 0.46)
            add_three_box(bm_soil, px_c - 0.46, px_c + 0.46, 0.145, 0.175, tz - 0.46, tz + 0.46)

        # Ground apron behind sidewalks under houses so zero gaps appear down alleys
        ax0, ax1 = (6.26, 18.0) if side > 0 else (-18.0, -6.26)
        add_three_box(bm_yard, ax0, ax1, -0.05, 0.14, z_back - 6.0, z_front)

    apply_box_uvs(bm_curb, 2.0, 2.0)
    apply_box_uvs(bm_walk, 2.8, 2.8)
    create_mesh_object("SidewalkCurbsAndRims", bm_curb, mats["concrete_trim"], col)
    create_mesh_object("SidewalkPavers", bm_walk, mats["sidewalk"], col)
    create_mesh_object("TactilePavingYellow", bm_tactile, mats["tactile_yellow"], col)
    create_mesh_object("TreePitSoil", bm_soil, mats["soil"], col)
    create_mesh_object("SideAlleyGround", bm_yard, mats["ground_subbase"], col)

    # Storm drains & manhole covers
    bm_iron = bmesh.new()
    for z_grate in (6.0, -6.0, -16.0, -28.0, -42.0, -56.0):
        add_three_box(bm_iron, -3.32, -2.98, 0.002, 0.012, z_grate - 0.35, z_grate + 0.35)
        add_three_box(bm_iron, 2.98, 3.32, 0.002, 0.012, z_grate - 1.25, z_grate - 0.55)
    for mx, mz in ((-1.15, -3.5), (1.35, -20.5), (-0.95, -38.0), (1.10, -54.0)):
        add_cylinder_between(bm_iron, v3(mx, 0.015, mz), v3(mx, road_crown_y(mx) + 0.008, mz), 0.34, 0.34, 16)
    create_mesh_object("RoadIronDrainsAndManholes", bm_iron, mats["dark_iron"], col)


def add_pitched_roof(
    bm: bmesh.types.BMesh,
    x0: float,
    x1: float,
    y_eave: float,
    y_ridge: float,
    z0: float,
    z1: float,
    ridge_axis: str = "Z",
    overhang: float = 0.55,
) -> None:
    """Create a solid pitched Japanese roof with overhanging eaves (manifold solid)."""
    rx0, rx1 = min(x0, x1) - overhang, max(x0, x1) + overhang
    rz0, rz1 = min(z0, z1) - overhang, max(z0, z1) + overhang
    thick = 0.16

    if ridge_axis == "Z":
        mx = (rx0 + rx1) * 0.5
        # Left slope panel
        pts_top = [v3(rx0, y_eave, rz0), v3(mx, y_ridge, rz0), v3(mx, y_ridge, rz1), v3(rx0, y_eave, rz1)]
        pts_bot = [p - Vector((0, 0, thick)) for p in pts_top]
        # Right slope panel
        pts_r_top = [v3(mx, y_ridge, rz0), v3(rx1, y_eave, rz0), v3(rx1, y_eave, rz1), v3(mx, y_ridge, rz1)]
        pts_r_bot = [p - Vector((0, 0, thick)) for p in pts_r_top]
    else:
        mz = (rz0 + rz1) * 0.5
        pts_top = [v3(rx0, y_eave, rz0), v3(rx1, y_eave, rz0), v3(rx1, y_ridge, mz), v3(rx0, y_ridge, mz)]
        pts_bot = [p - Vector((0, 0, thick)) for p in pts_top]
        pts_r_top = [v3(rx0, y_ridge, mz), v3(rx1, y_ridge, mz), v3(rx1, y_eave, rz1), v3(rx0, y_eave, rz1)]
        pts_r_bot = [p - Vector((0, 0, thick)) for p in pts_r_top]

    for top, bot in ((pts_top, pts_bot), (pts_r_top, pts_r_bot)):
        tv = [bm.verts.new(p) for p in top]
        bv = [bm.verts.new(p) for p in bot]
        faces = [
            bm.faces.new(tv),
            bm.faces.new(list(reversed(bv))),
            bm.faces.new([tv[0], tv[1], bv[1], bv[0]]),
            bm.faces.new([tv[1], tv[2], bv[2], bv[1]]),
            bm.faces.new([tv[2], tv[3], bv[3], bv[2]]),
            bm.faces.new([tv[3], tv[0], bv[0], bv[3]]),
        ]
        bmesh.ops.recalc_face_normals(bm, faces=faces)

    # Gable triangle infill under roof slope
    if ridge_axis == "Z":
        bx0, bx1 = min(x0, x1), max(x0, x1)
        bz0, bz1 = min(z0, z1), max(z0, z1)
        bmx = (bx0 + bx1) * 0.5
        for z_face in (bz0, bz1):
            t0 = bm.verts.new(v3(bx0, y_eave - 0.12, z_face))
            t1 = bm.verts.new(v3(bx1, y_eave - 0.12, z_face))
            t2 = bm.verts.new(v3(bmx, y_ridge - 0.08, z_face))
            tri = bm.faces.new([t0, t1, t2])
            bmesh.ops.recalc_face_normals(bm, faces=[tri])


def add_recessed_window(
    bms: dict[str, bmesh.types.BMesh],
    cx: float,
    cy: float,
    cz: float,
    width: float,
    height: float,
    facing_x_sign: float,
    curtain_mat_key: str = "curtain_cream",
) -> None:
    """Build a crisp architectural window with protruding depth frame, sill, mullions, curtain & glass."""
    hw, hh = width * 0.5, height * 0.5
    s = facing_x_sign
    # Project frame outward from wall face cx so curtain & glass sit cleanly proud of stucco
    fx0, fx1 = (cx - 0.01, cx + 0.105) if s > 0 else (cx - 0.105, cx + 0.01)
    frame_t = 0.065
    add_three_box(bms["win_frame"], fx0, fx1, cy + hh - frame_t, cy + hh, cz - hw, cz + hw)
    add_three_box(bms["win_frame"], fx0, fx1, cy - hh, cy - hh + frame_t, cz - hw, cz + hw)
    add_three_box(bms["win_frame"], fx0, fx1, cy - hh, cy + hh, cz - hw, cz - hw + frame_t)
    add_three_box(bms["win_frame"], fx0, fx1, cy - hh, cy + hh, cz + hw - frame_t, cz + hw)
    # Center sliding sash mullion
    add_three_box(bms["win_frame"], fx0, fx1, cy - hh + frame_t, cy + hh - frame_t, cz - 0.025, cz + 0.025)
    # Projecting concrete/metal window sill
    sx0, sx1 = (cx - 0.01, cx + 0.15) if s > 0 else (cx - 0.15, cx + 0.01)
    add_three_box(bms["concrete_trim"], sx0, sx1, cy - hh - 0.05, cy - hh + 0.01, cz - hw - 0.06, cz + hw + 0.06)
    # Curtain / warm room backing clearly outside wall skin, then reflective glass slightly in front
    bx_curtain = cx + 0.024 * s
    gx = cx + 0.062 * s
    add_three_box(bms[curtain_mat_key], bx_curtain - 0.010, bx_curtain + 0.010, cy - hh + frame_t, cy + hh - frame_t, cz - hw + frame_t, cz + hw - frame_t)
    add_three_box(bms["glass"], gx - 0.008, gx + 0.008, cy - hh + frame_t, cy + hh - frame_t, cz - hw + frame_t, cz + hw - frame_t)


def add_ac_unit(bms: dict[str, bmesh.types.BMesh], wall_x: float, cy: float, cz: float, facing_x_sign: float) -> None:
    x0, x1 = (wall_x, wall_x + 0.34) if facing_x_sign > 0 else (wall_x - 0.34, wall_x)
    add_three_box(bms["off_white"], x0, x1, cy, cy + 0.56, cz - 0.38, cz + 0.38)
    # Fan grille inset
    fx0, fx1 = (wall_x + 0.33, wall_x + 0.36) if facing_x_sign > 0 else (wall_x - 0.36, wall_x - 0.33)
    add_three_box(bms["dark_iron"], fx0, fx1, cy + 0.08, cy + 0.48, cz - 0.24, cz + 0.14)


def add_storefront_awning(
    bms: dict[str, bmesh.types.BMesh],
    wall_x: float,
    facing_x_sign: float,
    y_top: float,
    y_front: float,
    reach: float,
    z0: float,
    z1: float,
    mat_key: str,
    stripe_mat_key: str,
) -> None:
    """Sloped storefront striped canvas awning with scalloped edge and steel brackets."""
    s = facing_x_sign
    strips = 8
    dz = (z1 - z0) / strips
    outer_x = wall_x + reach * s
    for i in range(strips):
        sz0 = z0 + i * dz
        sz1 = sz0 + dz
        target_key = mat_key if i % 2 == 0 else stripe_mat_key
        bm = bms[target_key]
        p_w0 = v3(wall_x, y_top, sz0)
        p_w1 = v3(wall_x, y_top, sz1)
        p_o1 = v3(outer_x, y_front, sz1)
        p_o0 = v3(outer_x, y_front, sz0)
        thick = Vector((0, 0, -0.04))
        tv = [bm.verts.new(p) for p in (p_w0, p_w1, p_o1, p_o0)]
        bv = [bm.verts.new(p + thick) for p in (p_w0, p_w1, p_o1, p_o0)]
        faces = [
            bm.faces.new(tv),
            bm.faces.new(list(reversed(bv))),
            bm.faces.new([tv[0], tv[1], bv[1], bv[0]]),
            bm.faces.new([tv[1], tv[2], bv[2], bv[1]]),
            bm.faces.new([tv[2], tv[3], bv[3], bv[2]]),
            bm.faces.new([tv[3], tv[0], bv[0], bv[3]]),
        ]
        bmesh.ops.recalc_face_normals(bm, faces=faces)
        # Hanging front valance flap
        vx0, vx1 = (outer_x - 0.03, outer_x) if s > 0 else (outer_x, outer_x + 0.03)
        add_three_box(bm, vx0, vx1, y_front - 0.22, y_front, sz0, sz1)

    # Support iron brackets at awning ends
    for bz in (z0 + 0.12, z1 - 0.12):
        add_cylinder_between(bms["dark_iron"], v3(wall_x, y_top - 0.65, bz), v3(outer_x - 0.18 * s, y_front, bz), 0.024, 0.024, 6)


def build_hero_storefronts(col: bpy.types.Collection, mats: dict[str, bpy.types.Material], bms: dict[str, bmesh.types.BMesh]) -> None:
    # ------------------------------------------------------------------
    # LEFT HERO STOREFRONT: 日々のパン (Daily Bakery) at x in [-12.6, -6.28], z in [-16.8, -6.4]
    # ------------------------------------------------------------------
    x_wall_L = -6.28
    # Main stucco body + stone base plinth
    add_three_box(bms["concrete_trim"], -12.6, x_wall_L, 0.0, 0.42, -16.8, -6.4)
    add_three_box(bms["stucco"], -12.6, x_wall_L, 0.42, 6.85, -16.8, -6.4)
    # Floor separation trim cornice & corner timber pilasters
    add_three_box(bms["wood"], -12.65, x_wall_L + 0.08, 3.30, 3.46, -16.85, -6.35)
    add_three_box(bms["wood"], x_wall_L - 0.18, x_wall_L + 0.06, 0.16, 3.35, -16.82, -16.45)
    add_three_box(bms["wood"], x_wall_L - 0.18, x_wall_L + 0.06, 0.16, 3.35, -6.75, -6.38)
    add_three_box(bms["wood"], x_wall_L - 0.08, x_wall_L + 0.06, 0.16, 0.72, -16.45, -6.75)

    # Recessed Display Alcove + Painted Bakery Interior Backing + Large Shop Glass (proud of wall!)
    add_three_box(bms["wood"], x_wall_L - 0.02, x_wall_L + 0.13, 2.52, 2.66, -16.1, -7.1)
    # The painted window elevation sits inside the physical cedar frame.
    add_quad_facing(
        bms["bakery_window"],
        v3(x_wall_L + 0.028, 0.62, -7.45),
        v3(x_wall_L + 0.028, 0.62, -15.75),
        v3(x_wall_L + 0.028, 2.55, -15.75),
        v3(x_wall_L + 0.028, 2.55, -7.45),
        Vector((1, 0, 0)),
        (0.0, 0.0, 1.0, 1.0),
    )
    # Vertical wooden window mullions for bakery frontage
    for mz in (-15.78, -13.675, -11.60, -9.525, -7.42):
        add_three_box(bms["wood"], x_wall_L - 0.01, x_wall_L + 0.11, 0.65, 2.56, mz - 0.045, mz + 0.045)

    # Sage & Cream Striped Canvas Awning (set clearly below fascia signboard)
    add_storefront_awning(bms, x_wall_L + 0.04, +1.0, 2.86, 2.40, 1.38, -16.1, -7.1, "awning_sage", "awning_cream")

    # Hero Fascia Signboard: 日々のパン (set at y=2.92..3.52 clearly BELOW 2F balcony slab!)
    add_three_box(bms["wood"], x_wall_L - 0.01, x_wall_L + 0.08, 2.90, 3.56, -14.2, -9.0)
    add_quad_facing(
        bms["shop_signs"],
        v3(x_wall_L + 0.09, 2.95, -9.1),
        v3(x_wall_L + 0.09, 2.95, -14.1),
        v3(x_wall_L + 0.09, 3.51, -14.1),
        v3(x_wall_L + 0.09, 3.51, -9.1),
        Vector((1, 0, 0)),
        (0.01, 0.51, 0.99, 0.99),
    )
    # Double-sided Projecting Blade Sign visible both walking forward & looking back
    add_three_box(bms["dark_iron"], x_wall_L, x_wall_L + 1.05, 3.74, 3.79, -7.35, -7.27)
    add_three_box(bms["wood"], x_wall_L + 0.14, x_wall_L + 1.02, 3.10, 3.74, -7.36, -7.26)
    add_quad_facing(
        bms["shop_signs"],
        v3(x_wall_L + 0.18, 3.14, -7.24),
        v3(x_wall_L + 0.98, 3.14, -7.24),
        v3(x_wall_L + 0.98, 3.70, -7.24),
        v3(x_wall_L + 0.18, 3.70, -7.24),
        Vector((0, 0, 1)),
        (0.01, 0.51, 0.99, 0.99),
    )
    add_quad_facing(
        bms["shop_signs"],
        v3(x_wall_L + 0.98, 3.14, -7.38),
        v3(x_wall_L + 0.18, 3.14, -7.38),
        v3(x_wall_L + 0.18, 3.70, -7.38),
        v3(x_wall_L + 0.98, 3.70, -7.38),
        Vector((0, 0, -1)),
        (0.01, 0.51, 0.99, 0.99),
    )

    # 2F Balcony (raised cleanly above fascia sign at y=3.74..3.90) + 3 Windows + Kawara Gable Roof
    add_three_box(bms["concrete_trim"], x_wall_L - 0.02, x_wall_L + 0.65, 3.74, 3.90, -15.4, -7.8)
    add_three_box(bms["dark_iron"], x_wall_L + 0.56, x_wall_L + 0.64, 3.90, 4.65, -15.4, -7.8)
    for wz in (-14.5, -11.6, -8.7):
        add_recessed_window(bms, x_wall_L, 5.42, wz, 1.55, 1.40, +1.0, "curtain_cream")
    add_pitched_roof(bms["roof"], -12.6, x_wall_L, 6.85, 8.75, -16.8, -6.4, ridge_axis="Z", overhang=0.62)

    # Sidewalk Bakery A-frame menu board & small planter
    add_three_box(bms["wood"], -5.75, -5.32, 0.16, 0.96, -7.65, -7.52)
    add_three_box(bms["wood"], -5.85, -5.30, 0.16, 0.54, -15.4, -14.7)
    add_three_box(bms["hedge"], -5.82, -5.33, 0.52, 0.86, -15.35, -14.75)

    # ------------------------------------------------------------------
    # RIGHT HERO STOREFRONT: ひだまりカフェ (Hidamari Cafe) at x in [6.28, 12.8], z in [-21.5, -11.4]
    # ------------------------------------------------------------------
    x_wall_R = 6.28
    add_three_box(bms["concrete_trim"], x_wall_R, 12.8, 0.0, 0.45, -21.5, -11.4)
    add_three_box(bms["pastel_sage"], x_wall_R, 12.8, 0.45, 3.58, -21.5, -11.4)
    add_three_box(bms["stucco"], x_wall_R, 12.8, 3.58, 7.25, -21.5, -11.4)
    add_three_box(bms["concrete_trim"], x_wall_R - 0.08, 12.85, 3.54, 3.68, -21.55, -11.35)

    # Cafe Interior Backing & Large Timber-Framed Windows (facing -X, proud of wall!)
    add_three_box(bms["wood"], x_wall_R - 0.13, x_wall_R + 0.02, 0.16, 0.65, -20.8, -12.1)
    add_quad_facing(
        bms["shop_interior"],
        v3(x_wall_R - 0.028, 0.62, -20.6),
        v3(x_wall_R - 0.028, 0.62, -12.3),
        v3(x_wall_R - 0.028, 2.55, -12.3),
        v3(x_wall_R - 0.028, 2.55, -20.6),
        Vector((-1, 0, 0)),
        (0.98, 0.02, 0.02, 0.98),
    )
    add_three_box(bms["glass"], x_wall_R - 0.080, x_wall_R - 0.065, 0.66, 2.55, -20.6, -12.3)
    for mz in (-20.62, -18.5, -16.4, -14.3, -12.28):
        add_three_box(bms["wood"], x_wall_R - 0.11, x_wall_R + 0.01, 0.62, 2.58, mz - 0.045, mz + 0.045)

    # Dusty-Blue & Cream Striped Cafe Awning
    add_storefront_awning(bms, x_wall_R - 0.04, -1.0, 2.86, 2.40, 1.35, -20.8, -12.1, "awning_blue", "awning_cream")

    # Hero Fascia Signboard: ひだまりカフェ (clear below 2F balcony!)
    add_three_box(bms["wood"], x_wall_R - 0.08, x_wall_R + 0.01, 2.92, 3.58, -19.1, -13.7)
    add_quad_facing(
        bms["shop_signs"],
        v3(x_wall_R - 0.09, 2.97, -19.0),
        v3(x_wall_R - 0.09, 2.97, -13.8),
        v3(x_wall_R - 0.09, 3.53, -13.8),
        v3(x_wall_R - 0.09, 3.53, -19.0),
        Vector((-1, 0, 0)),
        (0.01, 0.01, 0.99, 0.49),
    )
    # Double-sided Projecting Blade Sign
    add_three_box(bms["dark_iron"], x_wall_R - 1.05, x_wall_R, 3.74, 3.79, -12.4, -12.32)
    add_three_box(bms["wood"], x_wall_R - 1.02, x_wall_R - 0.14, 3.10, 3.74, -12.41, -12.31)
    add_quad_facing(
        bms["shop_signs"],
        v3(x_wall_R - 0.98, 3.14, -12.29),
        v3(x_wall_R - 0.18, 3.14, -12.29),
        v3(x_wall_R - 0.18, 3.70, -12.29),
        v3(x_wall_R - 0.98, 3.70, -12.29),
        Vector((0, 0, 1)),
        (0.01, 0.01, 0.99, 0.49),
    )
    add_quad_facing(
        bms["shop_signs"],
        v3(x_wall_R - 0.18, 3.14, -12.43),
        v3(x_wall_R - 0.98, 3.14, -12.43),
        v3(x_wall_R - 0.98, 3.70, -12.43),
        v3(x_wall_R - 0.18, 3.70, -12.43),
        Vector((0, 0, -1)),
        (0.01, 0.01, 0.99, 0.49),
    )

    # 2F Cafe Windows, Balcony (raised clearly at y=3.74), & Pitched Kawara Roof
    add_three_box(bms["concrete_trim"], x_wall_R - 0.62, x_wall_R + 0.02, 3.74, 3.90, -19.6, -13.2)
    add_three_box(bms["wood"], x_wall_R - 0.62, x_wall_R - 0.55, 3.90, 4.65, -19.6, -13.2)
    for wz in (-19.2, -16.4, -13.6):
        add_recessed_window(bms, x_wall_R, 5.58, wz, 1.50, 1.40, -1.0, "curtain_blue")
    add_pitched_roof(bms["roof"], x_wall_R, 12.8, 7.25, 9.15, -21.5, -11.4, ridge_axis="Z", overhang=0.62)

    # Cozy Cafe Bench outside Hidamari Cafe (tucked tight along shop wall clear of pedestrian lane)
    add_three_box(bms["wood"], 5.55, 6.18, 0.52, 0.59, -15.4, -13.9)
    add_three_box(bms["dark_iron"], 5.60, 5.68, 0.16, 0.52, -15.32, -15.24)
    add_three_box(bms["dark_iron"], 5.60, 5.68, 0.16, 0.52, -14.06, -13.98)
    add_three_box(bms["dark_iron"], 6.08, 6.16, 0.16, 0.52, -15.32, -15.24)
    add_three_box(bms["dark_iron"], 6.08, 6.16, 0.16, 0.52, -14.06, -13.98)


def build_foreground_garden_walls(bms: dict[str, bmesh.types.BMesh]) -> None:
    """Warm brick + wrought-iron residential garden fences & neatly trimmed morning hedges."""
    wall_runs = [
        # (side, z0, z1)
        (-1.0, -5.6, 1.5),
        (-1.0, 4.3, 12.5),
        (-1.0, -24.5, -17.4),
        (1.0, -10.8, 12.5),
        (1.0, -30.5, -22.2),
    ]
    for side, z0, z1 in wall_runs:
        wx0, wx1 = (6.16, 6.44) if side > 0 else (-6.44, -6.16)
        add_three_box(bms["brick"], wx0, wx1, 0.16, 1.18, z0, z1)
        add_three_box(bms["concrete_trim"], wx0 - 0.04, wx1 + 0.04, 1.18, 1.27, z0, z1)
        # Wrought iron horizontal bars & upright pickets
        ix0, ix1 = (6.26, 6.32) if side > 0 else (-6.32, -6.26)
        add_three_box(bms["dark_iron"], ix0, ix1, 1.72, 1.77, z0, z1)
        add_three_box(bms["dark_iron"], ix0, ix1, 1.32, 1.36, z0, z1)
        picket_z = z0 + 0.16
        while picket_z < z1 - 0.1:
            add_three_box(bms["dark_iron"], ix0, ix1, 1.27, 1.78, picket_z - 0.015, picket_z + 0.015)
            picket_z += 0.24
        # Pillars every ~3.8m
        pz = z0 + 0.2
        while pz <= z1 - 0.15:
            px0, px1 = (6.10, 6.50) if side > 0 else (-6.50, -6.10)
            add_three_box(bms["brick"], px0, px1, 0.16, 1.56, pz - 0.22, pz + 0.22)
            add_three_box(bms["concrete_trim"], px0 - 0.05, px1 + 0.05, 1.56, 1.67, pz - 0.26, pz + 0.26)
            pz += 3.8
        # Neat low garden hedge tucked against wall inside sidewalk edge
        hx0, hx1 = (5.72, 6.18) if side > 0 else (-6.18, -5.72)
        for hedge_start in (z0 + 0.35, z1 - 2.2):
            add_three_box(bms["hedge"], hx0, hx1, 0.16, 0.50, hedge_start, hedge_start + 1.6)


def build_contemporary_house(
    bms: dict[str, bmesh.types.BMesh],
    side: float,
    x_front: float,
    depth: float,
    z0: float,
    z1: float,
    height: float,
    wall_mat_key: str,
    roof_mat_key: str,
    ridge_axis: str = "Z",
    with_balcony: bool = True,
    with_porch: bool = True,
) -> None:
    x0, x1 = (x_front, x_front + depth) if side > 0 else (x_front - depth, x_front)
    s_in = -side  # Face pointing toward street x=0
    add_three_box(bms["concrete_trim"], x0, x1, 0.0, 0.42, z0, z1)
    add_three_box(bms[wall_mat_key], x0, x1, 0.42, height, z0, z1)
    # Mid floor belt trim
    mid_y = min(3.45, height * 0.52)
    add_three_box(bms["concrete_trim"], x0 - 0.05, x1 + 0.05, mid_y - 0.07, mid_y + 0.07, z0 - 0.05, z1 + 0.05)

    # Recessed windows distributed cleanly along street facade
    span_z = z1 - z0
    cols = max(2, int(span_z // 3.0))
    for r_idx, wy in enumerate((1.95, min(height - 1.25, mid_y + 1.65))):
        if wy + 0.8 >= height:
            continue
        for c_idx in range(cols):
            wz = z0 + span_z * (c_idx + 0.5) / cols
            add_recessed_window(
                bms,
                x_front,
                wy,
                wz,
                1.35,
                1.32,
                s_in,
                "curtain_cream" if (c_idx + r_idx) % 2 == 0 else "curtain_blue",
            )

    if with_balcony and height >= 5.6:
        bx0, bx1 = (x_front - 0.65, x_front + 0.02) if side > 0 else (x_front - 0.02, x_front + 0.65)
        bz0, bz1 = z0 + 0.75, z1 - 0.75
        add_three_box(bms["concrete_trim"], bx0, bx1, mid_y + 0.05, mid_y + 0.22, bz0, bz1)
        rx0, rx1 = (bx0, bx0 + 0.08) if side > 0 else (bx1 - 0.08, bx1)
        add_three_box(bms["off_white"], rx0, rx1, mid_y + 0.22, mid_y + 1.02, bz0, bz1)

    if with_porch:
        px0, px1 = (x_front - 0.75, x_front) if side > 0 else (x_front, x_front + 0.75)
        pz = z0 + 1.4
        add_three_box(bms["concrete_trim"], px0, px1, 2.65, 2.77, pz - 0.9, pz + 0.9)
        add_ac_unit(bms, x_front, 0.22, z1 - 0.9, s_in)

    add_pitched_roof(bms[roof_mat_key], x0, x1, height, height + 1.85, z0, z1, ridge_axis=ridge_axis, overhang=0.52)


def build_street_neighborhood(bms: dict[str, bmesh.types.BMesh]) -> None:
    # Foreground homes behind brick garden walls
    build_contemporary_house(bms, -1.0, -7.85, 6.4, -5.0, 4.2, 5.1, "stucco", "roof", ridge_axis="X", with_balcony=False, with_porch=True)
    build_contemporary_house(bms, -1.0, -7.1, 6.5, 6.0, 15.0, 6.4, "pastel_sand", "roof_warm", ridge_axis="X", with_balcony=False)
    build_contemporary_house(bms, +1.0, +7.25, 6.8, -9.8, 0.8, 7.1, "pastel_blue", "roof", ridge_axis="Z", with_balcony=True, with_porch=True)
    build_contemporary_house(bms, +1.0, +7.1, 6.6, 2.8, 13.5, 6.6, "stucco", "roof_warm", ridge_axis="X", with_balcony=False)

    # A recessed timber entry and garden steps anchor the near left side of the shot.
    add_three_box(bms["concrete_trim"], -8.05, -6.18, 0.14, 0.23, 1.53, 4.27)
    add_three_box(bms["concrete_trim"], -8.05, -6.70, 0.22, 0.35, 1.65, 4.15)
    add_three_box(bms["wood"], -7.86, -7.68, 0.35, 2.74, 1.78, 4.02)
    add_pitched_roof(bms["roof"], -8.0, -6.66, 2.70, 3.18, 1.48, 4.32, ridge_axis="Z", overhang=0.16)
    for z in (2.02, 2.28, 3.56, 3.82):
        add_three_box(bms["dark_iron"], -7.66, -7.60, 0.44, 2.60, z, z + 0.028)

    # A staggered row across the far junction gives the walking street a terminating view.
    add_three_box(bms["concrete_trim"], -10.8, 9.7, -0.13, 0.16, -82.8, -76.0)
    add_three_box(bms["pastel_sand"], -7.6, 0.25, 0.16, 5.7, -90.4, -82.6)
    add_pitched_roof(bms["roof_warm"], -7.6, 0.25, 5.7, 7.1, -90.4, -82.6, ridge_axis="X", overhang=0.5)
    add_three_box(bms["stucco"], 1.8, 8.8, 0.16, 4.6, -88.6, -81.8)
    add_pitched_roof(bms["roof"], 1.8, 8.8, 4.6, 6.2, -88.6, -81.8, ridge_axis="X", overhang=0.45)
    for x in (-6.0, -3.1, 3.1, 5.7):
        z = -82.57 if x < 0 else -81.77
        add_three_box(bms["wood"], x, x + 1.25, 2.2, 3.4, z - 0.02, z + 0.04)

    # Mid-street residences after bakery/cafe (spaced deliberately with sunlit side alleys!)
    left_blocks = [
        (-7.0, 6.8, -28.0, -18.8, 7.6, "pastel_sand", "roof", "Z"),
        (-6.5, 7.2, -39.2, -30.0, 8.9, "pastel_sage", "roof_warm", "X"),
        (-6.8, 6.6, -50.2, -41.5, 7.2, "stucco", "roof", "Z"),
        (-7.2, 7.4, -62.0, -52.2, 9.6, "pastel_blue", "roof", "X"),
        (-6.8, 7.0, -73.0, -64.0, 8.2, "pastel_sand", "roof_warm", "Z"),
    ]
    for xf, dep, z0, z1, h, wm, rm, ra in left_blocks:
        build_contemporary_house(bms, -1.0, xf, dep, z0, z1, h, wm, rm, ridge_axis=ra, with_balcony=(h > 7.4), with_porch=True)

    right_blocks = [
        (7.0, 7.0, -33.2, -23.5, 7.4, "stucco", "roof_warm", "Z"),
        (6.5, 7.2, -44.2, -35.0, 9.2, "pastel_sand", "roof", "X"),
        (6.9, 6.8, -55.0, -46.2, 7.5, "pastel_blue", "roof_warm", "Z"),
        (7.1, 7.4, -66.5, -56.8, 9.8, "pastel_sage", "roof", "X"),
        (6.8, 7.0, -75.0, -68.0, 8.0, "stucco", "roof_warm", "Z"),
    ]
    for xf, dep, z0, z1, h, wm, rm, ra in right_blocks:
        build_contemporary_house(bms, +1.0, xf, dep, z0, z1, h, wm, rm, ridge_axis=ra, with_balcony=(h > 7.4), with_porch=True)


def build_vending_machines(bms: dict[str, bmesh.types.BMesh]) -> None:
    specs = [
        # (wall_x, side, z, facing_dir_vec)
        (-5.72, +1.0, -19.2, Vector((1, 0, 0))),
        (5.72, -1.0, -1.8, Vector((-1, 0, 0))),
    ]
    for cx, s, cz, n_dir in specs:
        add_three_box(bms["off_white"], cx - 0.34, cx + 0.34, 0.16, 1.98, cz - 0.56, cz + 0.56)
        add_three_box(bms["pastel_blue"], cx - 0.35, cx + 0.35, 1.88, 2.02, cz - 0.58, cz + 0.58)
        fx = cx + 0.345 * s
        add_quad_facing(
            bms["vending"],
            v3(fx, 0.24, cz + (0.50 if s < 0 else -0.50)),
            v3(fx, 0.24, cz + (-0.50 if s < 0 else 0.50)),
            v3(fx, 1.90, cz + (-0.50 if s < 0 else 0.50)),
            v3(fx, 1.90, cz + (0.50 if s < 0 else -0.50)),
            n_dir,
            (0.01, 0.01, 0.99, 0.99),
        )


def build_bicycle(bms: dict[str, bmesh.types.BMesh], cx: float, cz: float, yaw_rad: float, frame_mat_key: str) -> None:
    """Create a slim Japanese commuter bicycle on the sidewalk (base y=0.16)."""
    rot = Matrix.Rotation(yaw_rad, 4, "Z")
    base = v3(cx, 0.16, cz)

    def pt(lx: float, ly: float, lz: float) -> Vector:
        # Local bike coords: +Z along bike length, +Y up, +X width -> map cleanly
        local = Vector((lx, lz, ly))
        return base + (rot @ local)

    wheel_r = 0.32
    rear = pt(0, wheel_r, -0.52)
    front = pt(0, wheel_r, 0.52)
    bb = pt(0, 0.28, -0.06)
    seat_top = pt(0, 0.86, -0.18)
    head_bot = pt(0, 0.62, 0.36)
    head_top = pt(0, 0.96, 0.32)

    # Tires
    for w_pos, z_off in ((rear, -0.52), (front, 0.52)):
        for i in range(12):
            a0 = 2 * math.pi * i / 12
            a1 = 2 * math.pi * (i + 1) / 12
            p0 = pt(0, wheel_r + math.sin(a0) * wheel_r, z_off + math.cos(a0) * wheel_r)
            p1 = pt(0, wheel_r + math.sin(a1) * wheel_r, z_off + math.cos(a1) * wheel_r)
            add_cylinder_between(bms["dark_iron"], p0, p1, 0.022, 0.022, 6)
        for i in range(4):
            a = math.pi * i / 4
            p0 = pt(0, wheel_r + math.sin(a) * wheel_r, z_off + math.cos(a) * wheel_r)
            p1 = pt(0, wheel_r - math.sin(a) * wheel_r, z_off - math.cos(a) * wheel_r)
            add_cylinder_between(bms["concrete_trim"], p0, p1, 0.006, 0.006, 4)

    # Frame tubes
    bm_f = bms[frame_mat_key]
    add_cylinder_between(bm_f, bb, seat_top, 0.017, 0.017, 6)
    add_cylinder_between(bm_f, bb, head_bot, 0.018, 0.018, 6)
    add_cylinder_between(bm_f, pt(0, 0.70, -0.14), head_bot, 0.015, 0.015, 6)
    add_cylinder_between(bm_f, rear, bb, 0.013, 0.015, 6)
    add_cylinder_between(bm_f, rear, pt(0, 0.72, -0.15), 0.012, 0.012, 6)
    add_cylinder_between(bm_f, front, head_bot, 0.015, 0.018, 6)
    add_cylinder_between(bms["concrete_trim"], head_bot, head_top, 0.013, 0.013, 6)
    # Handlebars & Saddle
    add_cylinder_between(bms["concrete_trim"], pt(-0.24, 0.96, 0.28), pt(0.24, 0.96, 0.28), 0.012, 0.012, 6)
    add_cylinder_between(bms["wood"], pt(0, 0.88, -0.25), pt(0, 0.89, -0.10), 0.055, 0.04, 6)


def build_street_props_and_wires(bms: dict[str, bmesh.types.BMesh]) -> None:
    # 1. White Japanese Sidewalk Guardrails around Crosswalk corners
    guard_runs = [
        (-3.55, -8.8, -5.8),
        (-3.55, -16.2, -13.2),
        (+3.55, -8.8, -5.8),
        (+3.55, -16.2, -13.2),
    ]
    for gx, z0, z1 in guard_runs:
        add_cylinder_between(bms["off_white"], v3(gx, 0.82, z0), v3(gx, 0.82, z1), 0.036, 0.036, 8)
        add_cylinder_between(bms["off_white"], v3(gx, 0.50, z0), v3(gx, 0.50, z1), 0.028, 0.028, 8)
        pz = z0
        while pz <= z1 + 0.01:
            add_cylinder_between(bms["off_white"], v3(gx, 0.16, pz), v3(gx, 0.88, pz), 0.042, 0.042, 8)
            pz += (z1 - z0) * 0.5

    # Pedestrian Crosswalk Sign & Convex Road Mirror
    add_cylinder_between(bms["concrete_trim"], v3(-3.62, 0.16, -8.9), v3(-3.62, 2.75, -8.9), 0.032, 0.032, 8)
    add_three_box(bms["sign_blue"], -3.84, -3.40, 2.48, 2.94, -8.92, -8.87)
    add_cylinder_between(bms["concrete_trim"], v3(+3.62, 0.16, -22.2), v3(+3.62, 2.85, -22.2), 0.035, 0.035, 8)
    add_cylinder_between(bms["sign_orange"], v3(+3.60, 2.78, -22.15), v3(+3.52, 2.78, -22.12), 0.26, 0.22, 14)

    # 2. Concrete Utility Poles + Transformers + Crossarms + Overhead Catenary Wires
    poles = [
        (-3.64, -2.8),
        (-3.64, -22.5),
        (-3.64, -46.5),
        (-3.64, -68.0),
        (+3.64, -7.8),
        (+3.64, -31.5),
        (+3.64, -55.0),
    ]
    for px, pz in poles:
        add_cylinder_between(bms["concrete_trim"], v3(px, 0.16, pz), v3(px, 9.4, pz), 0.145, 0.095, 10)
        # Crossarms
        add_three_box(bms["dark_iron"], px - 0.85, px + 0.85, 8.35, 8.43, pz - 0.04, pz + 0.04)
        add_three_box(bms["dark_iron"], px - 0.68, px + 0.68, 7.65, 7.72, pz - 0.04, pz + 0.04)
        # Cylindrical utility transformer
        tx = px + (-0.28 if px < 0 else 0.28)
        add_cylinder_between(bms["concrete_trim"], v3(tx, 6.45, pz), v3(tx, 7.25, pz), 0.20, 0.20, 10)

    def add_catenary(p0: Vector, p1: Vector, sag: float = 0.42, steps: int = 10) -> None:
        prev = p0
        for i in range(1, steps + 1):
            t = i / steps
            mid = p0.lerp(p1, t)
            mid.z -= sag * 4.0 * t * (1.0 - t)  # Blender Z is height!
            add_cylinder_between(bms["wire"], prev, mid, 0.011, 0.011, 5)
            prev = mid

    # Longitudinal lines along left & right poles
    left_poles = [p for p in poles if p[0] < 0]
    right_poles = [p for p in poles if p[0] > 0]
    for side_poles in (left_poles, right_poles):
        for i in range(len(side_poles) - 1):
            p0x, p0z = side_poles[i]
            p1x, p1z = side_poles[i + 1]
            for ox, hy in ((-0.55, 8.40), (0.55, 8.40), (0.0, 7.68)):
                add_catenary(v3(p0x + ox, hy, p0z), v3(p1x + ox, hy, p1z), sag=0.44, steps=10)

    # Graceful diagonal overhead crossings
    cross_pairs = [
        (v3(-3.64, 8.40, -2.8), v3(3.64, 8.40, -7.8)),
        (v3(-3.64, 7.70, -22.5), v3(3.64, 7.70, -31.5)),
        (v3(-3.64, 8.40, -46.5), v3(3.64, 8.40, -55.0)),
    ]
    for a, b in cross_pairs:
        add_catenary(a, b, sag=0.32, steps=10)

    # 3. Commuter Bicycles
    build_bicycle(bms, -5.65, -16.2, math.radians(8.0), "pastel_sage")
    build_bicycle(bms, +5.62, -13.2, math.radians(-10.0), "pastel_blue")
    build_bicycle(bms, +5.68, -24.5, math.radians(172.0), "awning_cream")


def build_anime_trees(col: bpy.types.Collection, mats: dict[str, bpy.types.Material]) -> None:
    """Sculpted branching trunks + intersecting cupped painted foliage-cluster cards."""
    bm_trunk = bmesh.new()
    bm_foliage = bmesh.new()
    uv_layer = bm_foliage.loops.layers.uv.verify()
    rng = random.Random(2026)

    tree_specs = [
        # Sidewalk trees (left)
        (-4.05, 3.5, 1.27),
        (-4.05, -4.5, 0.89),
        (-4.05, -18.5, 1.08),
        (-4.05, -28.0, 1.00),
        (-4.05, -39.5, 1.10),
        (-4.05, -52.5, 0.98),
        (-4.05, -65.5, 1.04),
        # Sidewalk trees (right)
        (+4.05, 0.5, 0.88),
        (+4.05, -8.8, 1.12),
        (+4.05, -23.5, 1.06),
        (+4.05, -34.0, 1.04),
        (+4.05, -45.5, 0.98),
        (+4.05, -58.5, 1.05),
        (+4.05, -70.0, 1.00),
        # Courtyard trees poking over walls/alleys for background depth
        (-8.8, -1.0, 1.25),
        (+8.8, -5.5, 1.20),
        (-9.4, -29.0, 1.30),
        (+9.2, -34.2, 1.25),
    ]

    def add_leaf_card(center: Vector, width: float, height: float, yaw: float, tilt: float, roll: float) -> None:
        # Root each painted bough on an upright plane. Vary yaw and tilt to reveal real
        # depth from the dolly and shoulder views without compressing leaves into slabs.
        right = Vector((math.cos(yaw), math.sin(yaw), 0.0))
        up = Vector((-math.sin(yaw) * math.sin(tilt), math.cos(yaw) * math.sin(tilt), math.cos(tilt)))
        axis_u = right * math.cos(roll) + up * math.sin(roll)
        axis_v = up * math.cos(roll) - right * math.sin(roll)
        uv_corners = [(0.0, 0.0), (1.0, 0.0), (1.0, 1.0), (0.0, 1.0)]
        vertices = [
            bm_foliage.verts.new(center + axis_u * ((u - 0.5) * width) + axis_v * ((v - 0.5) * height))
            for u, v in uv_corners
        ]
        face = bm_foliage.faces.new(vertices)
        flip = rng.random() < 0.5
        for loop, (u, v) in zip(face.loops, uv_corners):
            loop[uv_layer].uv = (1.0 - u if flip else u, v)

    for idx, (tx, tz, sc) in enumerate(tree_specs):
        base_y = 0.17
        # Slightly curve trunk away from curb/roof collisions if near road
        lean_x = -0.18 if abs(tx) < 4.5 and tx < 0 else (0.18 if abs(tx) < 4.5 else 0.0)
        p_root = v3(tx, base_y, tz)
        p_mid = v3(tx + lean_x * 0.4, base_y + 1.15 * sc, tz + rng.uniform(-0.08, 0.08))
        p_fork = v3(tx + lean_x, base_y + 2.35 * sc, tz + rng.uniform(-0.10, 0.10))

        # A single tapered stem keeps the bark continuous through the bend.
        crown_stem = p_fork + Vector((lean_x * 0.6, 0.16, 1.32)) * sc
        stem_path = [
            (p_root, 0.16), (p_root.lerp(p_mid, 0.20), 0.135),
            (p_mid, 0.107), (p_fork, 0.082), (crown_stem, 0.034),
        ]
        stem_faces = []
        previous_ring = []
        for point, radius in stem_path:
            ring = [
                bm_trunk.verts.new(point + Vector((math.cos(angle), math.sin(angle), 0)) * radius * sc)
                for angle in (step * math.tau / 10 for step in range(10))
            ]
            if previous_ring:
                for j in range(10):
                    k = (j + 1) % 10
                    stem_faces.append(bm_trunk.faces.new((previous_ring[j], previous_ring[k], ring[k], ring[j])))
            previous_ring = ring
        stem_faces.append(bm_trunk.faces.new(previous_ring))
        bmesh.ops.recalc_face_normals(bm_trunk, faces=stem_faces)

        # 4 forked main limbs reaching outward & upward into foliage puffs
        limb_tips: list[Vector] = []
        base_ang = idx * 1.15
        for b in range(4):
            ang = base_ang + b * (math.pi * 0.5) + rng.uniform(-0.28, 0.28)
            reach = rng.uniform(0.75, 1.15) * sc
            lift = rng.uniform(0.95, 1.45) * sc
            # Keep road-facing branches elevated above y=3.3m so camera corridor stays airy
            tip_tx = tx + lean_x + math.cos(ang) * reach
            tip_ty = base_y + 2.35 * sc + lift
            tip_tz = tz + math.sin(ang) * reach
            tip_bl = v3(tip_tx, tip_ty, tip_tz)
            branch_root = p_mid.lerp(p_fork, 0.73 + 0.06 * b)
            add_cylinder_between(bm_trunk, branch_root, tip_bl, 0.052 * sc, 0.019 * sc, 8)
            limb_tips.append(tip_bl)

        # Central high crown anchor too
        limb_tips.append(v3(tx + lean_x, base_y + 3.95 * sc, tz))

        # Each fork gets three overlapping painted boughs. Tall cards retain the
        # individual branch silhouettes, with clear gaps around the outer crown.
        for limb_index, tip in enumerate(limb_tips):
            for layer in range(3):
                reach = tip - p_fork
                center = p_fork + reach * (0.80 + 0.12 * layer)
                center += Vector((rng.uniform(-0.28, 0.28), rng.uniform(-0.36, 0.36), 0.28 + layer * 0.22)) * sc
                add_leaf_card(
                    center,
                    rng.uniform(1.65, 2.32) * sc,
                    rng.uniform(1.32, 1.92) * sc,
                    (limb_index + layer) * 1.32 + idx * 0.61,
                    rng.uniform(-0.54, 0.54),
                    rng.uniform(-0.25, 0.34),
                )

    # Uneven pockets of planted foliage around masonry leave the garden entrances clear.
    for side, tz, width, height in [
        (-1, 5.7, 1.8, 0.8), (-1, 0.0, 1.8, 0.76), (-1, -4.5, 1.4, 0.72),
        (1, 6.7, 2.4, 0.96), (1, 4.3, 1.7, 0.74), (1, -3.6, 1.7, 0.81),
        (1, -8.1, 2.0, 0.85), (-1, -22.9, 2.0, 0.86), (1, -27.5, 2.1, 0.95),
    ]:
        for layer in range(3):
            add_leaf_card(
                v3(side * (5.91 - layer * 0.10), 0.45 + 0.095 * layer, tz + (layer - 1) * width * 0.34),
                width,
                height,
                math.pi * 0.5 + rng.uniform(-0.30, 0.30),
                rng.uniform(-0.25, 0.3),
                rng.uniform(-0.14, 0.22),
            )

    for face in bm_trunk.faces:
        face.smooth = True
    apply_box_uvs(bm_trunk, 1.0, 1.5)
    create_mesh_object("StreetTreeTrunks", bm_trunk, mats["bark"], col)
    create_mesh_object("AnimeFoliage", bm_foliage, mats["foliage"], col)


def main() -> None:
    clear_scene()
    col = bpy.data.collections.new("MorningStreet")
    bpy.context.scene.collection.children.link(col)

    mats: dict[str, bpy.types.Material] = {
        "road": make_pbr_material("RoadAsphaltMat", image_file="painted/asphalt.png", roughness=0.90, specular=0.22),
        "sidewalk": make_pbr_material("SidewalkMat", image_file="gouache-sidewalk.png", roughness=0.88, specular=0.20),
        "brick": make_pbr_material("GardenBrickMat", image_file="painted/brick.png", roughness=0.90, specular=0.18),
        "stucco": make_pbr_material("CreamStuccoMat", image_file="painted/plaster.png", roughness=0.90, specular=0.16),
        "roof": make_pbr_material("KawaraRoofSlateMat", image_file="gouache-roof.png", roughness=0.82, specular=0.24),
        "roof_warm": make_pbr_material("WarmRoofTileMat", color=(0.43, 0.36, 0.34, 1.0), roughness=0.84, specular=0.20),
        "shop_signs": make_pbr_material("StorefrontSignMat", image_file="storefront-signs.png", roughness=0.65, specular=0.22),
        "bakery_window": make_pbr_material("BakeryPaintedWindowMat", image_file="painted/bakery-window.png", roughness=0.92, specular=0.12),
        "shop_interior": make_pbr_material(
            "StorefrontInteriorMat",
            image_file="storefront-interior.png",
            roughness=0.85,
            specular=0.10,
            emission_strength=0.46,
        ),
        "vending": make_pbr_material(
            "VendingFaceMat",
            image_file="vending-machine.png",
            roughness=0.55,
            specular=0.28,
            emission_strength=0.28,
        ),
        "foliage": make_pbr_material(
            "AnimeFoliage",
            image_file="painted/zelkova.png",
            roughness=0.80,
            specular=0.14,
            alpha_clip=True,
        ),
        "concrete_trim": make_pbr_material("ConcreteTrimMat", color=(0.79, 0.78, 0.75, 1.0), roughness=0.88),
        "ground_subbase": make_pbr_material("AlleyGroundMat", color=(0.62, 0.63, 0.60, 1.0), roughness=0.94),
        "tactile_yellow": make_pbr_material("TactileYellowMat", color=(0.82, 0.72, 0.34, 1.0), roughness=0.85),
        "road_paint": make_pbr_material("RoadPaintWhiteMat", color=(0.90, 0.89, 0.85, 1.0), roughness=0.80),
        "wood": make_pbr_material("WarmCedarWoodMat", image_file="painted/cedar.png", roughness=0.88),
        "bark": make_pbr_material("TreeBarkMat", color=(0.28, 0.22, 0.18, 1.0), roughness=0.94),
        "soil": make_pbr_material("SoilPlanterMat", color=(0.20, 0.16, 0.13, 1.0), roughness=0.98),
        "hedge": make_pbr_material("GardenHedgeMat", color=(0.24, 0.41, 0.26, 1.0), roughness=0.88),
        "pastel_sage": make_pbr_material("PastelSageWallMat", color=(0.66, 0.75, 0.67, 1.0), roughness=0.88),
        "pastel_sand": make_pbr_material("PastelSandWallMat", color=(0.84, 0.78, 0.69, 1.0), roughness=0.88),
        "pastel_blue": make_pbr_material("PastelBlueWallMat", color=(0.66, 0.75, 0.83, 1.0), roughness=0.86),
        "off_white": make_pbr_material("OffWhiteMetalMat", color=(0.88, 0.89, 0.87, 1.0), roughness=0.68, specular=0.30),
        "dark_iron": make_pbr_material("DarkIronMat", color=(0.14, 0.17, 0.20, 1.0), roughness=0.58, metallic=0.15),
        "win_frame": make_pbr_material("WindowFrameMat", color=(0.22, 0.25, 0.29, 1.0), roughness=0.52, metallic=0.10),
        "glass": make_pbr_material("WindowGlassMat", color=(0.76, 0.88, 0.96, 1.0), roughness=0.08, specular=0.52, alpha_blend=True, fixed_alpha=0.18),
        "curtain_cream": make_pbr_material("CurtainCreamMat", color=(0.89, 0.85, 0.76, 1.0), roughness=0.92, emission_strength=0.16),
        "curtain_blue": make_pbr_material("CurtainBlueMat", color=(0.68, 0.77, 0.84, 1.0), roughness=0.92, emission_strength=0.12),
        "awning_sage": make_pbr_material("AwningSageMat", color=(0.41, 0.56, 0.45, 1.0), roughness=0.86),
        "awning_blue": make_pbr_material("AwningBlueMat", color=(0.40, 0.53, 0.64, 1.0), roughness=0.86),
        "awning_cream": make_pbr_material("AwningCreamMat", color=(0.91, 0.87, 0.79, 1.0), roughness=0.86),
        "sign_blue": make_pbr_material("CrosswalkSignBlueMat", color=(0.16, 0.36, 0.58, 1.0), roughness=0.58),
        "sign_orange": make_pbr_material("SafetyMirrorOrangeMat", color=(0.82, 0.46, 0.24, 1.0), roughness=0.35),
        "wire": make_pbr_material("OverheadWireMat", color=(0.11, 0.12, 0.15, 1.0), roughness=0.72),
    }

    # Group architectural elements cleanly per material bmesh (compact draw calls!)
    box_mat_keys = [
        "brick",
        "stucco",
        "roof",
        "roof_warm",
        "shop_signs",
        "shop_interior",
        "bakery_window",
        "vending",
        "concrete_trim",
        "wood",
        "hedge",
        "pastel_sage",
        "pastel_sand",
        "pastel_blue",
        "off_white",
        "dark_iron",
        "win_frame",
        "glass",
        "curtain_cream",
        "curtain_blue",
        "awning_sage",
        "awning_blue",
        "awning_cream",
        "sign_blue",
        "sign_orange",
        "wire",
    ]
    bms = {key: bmesh.new() for key in box_mat_keys}

    build_road_and_sidewalks(col, mats)
    build_foreground_garden_walls(bms)
    build_hero_storefronts(col, mats, bms)
    build_street_neighborhood(bms)
    build_vending_machines(bms)
    build_street_props_and_wires(bms)

    # Box-project tiling architectural textures accurately so bricks/stucco/tiles never stretch
    uv_tiled_scales = {
        "brick": (0.85, 0.71),
        "wood": (1.5, 2.65),
        "stucco": (3.6, 3.6),
        "roof": (2.2, 2.2),
    }
    for key, bm in bms.items():
        if len(bm.faces) == 0:
            bm.free()
            continue
        if key == "hedge":
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.14, segments=2, affect="EDGES", clamp_overlap=True)
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        if key in uv_tiled_scales:
            su, sv = uv_tiled_scales[key]
            apply_box_uvs(bm, su, sv)
        create_mesh_object(f"Street_{key}", bm, mats[key], col)

    build_anime_trees(col, mats)

    # Pack images inside .blend so editable source stays self-contained
    bpy.ops.file.pack_all()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=BLEND_OUT)

    bpy.ops.export_scene.gltf(
        filepath=GLB_OUT,
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=85,
    )
    print(f"Saved Blender source: {BLEND_OUT}")
    print(f"Exported browser GLB: {GLB_OUT} ({os.path.getsize(GLB_OUT)} bytes)")


if __name__ == "__main__":
    main()
