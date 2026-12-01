"""Additive streetscape and walk/traffic routes, sharing the base city's metre grid."""
import gzip
import json
import math
import random
import statistics
import sys
import xml.etree.ElementTree as ET
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
sys.dont_write_bytecode = True
import build_mindspace as city
from build_mindspace import bpy, circle, cyclic, mix, moved, offset, rect

OUT = city.EXPORT.parent
OUTER = city.ARCHIVE.with_name("mindspace-outer.json.gz")
m = city.Meshes()
lamps = []
city.PALETTE.update({
    "AmberLED": ("ffe7ab", .48, .1), "Teak": ("895f43", .8, .05),
    "Planting": ("607d39", .92, 0), "Rose": ("b46d7c", .88, 0),
    "Slate": ("424e55", .64, .22),
})


def block(mat, p, length, width, low, high, yaw=0):
    m.prism(("CampusDetails", mat), rect(p, length, width, yaw), low, high)


def lamp(p, direction):
    x, y = p
    q = moved(p, direction)
    m.tube(("CampusDetails", "Slate"), (x,y,.12), (x,y,6.4), .12, .065)
    m.tube(("CampusDetails", "Slate"), (x,y,6.23), (*q,6.63), .064)
    angle = math.atan2(direction[1], direction[0])
    block("Slate", q, .9, .37, 6.52, 6.68, angle)
    block("AmberLED", q, .76, .30, 6.50, 6.54, angle)
    lamps.append([round(q[0],2), round(-q[1],2)])


def pavilion(x,y):
    block("Stone",(x,y),7.8,4.6,.02,.24)
    block("GlassDeep",(x,y),6.7,3.8,.24,2.9)
    for dx in [-3.45,-1.7,0,1.7,3.45]:
        block("Teak",(x+dx,y+1.98),.14,.18,.24,3.12)
    for side in [-1,1]:
        # Paired sloping planes with deep timber soffits and a lit fascia.
        a,b=(x-4.2,y+side*2.8),(x+4.2,y+side*2.8)
        roof=[(*a,3.0),(*b,3.0),(x+4.2,y,4.5),(x-4.2,y,4.5)]
        m.face(("CampusDetails","Teak"),roof)
        m.face(("CampusDetails","Slate"),[(u,v,h+.12) for u,v,h in reversed(roof)])
        m.tube(("CampusDetails","AmberLED"),(*a,3.0),(*b,3.0),.048)
    block("Teak",(x,y+2.2),4,.55,.83,1.01)


def garden():
    for x,y in [(25,-15.35),(39,-16.4),(54,-17.2),(67,-17.9)]:
        for dx in [-1.7,-.88,0,.86,1.68]:
            m.prism(("CampusDetails","Planting"),circle((x+dx,y),.54,9),.50,.96+.09*math.cos(dx))
            for i in range(5):
                a=i*2.4+dx
                p=(x+dx+.38*math.cos(a), y+.38*math.sin(a))
                m.plane(("CampusDetails","Rose"),circle(p,.09,5),1.08)
        for dx in [-1,1]:
            block("Slate",(x+dx,y+1.25),.14,.52,.14,.53)
        for j in range(4):
            block("Teak",(x,y+1.05+j*.15),2.7,.115,.52,.62)
    for p in [(38,13),(48,13),(90,18)]:
        pavilion(*p)
    for radius in (4.2,7.6,10.7):
        for i in range(90):
            a=i*math.tau/90
            p=moved(city.ROTARY,(radius*math.cos(a),radius*math.sin(a)))
            m.plane(("RotaryLights","AmberLED"),circle(p,.085,5),.37)


def rail(points):
    for a,b in zip(points, points[1:]):
        for side in (-1.76,1.76):
            n=offset(a,b,side)
            m.tube(("DeckLighting","AmberLED"),(*moved(a,n),city.WALK_Z+.89),
                   (*moved(b,n),city.WALK_Z+.89),.038,sides=4)


