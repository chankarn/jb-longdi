# Phase 2 spike: build a morphable MPFB body + two garments and export .glb files.
# Run inside Blender (MPFB + MakeHuman system asset pack installed):
#   exec(open(r"<repo>/scripts/blender/spike_build.py").read(), {"REPO": r"<repo>"})
# or: blender -b --python scripts/blender/spike_build.py -- <repo>
#
# Morph targets (same names on every mesh): height_up, height_down, weight_up, weight_down.
# Each target = (MPFB human at macro extreme) - (base human). Garments are cut from the body surface
# by dominant bone weight and offset along normals, recomputed per state, so they follow every morph.
import bpy, bmesh, os, sys, json, math
from mathutils import Vector

REPO = globals().get("REPO") or (sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.getcwd())
OUT = os.path.join(REPO, "public", "3d")
from bl_ext.blender_org.mpfb.services import HumanService as H, TargetService as T, LocationService as L

STATES = {"base": (0.5, 0.5), "height_down": (0.0, 0.5), "height_up": (1.0, 0.5), "weight_down": (0.5, 0.0), "weight_up": (0.5, 1.0)}
PROXIES = [("Eyes", "eyes/low-poly/low-poly.mhclo"), ("Eyebrows", "eyebrows/eyebrow001/eyebrow001.mhclo"),
           ("Eyelashes", "eyelashes/eyelashes01/eyelashes01.mhclo"), ("Hair", "hair/short02/short02.mhclo")]
ARM = ("shoulder01", "upperarm", "lowerarm", "wrist", "finger", "metacarpal")

def _n(x, y, z): return Vector((x, y, z)).normalized()

class Plane:
    """Keep side: dot(p - point, normal) <= 0. `side` ('l'/'r') = applies only to arm vertices of that side."""
    def __init__(self, name, point, normal, side=None): self.name, self.pt, self.n, self.side = name, point, normal, side
    def sd(self, p): return (p - self.pt).dot(self.n)
    def snap(self, p): return p - self.n * self.sd(p)

class NeckHole:
    """Vertical elliptic cylinder around the neck: removes what is inside it above z_min. A plane would cut the
    shoulder slope at a grazing angle (spike v1: flaps at the collar); a cylinder meets it like a real neckline."""
    side = None
    def __init__(self, name, cx, cy, rx, ry, z_min): self.name, self.c, self.rx, self.ry, self.z_min = name, (cx, cy), rx, ry, z_min
    def _e(self, p): return math.hypot((p.x - self.c[0]) / self.rx, (p.y - self.c[1]) / self.ry)
    def sd(self, p):  # inside the ellipse AND above z_min; min() keeps it continuous so the contour cut is smooth
        return min((1 - self._e(p)) * min(self.rx, self.ry), p.z - self.z_min)
    def snap(self, p):
        e = self._e(p)
        if e < 1e-6: return p
        return Vector((self.c[0] + (p.x - self.c[0]) / e, self.c[1] + (p.y - self.c[1]) / e, p.z))

def tee_cuts(J):
    nk = J["neck"]
    cuts = [Plane("hem", Vector((0, 0, J["pelvis"].z - 0.02)), _n(0, 0, -1)),
            # MPFB base male neck (incl. trapezius slope) spans x ±0.099, y −0.122..0.022 around joint-neck (y −0.007):
            # centre 4.3 cm forward of the joint, wide enough to contain the whole neck → hole meets shoulders, front scoops
            NeckHole("neck", nk.x, nk.y - 0.043, 0.105, 0.075, nk.z - 0.025),
            Plane("head", Vector((0, 0, nk.z + 0.04)), _n(0, 0, 1))]  # drops the head; the cylinder already holds the neck
    for s in ("l", "r"):
        sh, el = J[f"{s}-shoulder"], J[f"{s}-elbow"]
        cuts.append(Plane(f"sleeve-{s}", sh.lerp(el, 0.45), (el - sh).normalized(), s))
    return cuts

