"""Build the Mindspace model from the local ODbL extract and authored landmark geometry."""
import gzip
import json
import math
import random
import statistics
import sys
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
ARCHIVE = ROOT / "artwork/geodata/mindspace-osm.json.gz"
EXPORT = ROOT / "public/models/mindspace/mindspace.glb"
BLEND = ROOT / "artwork/blender/mindspace.blend"
TEXTURES = ROOT / "artwork/textures/mindspace"
VIEW_DATA = EXPORT.with_name("district.json")
BBOX = (78.3675, 17.4295, 78.3975, 17.4575)
OSM_URL = "https://api.openstreetmap.org/api/0.6/map?bbox=" + ",".join(map(str, BBOX))
ORIGIN = (17.441878, 78.380342)
RADIUS = 1250
ROAD_WIDTHS = {"trunk": 12, "primary": 9, "secondary": 8.5, "tertiary": 6.4,
               "residential": 5.5, "unclassified": 5.8, "living_street": 4.5,
               "service": 3.4, "pedestrian": 3.0, "footway": 1.7, "path": 1.35,
               "cycleway": 1.6, "steps": 1.5}
TAGS = {"height", "building:levels", "building", "highway", "junction", "layer", "bridge",
        "tunnel", "oneway", "lanes", "landuse", "natural", "leisure", "water", "railway", "name"}
PROFILES = {
    # Floor counts are visual estimates where OSM has no levels. The id identifies the footprint.
    68907576: (14, "banded"),
    89898294: (10, "frame"),
    89898297: (11, "ribbon"),
    122449741: (13, "ribbon"),
    122449737: (11, "banded"),
    122449732: (11, "frame"),
    297095564: (10, "frame"),
    89897992: (15, "hotel"),
    89898429: (12, "ribbon"),
    89898428: (10, "frame"),
    116078979: (12, "banded"),
}
WALK_Z = 6.55

# Authored, measured in metres from the OSM northern rotary. Heights and link alignments
# are design approximations. Only ground features come directly from the OSM extract.
ROTARY = (0.8, -0.4)
SECOND_ROTARY = (-108.3, -183.2)
METRO = (-343.0, 45.0)
SKYWALK_LINKS = [
    [(0.8, -0.4), (-50, -87), SECOND_ROTARY],
    [SECOND_ROTARY, (-165, -152), (-234, -112), (-316, -61), (-325, -13), METRO],
    [(0.8, -0.4), (35, 2), (77, 4), (99, 6)],
    [(0.8, -0.4), (-21, 43), (-34, 77), (-38, 116)],
]
OPENING_POINT = (31.4, -13.2)


def source_xy(lat, lon):
    return (round((lon - ORIGIN[1]) * 111319.49 * math.cos(math.radians(ORIGIN[0])), 2),
            round((lat - ORIGIN[0]) * 110666.5, 2))


def make_archive(xml_bytes):
    root = ET.fromstring(xml_bytes)
    nodes = {n.get("id"): (float(n.get("lat")), float(n.get("lon"))) for n in root.iter("node")}
    ways, trees = [], []
    for element in root.iter("way"):
        tags = {t.get("k"): t.get("v") for t in element.findall("tag") if t.get("k") in TAGS}
        if not {"building", "highway", "landuse", "natural", "leisure", "water", "railway"} & tags.keys():
            continue
        coords = [nodes[n.get("ref")] for n in element.findall("nd")]
        points = [source_xy(*pt) for pt in coords]
        touches = any(math.hypot(*pt) <= RADIUS for pt in points)
        # Retain long linear ways crossing the region even if both end nodes lie outside it.
        crosses = any(distance_to_segment((0, 0), a, b) < RADIUS for a, b in zip(points, points[1:]))
        if touches or crosses:
            ways.append([int(element.get("id")), tags, points])
    for node in root.iter("node"):
        if any(t.get("k") == "natural" and t.get("v") == "tree" for t in node.findall("tag")):
            pt = source_xy(*nodes[node.get("id")])
            if math.hypot(*pt) <= RADIUS:
                trees.append(pt)
    payload = {"license": "ODbL-1.0", "attribution": "© OpenStreetMap contributors",
               "attributionUrl": "https://www.openstreetmap.org/copyright", "source": OSM_URL,
               "origin": ORIGIN, "radius": RADIUS, "ways": ways, "trees": trees}
    ARCHIVE.parent.mkdir(parents=True, exist_ok=True)
    ARCHIVE.write_bytes(gzip.compress(json.dumps(payload, separators=(",", ":")).encode(), mtime=0))


