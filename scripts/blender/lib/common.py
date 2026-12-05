# Shared helpers for the 3D build (moved from spike_build.py). Runs inside Blender with MPFB enabled.
import bpy, math, mathutils.kdtree
from mathutils import Vector
from bl_ext.blender_org.mpfb.services import HumanService as H, TargetService as T, LocationService as L

# Morph states: (height macro, weight macro). Each morph target = state − base. Names are the glTF target names.
STATES = {"base": (0.5, 0.5), "height_down": (0.0, 0.5), "height_up": (1.0, 0.5), "weight_down": (0.5, 0.0), "weight_up": (0.5, 1.0)}
MORPHS = [k for k in STATES if k != "base"]
ARM = ("shoulder01", "upperarm", "lowerarm", "wrist", "finger", "metacarpal")
PROXIES = [("Eyes", "eyes/low-poly/low-poly.mhclo"), ("Eyebrows", "eyebrows/eyebrow001/eyebrow001.mhclo"),
           ("Eyelashes", "eyelashes/eyelashes01/eyelashes01.mhclo"), ("Hair", "hair/short02/short02.mhclo")]
SKIN = ("skins", "young_asian_male", "young_lightskinned_male_diffuse3.png")


def _n(x, y, z): return Vector((x, y, z)).normalized()


def mpfb_data():
    return L.get_user_data()


def macro(h, w):
    d = T.get_default_macro_info_dict()
    d.update(gender=1.0, age=0.5, muscle=0.5, weight=w, height=h, proportions=0.5)
    d["race"] = {"asian": 1.0, "caucasian": 0.0, "african": 0.0}
    return d


def scene(name="Build3D"):
    """Empty scene for the build. Headless (-b) has no window: reuse the context scene."""
    wm = bpy.context.window_manager
    if wm.windows:
        sc = bpy.data.scenes.get(name) or bpy.data.scenes.new(name)
        wm.windows[0].scene = sc
    else:
        sc = bpy.context.scene
    for o in list(sc.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    return sc


def coords(o):
    """Evaluated vertex positions with modifiers (mask/armature) off: shape keys only."""
    saved = [m.show_viewport for m in o.modifiers]
    for m in o.modifiers: m.show_viewport = False
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh()
    out = [v.co.copy() for v in me.vertices]
    e.to_mesh_clear()
    for m, s in zip(o.modifiers, saved): m.show_viewport = s
    return out


def vertex_normals(polys, P):
    me = bpy.data.meshes.new("_normals"); me.from_pydata(P, [], polys)
    out = [v.normal.copy() for v in me.vertices]
    bpy.data.meshes.remove(me)
    return out


def joints(body_obj, pos):
    """Mean position of each joint-* helper vertex group for one state."""
    idx = {g.index: g.name[6:] for g in body_obj.vertex_groups if g.name.startswith("joint-")}
    acc = {}
    for v in body_obj.data.vertices:
        for g in v.groups:
            if g.group in idx and g.weight > 0.5:
                a = acc.setdefault(idx[g.group], [Vector(), 0]); a[0] += pos[v.index]; a[1] += 1
    return {k: s / n for k, (s, n) in acc.items()}


def arm_side(bone):
    if not bone or not bone.startswith(ARM): return None
    return bone[-1].lower()  # .L / .R suffix


def dominant_bones(o):
    names = {g.index: g.name for g in o.vertex_groups}
    bone = {}
    for v in o.data.vertices:
        best = max((g for g in v.groups if "." in names[g.group] or names[g.group].startswith(("spine", "neck", "head", "root"))),
                   key=lambda g: g.weight, default=None)
        bone[v.index] = names[best.group] if best else None
    return bone


def mesh_components(me):
    """Connected-component id per vertex."""
    parent = list(range(len(me.vertices)))
    def find(x):
        while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for e in me.edges:
        a, b = find(e.vertices[0]), find(e.vertices[1])
        if a != b: parent[a] = b
    return [find(i) for i in range(len(me.vertices))]


def submesh(name, src_obj, face_ids, pos_by_state):
    """New object from a subset of faces; shape keys from per-state positions. Keeps UVs of src."""
    src = src_obj.data
    used = sorted({vi for f in face_ids for vi in src.polygons[f].vertices})
    remap = {v: i for i, v in enumerate(used)}
    me = bpy.data.meshes.new(name)
    me.from_pydata([pos_by_state["base"][v] for v in used], [], [[remap[v] for v in src.polygons[f].vertices] for f in face_ids])
    if src.uv_layers:
        uv = me.uv_layers.new(name="UVMap"); suv = src.uv_layers.active.data
        k = 0
        for f in face_ids:
            for li in src.polygons[f].loop_indices:
                uv.data[k].uv = suv[li].uv; k += 1
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    ob.shape_key_add(name="Basis")
    for st in MORPHS:
        kb = ob.shape_key_add(name=st)
        for i, v in enumerate(used): kb.data[i].co = pos_by_state[st][v]
    for p in me.polygons: p.use_smooth = True
    return ob


def garment_object(name, faces, G):
    me = bpy.data.meshes.new(name); me.from_pydata(G["base"], [], faces)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    ob.shape_key_add(name="Basis")
    for st in MORPHS:
        kb = ob.shape_key_add(name=st)
        for i, c in enumerate(G[st]): kb.data[i].co = c
    for p in me.polygons: p.use_smooth = True
    me.uv_layers.new(name="UVMap")
    return ob


def kdtree(points):
    kd = mathutils.kdtree.KDTree(len(points))
    for i, p in enumerate(points): kd.insert(p, i)
    kd.balance()
    return kd


def hull_perimeter(pts2d):
    """Perimeter of the 2D convex hull (monotone chain) — waist girth for pattern scale compensation."""
    pts = sorted(set(pts2d))
    if len(pts) < 3: return 0.0
    def cross(o, a, b): return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0])
    lower, upper = [], []
    for p in pts:
        while len(lower) >= 2 and cross(lower[-2], lower[-1], p) <= 0: lower.pop()
        lower.append(p)
    for p in reversed(pts):
        while len(upper) >= 2 and cross(upper[-2], upper[-1], p) <= 0: upper.pop()
        upper.append(p)
    hull = lower[:-1] + upper[:-1]
    return sum(math.dist(hull[i], hull[(i + 1) % len(hull)]) for i in range(len(hull)))


# Strongest influence the app applies per morph (src/features/avatar3d/morph.ts WEIGHT_UP_MAX = 2).
EXTRAP = {"weight_up": 2.0}


def extrapolate(pos, k):
    """Positions of state k pushed to its EXTRAP influence: base + f·(k − base)."""
    f = EXTRAP.get(k, 1.0)
    if f == 1.0: return pos[k]
    return [b + (p - b) * f for b, p in zip(pos["base"], pos[k])]