def ring_arc(center, radius, start, end):
    steps=math.ceil(abs(end-start)*radius/1.4)
    return [moved(center,(radius*math.cos(start+(end-start)*i/steps),
                         radius*math.sin(start+(end-start)*i/steps))) for i in range(steps+1)]


def geometry(ways):
    rings=[(city.ROTARY,16.9),(city.SECOND_ROTARY,22)]
    for center,radius in rings:
        points=circle(center,radius,96)
        rail(points+[points[0]])
    for path in city.SKYWALK_LINKS:
        path=path.copy()
        for i,j in [(0,1),(-1,-2)]:
            for center,radius in rings:
                if path[i]==center:
                    path[i]=mix(center,path[j],radius/math.dist(center,path[j]))
        rail(path)
        for a,b in zip(path,path[1:]):
            count=max(1,round(math.dist(a,b)/3.1))
            for i in range(count):
                p=mix(a,b,(i+.5)/count)
                n=offset(a,b,1.85)
                left,right=moved(p,n),moved(p,(-n[0],-n[1]))
                m.tube(("DeckLighting","Teak"),(*left,city.WALK_Z+2.84),(*right,city.WALK_Z+2.84),.052,sides=5)
                if i%3==0:
                    m.tube(("DeckLighting","Slate"),(*left,city.WALK_Z),(*left,city.WALK_Z+2.84),.065,sides=6)
                    m.tube(("DeckLighting","AmberLED"),(*p,city.WALK_Z+2.65),(*right,city.WALK_Z+2.65),.035,sides=4)
    south=city.SKYWALK_LINKS[0]
    angle=math.atan2(south[1][1]-south[0][1],south[1][0]-south[0][0])
    endangle=math.atan2(south[1][1]-south[-1][1],south[1][0]-south[-1][0])
    walk=ring_arc(city.ROTARY,16.9,angle+math.tau,angle)+[south[1]]+ring_arc(city.SECOND_ROTARY,22,endangle,endangle-math.tau)
    garden()
    for way in (117502894,563754492,1455760724):
        points=ways[way]
        for a,b in zip(points,points[1:]):
            length=math.dist(a,b)
            for i in range(int(length//24)):
                p=mix(a,b,(i+.5)/int(length//24))
                lamp(moved(p,offset(a,b,4.15)),offset(a,b,-1.48))
    for x,y in [(25,-13.9),(48,-14.0),(75,-15.1)]:
        lamp((x,y),(0,1.15))
    return [[round(x,3),city.WALK_Z+1.58,round(-y,3)] for x,y in walk]


def exit_arc(ring, start, end):
    i,j=ring.index(start),ring.index(end)
    return ring[i:j+1] if i<=j else ring[i:-1]+ring[:j+1]



def nearest_on_segment(p,a,b):
    dx,dy=b[0]-a[0],b[1]-a[1]
    t=((p[0]-a[0])*dx+(p[1]-a[1])*dy)/(dx*dx+dy*dy or 1)
    return mix(a,b,max(0,min(1,t)))


def central_median(outbound,back):
    other=list(zip(back,back[1:]))
    for a,b in zip(outbound,outbound[1:]):
        length=math.dist(a,b)
        pieces=max(1,round(length/2.5))
        for i in range(pieces):
            p=mix(a,b,(i+.5)/pieces)
            q=min((nearest_on_segment(p,c,d) for c,d in other),key=lambda pt:math.dist(p,pt))
            center=mix(p,q,.5)
            if min(math.dist(center,city.ROTARY),math.dist(center,city.SECOND_ROTARY))<24: continue
            width=min(4,math.dist(p,q)-6.7)
            if width<1: continue
            yaw=math.atan2(b[1]-a[1],b[0]-a[0])
            block("Stone" if i%2 else "Kerb",center,length/pieces,width,.065,.32,yaw)
            block("Planting",center,length/pieces,width-.34,.31,.57,yaw)
            if i%3==0:
                for j in range(4):
                    pos=moved(center,offset(a,b,(j-1.5)*width*.17))
                    m.prism(("CampusDetails","Planting"),circle(pos,.42,7),.54,.94-.06*(j%2))


def upper_facades(data):
    for ident,tags,points in data:
        if ident not in city.PROFILES: continue
        ring=points[:-1]
        floors,style=city.PROFILES[ident]
        h=city.number(tags,"height") or (city.number(tags,"building:levels") or floors)*3.65+1
        if city.signed_area(ring)<0: ring=ring[::-1]
        for a,b in cyclic(ring):
            length=math.dist(a,b)
            if length<14: continue
            # Shadow fins, perforated penthouse screens and occasional lit cornices.
            if style=="frame":
                for j in range(1,int(length/3.8)):
                    f=j*3.8/length
                    p=moved(mix(a,b,f),offset(a,b,-.18))
                    yaw=math.atan2(b[1]-a[1],b[0]-a[0])
                    block("SilverPanel",p,.18,.62,4.3,h+.38,yaw)
            if style in ("ribbon","hotel"):
                for level in (h*.5,h-.22):
                    city.facade_panel(m,("CampusDetails","Teak"),a,b,.015,.985,level,level+.32,.34)
            if ident in (89898294,89897992,68907576):
                city.facade_panel(m,("CampusDetails","AmberLED"),a,b,.015,.985,h-.38,h-.25,.21)
        center=tuple(statistics.mean(p[j] for p in ring) for j in (0,1))
        rand=random.Random(ident)
        for j in range(3):
            p=(center[0]+j*3.3-3.3,center[1]+4)
            block("Slate",p,2.45,3.8,h+.1,h+2+rand.random())
            for k in range(5):
                block("SilverPanel",(p[0],p[1]+(k-2)*.6),2.51,.11,h+2.62,h+2.78)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    data=city.load_map()["ways"]
    ways={i:p for i,t,p in data if "highway" in t}
    upper_facades(data)
    central_median(ways[117502894],ways[563754491])
    walk=geometry(ways)
    outbound,back=ways[117502894],ways[563754491]
    route=outbound+exit_arc(ways[528672535],outbound[-1],back[0])[1:]+back[1:]+exit_arc(ways[824563426],back[-1],outbound[0])[1:]
    if "--outer-xml" in sys.argv:
        root=ET.parse(sys.argv[sys.argv.index("--outer-xml")+1]).getroot()
        nodes={n.get("id"):city.source_xy(float(n.get("lat")),float(n.get("lon"))) for n in root.iter("node")}
        outer=[]
        for el in root.iter("way"):
            tags={t.get("k"):t.get("v") for t in el.findall("tag")}
            if not tags.get("building") or tags["building"] in {"construction","roof","shed"}: continue
            pts=[nodes[n.get("ref")] for n in el.findall("nd")]
            if len(pts)<4 or pts[0]!=pts[-1]: continue
            ring=pts[:-1]
            center=[sum(p[j] for p in ring)/len(ring) for j in (0,1)]
            if 1250<math.hypot(*center)<=1800 and abs(city.signed_area(ring))>100:
                outer.append([int(el.get("id")), {k:v for k,v in tags.items() if k in city.TAGS},ring])
        OUTER.write_bytes(gzip.compress(json.dumps(outer,separators=(",",":")).encode(),mtime=0))
    city.RADIUS=1800
    outer=json.loads(gzip.decompress(OUTER.read_bytes()))
    for ident,tags,ring in outer: city.building(m,ident,tags,ring)
    m.export_objects()
    bpy.ops.export_scene.gltf(filepath=str(OUT/"streetscape.glb"),export_format="GLB",export_yup=True,
                              export_meshopt_compression_enable=True)
    (city.ROOT/"src/experience/mindspace/circulation.json").write_text(json.dumps({"walk":walk,"traffic":[[x,-y] for x,y in route],"lamps":lamps},separators=(",",":")))
    print("Additional mapped footprints:",len(outer),"street lamps:",len(lamps))


main()