def distance_to_segment(p, a, b):
    x, y = b[0] - a[0], b[1] - a[1]
    t = max(0, min(1, ((p[0] - a[0]) * x + (p[1] - a[1]) * y) / (x*x + y*y or 1)))
    return math.hypot(p[0] - a[0] - t*x, p[1] - a[1] - t*y)


def load_map():
    args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    if "--osm-xml" in args:
        make_archive(Path(args[args.index("--osm-xml") + 1]).read_bytes())
    elif "--refresh" in args:
        request = urllib.request.Request(OSM_URL, headers={"User-Agent": "DurgaPortfolioCityResearch/1.0"})
        with urllib.request.urlopen(request, timeout=60) as response:
            make_archive(response.read())
    with gzip.open(ARCHIVE, "rt", encoding="utf8") as archive:
        return json.load(archive)


def linear(channel):
    return channel / 12.92 if channel <= 0.04045 else ((channel + 0.055) / 1.055) ** 2.4


PALETTE = {
    "Ground": ("85816f", 0.99, 0), "GreenGround": ("606a4c", 0.96, 0),
    "Lawn": ("6e8145", 0.96, 0), "Soil": ("826c51", 0.96, 0),
    "Water": ("647f83", 0.34, 0.24), "Asphalt": ("494d4e", 0.94, 0),
    "LanePaint": ("d4cfbb", 0.86, 0), "Concrete": ("b3aea0", 0.86, 0),
    "Pavers": ("aa9b87", 0.88, 0), "Kerb": ("b2a487", 0.91, 0),
    "Balustrade": ("534d42", 0.52, 0.30), "Girders": ("555a57", 0.57, 0.27),
    "Canopy": ("d3c1a4", 0.67, 0.12), "CanopyDark": ("baaa90", 0.70, 0.13),
    "Sculpture": ("b9a77b", 0.32, 0.67), "Sculpture ribs": ("ded0ab", 0.39, 0.56),
    "Limestone": ("cdc6b6", 0.77, 0), "SilverPanel": ("a4a9a4", 0.63, 0.13),
    "Stone": ("aaa497", 0.88, 0), "DarkTrim": ("636d6c", 0.62, 0.15),
    "Spandrel": ("435159", 0.6, 0.13), "GlassDeep": ("315265", 0.26, 0.47),
    "GlassBlue": ("4d7182", 0.24, 0.47), "GlassLight": ("7e9aa3", 0.29, 0.35),
    "Roof": ("a49f90", 0.89, 0), "Plaza": ("b9af9e", 0.94, 0),
    "DistrictClay": ("b39a82", 0.95, 0), "DistrictSand": ("bab19a", 0.91, 0),
    "DistrictConcrete": ("a8a9a1", 0.92, 0), "DistrictCool": ("929b9a", 0.88, 0),
    "Bark": ("575548", 0.94, 0), "LeafShadow": ("44563d", 0.91, 0),
    "LeafMid": ("58704b", 0.9, 0), "LeafLight": ("728052", 0.91, 0),
    "Foliage": ("627651", 0.92, 0),
}


DIFFUSE_MAPS = {"Asphalt": ("asphalt.jpg", 2.1), "Pavers": ("pavers.jpg", 1.8),
                "Foliage": ("rain-tree-sprig.png", 0)}