def pants_cuts(J):
    return [Plane("waist", Vector((0, 0, J["pelvis"].z + 0.07)), _n(0, 0, 1)),
            Plane("ankle", Vector((0, 0, (J["l-ankle"].z + J["r-ankle"].z) / 2 + 0.03)), _n(0, 0, -1))]

GARMENTS = {
    # cuts(J) → cut list; offset (m) from skin; laplacian smoothing passes; drop arm vertices entirely;
    # clearance (min, max) from the skin along the body normal, enforced per state after smoothing — keeps layers
    # in order (spike v1: smoothing pulled the tee in over the buttocks and the pants showed through).
    "tee": dict(cuts=tee_cuts, offset=0.014, smooth=6, no_arms=False, clearance=(0.018, None)),
    "pants": dict(cuts=pants_cuts, offset=0.008, smooth=4, no_arms=True, clearance=(0.006, 0.013)),
}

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

def arm_side(bone, J):
    if not bone or not bone.startswith(ARM): return None
    return bone[-1].lower()  # .L / .R suffix

def side_map(J):
    """MakeHuman 'l' joints vs bone suffix .L — map by x sign so both agree."""
    return {"l": "l", "r": "r"} if J["l-shoulder"].x > 0 else {"l": "r", "r": "l"}

def macro(h, w):
    d = T.get_default_macro_info_dict()
    d.update(gender=1.0, age=0.5, muscle=0.5, weight=w, height=h, proportions=0.5)
    d["race"] = {"asian": 1.0, "caucasian": 0.0, "african": 0.0}
    return d

def scene():
    sc = bpy.data.scenes.get("Spike3D") or bpy.data.scenes.new("Spike3D")
    bpy.context.window_manager.windows[0].scene = sc if bpy.context.window_manager.windows else None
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

def build_states():
    data = L.get_user_data()
    res = {}
    for name, (h, w) in STATES.items():
        body = H.create_human(macro_detail_dict=macro(h, w)); body.name = "S_" + name
        prox = {}
        for typ, rel in PROXIES:
            o = H.add_mhclo_asset(os.path.join(data, rel), body, asset_type=typ, set_up_rigging=False, subdiv_levels=0)
            prox[typ] = o
        res[name] = (body, prox)
    return res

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
    for st in STATES:
        if st == "base": continue
        kb = ob.shape_key_add(name=st)
        for i, v in enumerate(used): kb.data[i].co = pos_by_state[st][v]
    for p in me.polygons: p.use_smooth = True
    return ob

def dominant_bones(o):
    names = {g.index: g.name for g in o.vertex_groups}
    bone = {}
    for v in o.data.vertices:
        best = max((g for g in v.groups if "." in names[g.group] or names[g.group].startswith(("spine", "neck", "head", "root"))),
                   key=lambda g: g.weight, default=None)
        bone[v.index] = names[best.group] if best else None
    return bone

def contour_cut(polys, cand, s):
    """Clip body faces to the region s <= 0 along the exact zero contour (not along face edges, which left
    saw-teeth in spike v1–v3). Returns points as (a, b, t) = lerp(vertex a, vertex b, t) — original vertices have
    a == b — and faces as point-index lists. A crossing is keyed by its edge, so neighbouring faces share it."""
    pid, points, faces = {}, [], []
    def vert(a):
        k = ("v", a)
        if k not in pid: pid[k] = len(points); points.append((a, a, 0.0))
        return pid[k]
    def cross(a, b):
        lo, hi = (a, b) if a < b else (b, a)
        k = ("e", lo, hi)
        if k not in pid:
            t = s[lo] / (s[lo] - s[hi]); pid[k] = len(points); points.append((lo, hi, t))
        return pid[k]
    for poly in polys:
        if not all(v in cand for v in poly): continue
        if all(s[v] > 0 for v in poly): continue
        out = []
        for i, a in enumerate(poly):
            b = poly[(i + 1) % len(poly)]
            if s[a] <= 0: out.append(vert(a))
            if (s[a] <= 0) != (s[b] <= 0): out.append(cross(a, b))
        if len(out) >= 3: faces.append(out)
    # keep only the largest connected piece (drops stray islands, e.g. under the chin)
    parent = list(range(len(points)))
    def find(x):
        while parent[x] != x: parent[x] = parent[parent[x]]; x = parent[x]
        return x
    for f in faces:
        for i in f[1:]: parent[find(i)] = find(f[0])
    size = {}
    for f in faces: r = find(f[0]); size[r] = size.get(r, 0) + 1
    main_root = max(size, key=size.get)
    faces = [f for f in faces if find(f[0]) == main_root]
    used = sorted({i for f in faces for i in f}); remap = {o: n for n, o in enumerate(used)}
    return [points[i] for i in used], [[remap[i] for i in f] for f in faces]