class Meshes:
    def __init__(self):
        self.buffers = defaultdict(lambda: ([], []))
        self.smooth_normals = defaultdict(list)

    def face(self, key, corners, normals=None):
        verts, faces = self.buffers[key]
        start = len(verts)
        verts.extend(corners)
        faces.append(tuple(range(start, start + len(corners))))
        if normals is not None:
            self.smooth_normals[key].extend(normals)

    def plane(self, key, points, z):
        if signed_area(points) < 0:
            points = points[::-1]
        self.face(key, [(x, y, z) for x, y in points])

    def prism(self, key, points, bottom, top, roof=None):
        if signed_area(points) < 0:
            points = points[::-1]
        self.plane(roof or key, points, top)
        for a, b in cyclic(points):
            self.face(key, [(*a, bottom), (*b, bottom), (*b, top), (*a, top)])

    def tube(self, key, a, b, ra, rb=None, sides=7):
        length = Vector(b) - Vector(a)
        if length.length < .02:
            return
        n = length.normalized()
        u = n.cross((0, 0, 1) if abs(n.z) < .94 else (1, 0, 0)).normalized()
        v = n.cross(u)
        rings = []
        for pos, r in [(a, ra), (b, rb if rb is not None else ra)]:
            rings.append([tuple(Vector(pos) + r * (u*math.cos(i*math.tau/sides) + v*math.sin(i*math.tau/sides))) for i in range(sides)])
        for i in range(sides):
            j = (i+1) % sides
            self.face(key, [rings[0][i], rings[0][j], rings[1][j], rings[1][i]])
        self.face(key, rings[1])

    def export_objects(self):
        collections = {}
        materials = {}
        for zone, material in self.buffers:
            if zone not in collections:
                col = bpy.data.collections.new(zone)
                bpy.context.scene.collection.children.link(col)
                collections[zone] = col
            if material not in materials:
                color, roughness, metal = PALETTE[material]
                rgba = tuple(linear(int(color[i:i+2], 16) / 255) for i in (0, 2, 4)) + (1,)
                mat = bpy.data.materials.new(material)
                mat.diffuse_color = rgba
                mat.roughness = roughness
                mat.metallic = metal
                bsdf = mat.node_tree.nodes.get("Principled BSDF")
                bsdf.inputs["Base Color"].default_value = rgba
                bsdf.inputs["Roughness"].default_value = roughness
                bsdf.inputs["Metallic"].default_value = metal
                if material in DIFFUSE_MAPS:
                    tex = mat.node_tree.nodes.new("ShaderNodeTexImage")
                    tex.image = bpy.data.images.load(str(TEXTURES / DIFFUSE_MAPS[material][0]), check_existing=True)
                    mat.node_tree.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
                    if material == "Foliage":
                        mat.blend_method = "CLIP"
                        mat.alpha_threshold = .44
                        mat.node_tree.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
                materials[material] = mat
            verts, faces = self.buffers[(zone, material)]
            name = zone + "_" + material
            mesh = bpy.data.meshes.new(name)
            mesh.from_pydata(verts, [], faces)
            mesh.update()
            mesh.materials.append(materials[material])
            if material in DIFFUSE_MAPS:
                tile_size = DIFFUSE_MAPS[material][1]
                uv = mesh.uv_layers.new(name="UVMap")
                for loop in mesh.loops:
                    x, y, _ = mesh.vertices[loop.vertex_index].co
                    uv.data[loop.index].uv = (x/tile_size, y/tile_size) if tile_size else (
                        ((0,0),(1,0),(1,1),(0,1))[loop.index % 4])
            if (zone, material) in self.smooth_normals:
                for poly in mesh.polygons:
                    poly.use_smooth = True
                mesh.normals_split_custom_set(self.smooth_normals[zone, material])
            obj = bpy.data.objects.new(name, mesh)
            collections[zone].objects.link(obj)
            obj["city_zone"] = zone


def cyclic(points):
    return zip(points, points[1:] + points[:1])


def signed_area(points):
    return sum(a[0]*b[1] - b[0]*a[1] for a, b in cyclic(points)) * .5


def mix(a, b, t):
    return (a[0] + (b[0]-a[0])*t, a[1] + (b[1]-a[1])*t)


def offset(a, b, q):
    size = math.dist(a, b) or 1
    return (-(b[1] - a[1]) * q / size, (b[0] - a[0]) * q / size)


def moved(p, delta):
    return (p[0] + delta[0], p[1] + delta[1])


def rect(center, length, width, angle=0):
    x, y = center
    c, s = math.cos(angle), math.sin(angle)
    return [(x + a*c - b*s, y + a*s + b*c) for a, b in
            [(-length/2, -width/2), (length/2, -width/2), (length/2, width/2), (-length/2, width/2)]]


def circle(center, radius, sides=72):
    return [(center[0] + radius * math.cos(i*math.tau/sides),
             center[1] + radius * math.sin(i*math.tau/sides)) for i in range(sides)]


def strip(mesh, key, points, width, z):
    if len(points) < 2:
        return
    normals = [offset(a, b, 1) for a, b in zip(points, points[1:])]
    edges = []
    for i, p in enumerate(points):
        left = normals[max(0, i-1)]
        right = normals[min(i, len(normals)-1)]
        avg = Vector((left[0]+right[0], left[1]+right[1])).normalized()
        miter = width * .5 / max(.57, avg.dot(Vector(right)))
        edges.append((moved(p, tuple(avg*miter)), moved(p, tuple(avg*-miter))))
    for a, b in zip(edges, edges[1:]):
        mesh.plane(key, [a[0], a[1], b[1], b[0]], z)


def zone(p):
    if math.hypot(*p) < 330:
        return "Campus"
    return f"District_{math.floor(p[0]/500)}_{math.floor(p[1]/500)}"


def number(tags, name):
    try:
        return float(tags[name].split()[0])
    except (KeyError, IndexError, ValueError):
        return 0


def building(mesh, ident, tags, ring):
    area = abs(signed_area(ring))
    if area < 11:
        return
    center = tuple(statistics.mean(p[i] for p in ring) for i in (0, 1))
    if math.hypot(*center) > RADIUS:
        return
    rand = random.Random(ident)
    group = zone(center)
    profile = PROFILES.get(ident)
    height = number(tags, "height")
    levels = number(tags, "building:levels")
    commercial = tags.get("building") in {"office", "commercial", "hotel", "hospital"} or area > 2800
    floor_height = 3.65 if commercial else 3.05
    inferred = (7 + (2 if area > 3500 else 0) + rand.randrange(5)) if commercial else rand.randrange(2, 6)
    floors = max(1, round(height / floor_height or levels or (profile[0] if profile else inferred)))
    height = height or min(floors * floor_height + 1, 150)
    design = profile[1] if profile else rand.choice(["banded", "frame", "ribbon"])
    if not profile and group != "Campus":
        base = rand.choice(["DistrictClay", "DistrictSand", "DistrictConcrete", "DistrictCool"])
        if commercial:
            base = rand.choice(["DistrictCool", "SilverPanel", "DistrictConcrete"])
        mesh.prism((group, base), ring, 0, height, (group, "Roof"))
        if commercial and area > 850:
            for band in (.28, .59, .84):
                facade_band(mesh, group, ring, .06, height*band, height*band+min(2.7, height*.09), "GlassLight")
        return
    if not commercial and not profile:
        mesh.prism((group, "Stone"), ring, 0, height, (group, "Roof"))
        return
    style = {
        "banded": ("Limestone", "GlassBlue", .66, 4.8),
        "frame": ("SilverPanel", "GlassLight", .70, 3.2),
        "ribbon": ("Limestone", "GlassDeep", .56, 5.8),
        "hotel": ("Stone", "GlassDeep", .77, 2.6),
    }[design]
    stone, glass, fraction, bay_size = style
    label = "LandmarkFacade" if profile else group
    mesh.prism((label, stone), ring, 0, height, (label, "Roof"))
    facade_band(mesh, label, ring, .07, .4, min(4.1, height*.19), "GlassDeep")
    for floor in range(1, floors):
        low = floor*height/floors + .22
        high = min(low + height/floors*fraction, height-.3)
        if high > low:
            facade_band(mesh, label, ring, .08, low, high, glass, bay_size, rand if profile else None)
    if not profile:
        return

    # Roof screens are setback and kept within the footprint across differing cadastral outlines.
    for factor, rise in ((.18, 2.4), (.10, 4.1)):
        screen = [mix(center, p, factor) for p in ring]
        mesh.prism((label, "DarkTrim"), screen, height, height + rise, (label, "Roof"))
    if signed_area(ring) < 0:
        ring = ring[::-1]
    for a, b in cyclic(ring):
        length = math.dist(a, b)
        if length < 14:
            continue
        if design in ("banded", "ribbon"):
            for fraction_along, scale in ((.13, .065), (.80, .052)):
                facade_panel(mesh, (label, "SilverPanel"), a, b, fraction_along,
                             min(.96, fraction_along+scale), 0, height+.4, .13)
        if design == "frame":
            for floor in (2, 5, 8):
                level = floor * height / floors
                if level < height-2:
                    facade_panel(mesh, (label, "Limestone"), a, b, .02, .98, level, level+.28, .22)
    if ident in {89898294, 68907576, 89897992}:
        a, b = min(cyclic(ring), key=lambda edge: math.hypot(*mix(*edge, .5)) if math.dist(*edge)>12 else 10000)
        n = offset(a, b, -2.2)
        foot = [mix(a, b, .18), mix(a, b, .82)]
        mesh.prism((label, "DarkTrim"), [*foot, moved(foot[1], n), moved(foot[0], n)], 4.2, 4.55)
        for fraction_along in (.19, .81):
            p = moved(mix(a, b, fraction_along), n)
            mesh.tube((label, "SilverPanel"), (*p, 0), (*p, 4.26), .19)


def facade_panel(mesh, key, a, b, u0, u1, low, high, recess):
    shift = offset(a, b, -recess)
    p, q = (moved(mix(a, b, u), shift) for u in (u0, u1))
    mesh.face(key, [(*p, low), (*q, low), (*q, high), (*p, high)])


def facade_band(mesh, label, ring, shift, low, high, material, bay_size=0, rand=None):
    if signed_area(ring) < 0:
        ring = ring[::-1]
    for a, b in cyclic(ring):
        length = math.dist(a, b)
        if length < .5:
            continue
        bays = max(1, round(length / bay_size)) if bay_size else 1
        for i in range(bays):
            gap = min(.22, .095*bays/length)
            finish = rand.choice([material]*8+["GlassDeep", "GlassLight", "Spandrel"]) if rand else material
            facade_panel(mesh, (label, finish), a, b, (i+gap)/bays, (i+1-gap)/bays, low, high, shift)