def garment_object(name, faces, G):
    me = bpy.data.meshes.new(name); me.from_pydata(G["base"], [], faces)
    ob = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(ob)
    ob.shape_key_add(name="Basis")
    for st in STATES:
        if st == "base": continue
        kb = ob.shape_key_add(name=st)
        for i, c in enumerate(G[st]): kb.data[i].co = c
    for p in me.polygons: p.use_smooth = True
    me.uv_layers.new(name="UVMap")
    return ob

def shell(P, faces, offset, passes, body_n=None, clearance=(None, None)):
    """Garment surface for one state: offset along normals, laplacian smooth (boundary fixed), then clamp the
    distance from the skin (along the body normal) into `clearance`. P = skin positions of the garment points."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in P]
    for f in faces:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bm.verts.ensure_lookup_table(); bm.normal_update()
    for v in bm.verts: v.co += v.normal * offset
    for _ in range(passes):
        new = {}
        for v in bm.verts:
            if v.is_boundary or not v.link_edges: continue
            avg = sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges)
            new[v] = v.co.lerp(avg, 0.5)
        for v, c in new.items(): v.co = c
    # re-inflate what smoothing shrank: push out again by half the offset
    bm.normal_update()
    for v in bm.verts: v.co += v.normal * offset * 0.5
    lo, hi = clearance
    if body_n is not None:
        for i, v in enumerate(vs):
            n = body_n[i]; d = (v.co - P[i]).dot(n)
            if lo is not None and d < lo: v.co += n * (lo - d)
            elif hi is not None and d > hi: v.co -= n * (d - hi)
    out = [v.co.copy() for v in vs]
    bm.free()
    return out

def world_uv(ob):
    """Box-projected UVs in metres (1 UV unit = 1 m) so fabric tiles at a real-world size. No UI context needed."""
    me = ob.data; uv = me.uv_layers.active.data
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv[li].uv = (c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)

def simple_material(name, img_path, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    if img_path and os.path.exists(img_path):
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(img_path, check_existing=True)
        nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if alpha: nt.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = 0.6
    if alpha: m.blend_method = "HASHED" if hasattr(m, "blend_method") else None
    return m

def proxy_texture(proxy_obj):
    for slot in proxy_obj.material_slots:
        if slot.material and slot.material.node_tree:
            for n in slot.material.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image and "diffuse" in (n.image.name + n.label + n.name).lower():
                    return bpy.path.abspath(n.image.filepath)
            for n in slot.material.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image: return bpy.path.abspath(n.image.filepath)
    return None

def export(objs, path):
    for sc in bpy.data.scenes:  # selection is per view layer: clear it everywhere, not only in this scene
        for vl in sc.view_layers:
            for o in sc.objects:
                try: o.select_set(o in objs and sc == bpy.context.scene, view_layer=vl)
                except RuntimeError: pass
    bpy.context.view_layer.objects.active = objs[0]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    # web size: textures ≤ 1024 px (in memory only, source files untouched), WebP, meshopt-compressed geometry
    for o in objs:
        for slot in o.material_slots:
            if not (slot.material and slot.material.node_tree): continue
            for n in slot.material.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image and max(n.image.size) > 1024:
                    w, h = n.image.size; f = 1024 / max(w, h); n.image.scale(int(w * f), int(h * f))
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=False,
                              export_morph=True, export_morph_normal=True, export_skins=False, export_animations=False,
                              export_materials="EXPORT", export_yup=True,
                              export_image_format="WEBP", export_image_quality=80,
                              export_meshopt_compression_enable=True, export_meshopt_extension="EXT_meshopt_compression")
    return os.path.getsize(path)

def main():
    scene()
    st = build_states()
    base_body = st["base"][0]
    pos = {k: coords(v[0]) for k, v in st.items()}
    meta = {"states": STATES, "heights_m": {}, "files": {}}
    gi = base_body.vertex_groups["body"].index
    in_body = {v.index for v in base_body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)}
    for k in st:
        zs = [pos[k][v].z for v in in_body]; meta["heights_m"][k] = round(max(zs) - min(zs), 4)

    # body (helpers removed) + head proxies
    body_faces = [p.index for p in base_body.data.polygons if all(v in in_body for v in p.vertices)]
    body = submesh("body", base_body, body_faces, pos)
    skin = os.path.join(L.get_user_data(), "skins", "young_asian_male", "young_lightskinned_male_diffuse3.png")
    body.data.materials.append(simple_material("skin", skin))
    parts = [body]
    for typ, _ in PROXIES:
        src = st["base"][1][typ]
        ppos = {k: coords(v[1][typ]) for k, v in st.items()}
        o = submesh(typ.lower(), src, [p.index for p in src.data.polygons], ppos)
        o.data.materials.append(simple_material(typ.lower(), proxy_texture(src), alpha=typ != "Eyes"))
        parts.append(o)
    meta["files"]["body"] = export(parts, os.path.join(OUT, "body.glb"))

    # garments
    rig = H.add_builtin_rig(base_body, "default", import_weights=True)  # only for bone weights used to cut regions
    bones = dominant_bones(base_body)
    if rig: rig.hide_viewport = rig.hide_render = True
    J = {k: joints(base_body, pos[k]) for k in st}
    polys = [list(p.vertices) for p in base_body.data.polygons]
    BN = {k: vertex_normals(polys, pos[k]) for k in st}
    for g, cfg in GARMENTS.items():
        cuts0 = cfg["cuts"](J["base"])
        bx = {v: arm_side(bones.get(v), J["base"]) for v in in_body}
        def applies(c, v, p):  # sleeve cuts apply only to arm vertices on that side
            if c.side is None: return True
            return bx[v] is not None and ((p.x > 0) == (J["base"][f"{c.side}-shoulder"].x > 0))
        cand = {v for v in in_body if not (cfg["no_arms"] and bx[v])}
        s = {v: max([c.sd(pos["base"][v]) for c in cuts0 if applies(c, v, pos["base"][v])] or [-1.0]) for v in cand}
        points, faces = contour_cut(polys, cand, s)
        # same (edge, t) on every state → identical topology, cut edge follows the body as it morphs
        P = {k: [pos[k][a].lerp(pos[k][b], t) for a, b, t in points] for k in st}
        N = {k: [BN[k][a].lerp(BN[k][b], t).normalized() for a, b, t in points] for k in st}
        G = {k: shell(P[k], faces, cfg["offset"], cfg["smooth"], N[k], cfg["clearance"]) for k in st}
        ob = garment_object(g, faces, G)
        world_uv(ob)
        meta["files"][g] = export([ob], os.path.join(OUT, "garments", g + ".glb"))
        meta.setdefault("faces", {})[g] = len(faces)

    # hide the state rigs, keep exported objects visible for preview renders
    for k, (b, prox) in st.items():
        for o in [b, *prox.values()]: o.hide_viewport = o.hide_render = True
    with open(os.path.join(OUT, "spike-meta.json"), "w") as f: json.dump(meta, f, indent=2)
    return meta

result = main()