def road(mesh, points, tags):
    label = tags.get("highway", "")
    base = label.removesuffix("_link")
    if base not in ROAD_WIDTHS or tags.get("tunnel") == "yes" or number(tags, "layer") < 0:
        return
    width = ROAD_WIDTHS[base]
    if tags.get("junction") == "roundabout":
        width = 6.2 if base == "tertiary" else 9.1
    elif base in {"primary", "secondary", "tertiary"} and tags.get("oneway") == "yes":
        width *= .71
    if number(tags, "lanes") > 0 and base in {"primary", "secondary", "tertiary"}:
        width = min(17, max(width, number(tags, "lanes")*3.15))
    is_path = base in {"footway", "pedestrian", "path", "cycleway", "steps"}
    elevated = tags.get("bridge") in {"yes", "viaduct"}
    if elevated and is_path:
        return  # Separate authored bridge route, including the metro approach.
    z = 5.25 if elevated else .042 + (0.009 if base == "primary" else 0)
    district = "Roads"
    if not is_path and not elevated and base not in {"service", "path"}:
        strip(mesh, (district, "Pavers"), points, width+2.5, .021)
    strip(mesh, (district, "Pavers" if is_path else "Asphalt"), points, width, z)
    if elevated:
        for a, b in zip(points, points[1:]):
            if math.dist(a, b) > 17:
                p = mix(a, b, .5)
                mesh.tube((district, "Concrete"), (*p, 0), (*p, z), .64)
    if base in {"primary", "secondary", "tertiary"} and math.dist(points[0], (0, 0)) < 500:
        for a, b in zip(points, points[1:]):
            length = math.dist(a, b)
            if length < 4:
                continue
            if tags.get("junction") == "roundabout":
                continue
            for cursor in range(1, int(length)-1, 8):
                n = offset(a, b, .12)
                p = moved(mix(a, b, cursor/length), n)
                q = moved(mix(a, b, min(1,(cursor+3)/length)), n)
                strip(mesh, (district, "LanePaint"), [p, q], .105, z+.008)


def skywalk_segment(mesh, a, b, canopy=True):
    if math.dist(a, b) < .14:
        return
    key = "Skywalk"
    n = offset(a, b, 1.75)
    opposite = (-n[0], -n[1])
    if canopy:
        narrow = offset(a, b, 1.85)
        shade = [moved(a, narrow), moved(b, narrow), moved(b, (-narrow[0], -narrow[1])), moved(a, (-narrow[0], -narrow[1]))]
        mesh.plane((key, "Canopy"), shade, WALK_Z+2.77)
    floor = [moved(a, n), moved(b, n), moved(b, opposite), moved(a, opposite)]
    mesh.prism((key, "Girders"), floor, WALK_Z-.43, WALK_Z-.05)
    mesh.plane((key, "Pavers"), floor, WALK_Z)
    for side in (n, opposite):
        p, q = moved(a, side), moved(b, side)
        mesh.tube((key, "Balustrade"), (*p, WALK_Z+1.13), (*q, WALK_Z+1.13), .044, sides=4)
        for i in range(max(1, math.ceil(math.dist(a, b)/.27))):
            t = i / max(1, math.ceil(math.dist(a, b)/.27))
            foot = mix(p, q, t)
            mesh.tube((key, "Balustrade"), (*foot, WALK_Z+.035), (*foot, WALK_Z+1.13), .018, sides=4)


def bridge_ring(mesh, center, radius, main=False):
    steps = 96
    ring = circle(center, radius, steps)
    key = "Skywalk"
    for i, (a, b) in enumerate(cyclic(ring)):
        skywalk_segment(mesh, a, b, canopy=False)
        # Recessed ribs and alternating shade panels give the circular canopy its rhythm.
        p, q = mix(a, b, .11), mix(a, b, .83 if i % 4 else .72)
        normal = offset(a, b, 2.12)
        mirror = (-normal[0], -normal[1])
        mesh.face((key, "Canopy" if i % 4 else "CanopyDark"), [
            (*moved(p, normal), WALK_Z+2.74), (*moved(p, mirror), WALK_Z+2.90),
            (*moved(q, mirror), WALK_Z+2.90), (*moved(q, normal), WALK_Z+2.74)])
        if i % 2 == 0:
            mesh.tube((key, "Girders"), (*moved(a, normal), WALK_Z+.02),
                      (*moved(mix(a, b, .24), normal), WALK_Z+2.75), .048, sides=4)
        if i % (12 if main else 16) == 3:
            # Keep columns outside the circulation lane. The arms carry the ring deck.
            p = mix(center, a, 1.20 if main else 1.10)
            mesh.tube((key, "Girders"), (*p, 0), (*p, WALK_Z-1.9), .27, .19)
            mesh.tube((key, "Girders"), (*p, WALK_Z-2.0), (*a, WALK_Z-.43), .17, .15)
    island_radius = 11.2 if main else 6.4
    mesh.prism(("Rotary", "Kerb"), circle(center, island_radius), 0, .29, ("Rotary", "Lawn"))
    if not main:
        return
    mesh.prism(("Rotary", "Stone"), circle(center, 4.0, 24), .29, .78)
    for i in range(7):
        angle = i*math.tau/7 + .22
        p = moved(center, (7.4*math.cos(angle), 7.4*math.sin(angle)))
        mesh.prism(("Rotary", "Pavers"), rect(p, 7.2, .63, angle), .29, .35)
        feather(mesh, center, angle, i)


def feather(mesh, center, angle, index):
    # Original stylized feather forms take their cue from the public photographs.
    rad = (math.cos(angle), math.sin(angle))
    right = (-rad[1], rad[0])
    spine = []
    for level in range(14):
        t = level/13
        reach = 2.35+3.0*t*t
        height = .79 + (9.0 + (index % 3)*.74)*t
        p = moved(center, (rad[0]*reach, rad[1]*reach))
        span = math.sin(math.pi*t)*(.65+.17*(index%2))
        spine.append(((*p, height), (*moved(p, (right[0]*span, right[1]*span)), height),
                      (*moved(p, (-right[0]*span, -right[1]*span)), height)))
    for (a,l,r),(b,m,n) in zip(spine, spine[1:]):
        for face in ([a,l,m,b], [a,b,n,r]):
            mesh.face(("Rotary","Sculpture"), face)
            mesh.face(("Rotary","Sculpture"), face[::-1])
        mesh.tube(("Rotary","Sculpture ribs"), a, b, .043, .022, 5)
        mesh.tube(("Rotary","Sculpture ribs"), l, m, .023, .014, 5)
        mesh.tube(("Rotary","Sculpture ribs"), r, n, .023, .014, 5)


def build_bridge(mesh, ways):
    road_edges = [(a,b) for _, tags, points in ways
                  if tags.get("highway") in {"tertiary", "secondary", "primary", "unclassified"}
                  and number(tags, "layer") >= 0
                  and any(math.hypot(*p)<430 for p in points)
                  for a,b in zip(points, points[1:])]

    def column_position(p, q):
        candidates = [moved(p, offset(p, q, amount)) for amount in (2.7,-2.7,4.25,-4.25,5.7,-5.7)]
        clearances = [min(distance_to_segment(site,a,b) for a,b in road_edges) for site in candidates]
        for site, distance in zip(candidates, clearances):
            if distance > 3.9:
                return site
        return candidates[clearances.index(max(clearances))]


    bridge_ring(mesh, ROTARY, 16.9, True)
    bridge_ring(mesh, SECOND_ROTARY, 22.0)
    for path in SKYWALK_LINKS:
        pts = path.copy()
        for end, next_index in [(0, 1), (-1, -2)]:
            for center, radius in [(ROTARY, 16.9), (SECOND_ROTARY, 22.0)]:
                if pts[end] == center:
                    t = radius / math.dist(pts[end], pts[next_index])
                    pts[end] = mix(pts[end], pts[next_index], t)
        for a,b in zip(pts, pts[1:]):
            slices = max(1, math.ceil(math.dist(a,b)/5))
            for i in range(slices):
                p,q = mix(a,b,i/slices), mix(a,b,(i+1)/slices)
                skywalk_segment(mesh,p,q)
                if i % 5 == 3:
                    foot = column_position(p, q)
                    mesh.tube(("Skywalk","Girders"), (*foot,0), (*foot,WALK_Z-1.2), .27)
                    mesh.tube(("Skywalk","Girders"), (*foot,WALK_Z-1.2), (*p,WALK_Z-.44), .18)
                    mesh.tube(("Skywalk","Girders"), (*p,WALK_Z), (*p,WALK_Z+2.77), .041)
    for a,b in [((30,-8),(45,-20)),((-32,-62),(-42,-81)),((-132,-179),(-151,-155))]:
        angle = math.atan2(b[1]-a[1], b[0]-a[0])
        steps = 34
        run = math.dist(a,b)
        for i in range(steps):
            t = (i+.5)/steps
            p = mix(a,b,t)
            step_z = (1-i/steps)*WALK_Z
            mesh.prism(("Skywalk","Concrete"), rect(p,run/steps+.025,2.4,angle), max(0,step_z-.25),step_z)
        for side in (-1.16, 1.16):
            n = offset(a,b,side)
            mesh.tube(("Skywalk","Balustrade"), (*moved(a,n), WALK_Z+1.05), (*moved(b,n), 1.05), .047)
    # Lift volume and a protected street-level landing beside the eastern branch.
    skywalk_segment(mesh, (29.5, .6), (29.5, 9.15))
    mesh.prism(("Skywalk","DarkTrim"), rect((29.5,10.4),3,3.4), 0, WALK_Z+3.0, ("Skywalk","Canopy"))
    mesh.prism(("Skywalk","GlassBlue"), rect((29.5,10.4),2.8,3.6), .65, WALK_Z+2.45)


def tree(mesh, point, height, seed, ico):
    rand = random.Random(seed)
    x, y = point
    group = "CampusTrees" if math.hypot(x,y) < 340 else zone(point)
    trunk = (x+rand.uniform(-.45,.45),y+rand.uniform(-.45,.45),height*.61)
    mesh.tube((group,"Bark"), (x,y,0), trunk, height*.026,height*.012)
    crown_count = 7 if math.hypot(x, y) < 115 else 5
    for i in range(crown_count):
        theta = i*math.tau/crown_count+rand.uniform(-.35,.35)
        extent = height*rand.uniform(.12,.28)
        p = (x+math.cos(theta)*extent, y+math.sin(theta)*extent, height*rand.uniform(.66,.94))
        mesh.tube((group,"Bark"), (trunk[0],trunk[1],trunk[2]*.79), p, height*.012,height*.004,5)
        volume = height*rand.uniform(.17,.29)
        color = rand.choice(["LeafLight", "LeafMid", "LeafMid", "LeafShadow"])
        if math.hypot(x, y) < 118:
            for j in range(3):
                yaw = theta+j*math.tau/3
                right = Vector((math.cos(yaw),math.sin(yaw),0))
                up = Vector((-right.y*.35,right.x*.35,1)).normalized()
                mid = Vector(p)+right*rand.uniform(-.25,.25)
                corners = [tuple(mid+volume*(right*du+up*dv)) for du,dv in
                           [(-1.38,-.87),(1.38,-.87),(1.38,.91),(-1.38,.91)]]
                mesh.face((group,"Foliage"),corners)
            continue
        for face in ico:
            corners = []
            normals = []
            for q in face:
                wave = 1 + math.sin(q[0]*8.1+i)*math.cos(q[1]*7.5-q[2]*4.2)*.12
                corners.append((p[0]+q[0]*volume*1.25*wave, p[1]+q[1]*volume*wave, p[2]+q[2]*volume*.72*wave))
                normals.append(tuple(Vector((q[0]/1.25, q[1], q[2]/.72)).normalized()))
            mesh.face((group,color), corners, normals)


def landscape(mesh, ways, tree_nodes):
    near_buildings = [p[:-1] for _,t,p in ways if "building" in t and len(p)>3 and math.hypot(*p[0])<430]
    roads = [(a,b) for _,t,p in ways if t.get("highway") in {"tertiary","unclassified","service"}
             and any(math.hypot(*v)<360 for v in p) for a,b in zip(p,p[1:])]
    def inside_building(point):
        x, y = point
        for footprint in near_buildings:
            if sum((a[1] > y) != (b[1] > y) and x < (b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0]
                   for a, b in cyclic(footprint)) % 2:
                return True
        return False
    crown_shapes = []
    for detail in (1, 2):
        bm = bmesh.new()
        bmesh.ops.create_icosphere(bm, subdivisions=detail, radius=1)
        crown_shapes.append([[tuple(v.co) for v in f.verts] for f in bm.faces])
        bm.free()
    planted = [tuple(p) for p in tree_nodes if math.hypot(*p)<RADIUS]
    rng=random.Random(2012)
    for a,b in roads:
        length=math.dist(a,b)
        if length < 13:
            continue
        for index in range(1,int(length),15):
            for side in (-1,1):
                n = offset(a,b,side*rng.uniform(5.4,9.2))
                p = moved(mix(a,b,index/length),n)
                if math.hypot(*p)<26 or inside_building(p) or any(math.dist(p,q)<7 for q in planted):
                    continue
                if any(distance_to_segment(p, c, d)<3.0 for c,d in roads):
                    continue
                planted.append(p)
    for i,pt in enumerate(planted):
        tree(mesh,pt,rng.uniform(4.2,9.3),i,crown_shapes[int(math.hypot(*pt)<115)])
    return len(planted)


def build_opening_footpath(mesh):
    # Near-camera paving and low planters are authored in the gap beside Building 9.
    points = [(20, -12.1), (30, -12.2), (39, -12.8), (47,-12.0),(83,-14.1)]
    strip(mesh, ("Plaza","Pavers"), points, 2.7, .155)
    strip(mesh, ("Plaza","Kerb"), [(x, y+1.42) for x,y in points], .17, .19)
    for patch in [
        [(20,-15),(24,-18),(31,-26),(38,-27),(36,-16)],
        [(-28,-29),(-33,-40),(-39,-52),(-32,-51),(-25,-38)],
        [(25,8),(25,18),(46,20),(56,13),(50,8)],
        [(80,12),(78,22),(98,31),(113,20),(105,11)],
    ]:
        mesh.plane(("Plaza","GreenGround"),patch,.008)
    for x, y, yaw in [(25,-15.35,.04),(39,-16.4,-.09),(54,-17.2,-.1),(67,-17.9,-.12)]:
        mesh.prism(("Plaza","Stone"), rect((x,y),5.2,1.5,yaw), .02,.48,("Plaza","Soil"))
        mesh.prism(("Plaza","Lawn"), rect((x,y),4.86,1.16,yaw), .46,.54)
    for x,y in [(34,-10.7),(48,-10.1),(63,-9.7)]:
        mesh.tube(("Plaza","Balustrade"), (x,y,.15),(x,y,1.07),.055)
    for x,y in [(24,-.2),(24,2.6),(-20,-35.4)]:
        mesh.tube(("Plaza","Balustrade"),(x,y,0),(x,y,5.9),.06,.045)
        mesh.tube(("Plaza","Balustrade"),(x,y,5.9),(x+.9,y,5.9),.041)
        mesh.prism(("Plaza","SilverPanel"),rect((x+1.08,y),.45,.19),5.82,5.96)


def main():
    data=load_map()
    bpy.ops.wm.read_factory_settings(use_empty=True)
    meshes=Meshes()
    meshes.plane(("Ground","Ground"),rect((0,0),7500,7500),-.09)
    counts={"footprints":0,"roads":0,"trees":0,"waterAreas":0}
    for ident,tags,points in data["ways"]:
        if len(points)<2:
            continue
        closed = len(points)>3 and points[0]==points[-1]
        ring = points[:-1] if closed else points
        if "building" in tags and closed and tags["building"] not in {"roof","construction","shed","train_station"}:
            building(meshes,ident,tags,ring)
            counts["footprints"]+=int(abs(signed_area(ring))>=11 and math.hypot(*tuple(statistics.mean(p[i] for p in ring) for i in (0,1)))<=RADIUS)
        if "highway" in tags:
            road(meshes,points,tags)
            counts["roads"]+=1
        if tags.get("railway")=="subway" and tags.get("bridge"):
            strip(meshes,("Metro","Concrete"),points,4.6,9.1)
            for a,b in zip(points,points[1:]):
                if math.dist(a,b)>25:
                    p=mix(a,b,.5)
                    meshes.tube(("Metro","Concrete"),(*p,0),(*p,9),.7)
        if closed and tags.get("natural")=="water":
            meshes.plane(("Terrain","Water"),ring,-.028)
            counts["waterAreas"]+=1
        if closed and (tags.get("leisure") in {"park","garden"} or tags.get("landuse") in {"grass","forest","recreation_ground"}):
            meshes.plane(("Terrain","GreenGround"),ring,-.035)
    meshes.prism(("Metro","Concrete"),rect(METRO,22,119),5.6,11.2,("Metro","Canopy"))
    meshes.prism(("Metro","GlassDeep"),rect(METRO,17,108),8,11.4,("Metro","Roof"))
    build_bridge(meshes, data["ways"])
    build_opening_footpath(meshes)
    counts["trees"]=landscape(meshes,data["ways"],data["trees"])
    meshes.export_objects()
    scene=bpy.context.scene
    scene.unit_settings.system="METRIC"
    scene["latitude"]=ORIGIN[0]
    scene["longitude"]=ORIGIN[1]
    scene["source_license"]=data["license"]
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.file.pack_all()
    bpy.ops.wm.save_as_mainfile(filepath=str(BLEND))
    EXPORT.parent.mkdir(parents=True,exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(EXPORT),export_format="GLB",export_yup=True,export_extras=True,
                             export_meshopt_compression_enable=True, export_image_format="WEBP", export_image_quality=86)
    meta = {"origin":data["origin"],"radius":RADIUS,**counts,
            "openingPosition":[OPENING_POINT[0],1.68,-OPENING_POINT[1]],
            "skywalkCenterlines": [[[x,WALK_Z,-y] for x,y in route] for route in SKYWALK_LINKS]}
    VIEW_DATA.write_text(json.dumps(meta, indent=2)+"\n")
    print("Mindspace.",meta,"GLB bytes",EXPORT.stat().st_size)


if __name__=="__main__":
    main()

