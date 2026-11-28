# Phase 2 spike: build a morphable MPFB body + two garments and export .glb files.
# Run inside Blender (MPFB + MakeHuman system asset pack installed):
#   exec(open(r"<repo>/scripts/blender/spike_build.py").read(), {"REPO": r"<repo>"})
# or: blender -b --python scripts/blender/spike_build.py -- <repo>
#
# Morph targets (same names on every mesh): height_up, height_down, weight_up, weight_down.
# Each target = (MPFB human at macro extreme) - (base human). Garments are cut from the body surface
# by dominant bone weight and offset along normals, recomputed per state, so they follow every morph.
import bpy, bmesh, os, sys, json, math, mathutils.kdtree
from mathutils import Vector

REPO = globals().get("REPO") or (sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else os.getcwd())
OUT = os.path.join(REPO, "public", "3d")
from bl_ext.blender_org.mpfb.services import HumanService as H, TargetService as T, LocationService as L

STATES = {"base": (0.5, 0.5), "height_down": (0.0, 0.5), "height_up": (1.0, 0.5), "weight_down": (0.5, 0.0), "weight_up": (0.5, 1.0)}
PROXIES = [("Eyes", "eyes/low-poly/low-poly.mhclo"), ("Eyebrows", "eyebrows/eyebrow001/eyebrow001.mhclo"),
           ("Eyelashes", "eyelashes/eyelashes01/eyelashes01.mhclo"), ("Hair", "hair/short02/short02.mhclo")]
# Shoes = MakeHuman system-asset shoes (CC0), refit by MPFB on every morph state like the eyes/hair. The meshes include a
# sock tube, so faces are split by height into sole / upper / sock (only the upper takes the DB colour in the app).
SHOES = {
    "sneaker": dict(src="shoes05", sole_h=0.022, sole_hex="F2F0EA"),  # white sneaker → canvas/running styles
    "derby": dict(src="shoes01", sole_h=0.012, sole_hex="2B2420"),    # brown lace-up → dress styles
}
ARM = ("shoulder01", "upperarm", "lowerarm", "wrist", "finger", "metacarpal")

def _n(x, y, z): return Vector((x, y, z)).normalized()

class Plane:
    """Keep side: dot(p - point, normal) <= 0. `side` ('l'/'r') = applies only to arm vertices of that side."""
    def __init__(self, name, point, normal, side=None): self.name, self.pt, self.n, self.side = name, point, normal, side
    def sd(self, p): return (p - self.pt).dot(self.n)
    def snap(self, p): return p - self.n * self.sd(p)

class NeckHole:
    """Neck opening = inside a vertical elliptic cylinder AND above a plane tilted low at the front, high at the back.
    The tilted plane shapes front/back (a cylinder alone left a V at the back of the neck, spike v3); the cylinder
    bounds the sides (a plane alone grazes the sloped shoulders, spike v1)."""
    side = None
    def __init__(self, name, cx, cy, rx, ry, plane_pt, plane_n):
        self.name, self.c, self.rx, self.ry, self.pt, self.n = name, (cx, cy), rx, ry, plane_pt, plane_n
    def _e(self, p): return math.hypot((p.x - self.c[0]) / self.rx, (p.y - self.c[1]) / self.ry)
    def sd(self, p):  # min() of two distances stays continuous → smooth contour cut
        return min((1 - self._e(p)) * min(self.rx, self.ry), (p - self.pt).dot(self.n))
    def snap(self, p):
        e = self._e(p)
        if e < 1e-6: return p
        return Vector((self.c[0] + (p.x - self.c[0]) / e, self.c[1] + (p.y - self.c[1]) / e, p.z))

def tee_cuts(J):
    nk = J["neck"]
    cuts = [Plane("hem", Vector((0, 0, J["pelvis"].z - 0.02)), _n(0, 0, -1)),
            # MPFB base male neck (incl. trapezius slope) spans x ±0.099, y −0.122..0.022 around joint-neck (y −0.007).
            # Plane rises 0.45 m per m towards the back: front neckline ≈ joint −4.7 cm, back ≈ joint +1.2 cm.
            NeckHole("neck", nk.x, nk.y - 0.035, 0.105, 0.09,
                     Vector((nk.x, nk.y, nk.z - 0.005)), _n(0, -0.45, 1)),
            Plane("head", Vector((0, 0, nk.z + 0.04)), _n(0, 0, 1))]  # drops the head; the cylinder already holds the neck
    for s in ("l", "r"):
        sh, el = J[f"{s}-shoulder"], J[f"{s}-elbow"]
        cuts.append(Plane(f"sleeve-{s}", sh.lerp(el, 0.45), (el - sh).normalized(), s))
    return cuts

def pants_cuts(J):
    return [Plane("waist", Vector((0, 0, J["pelvis"].z + 0.07)), _n(0, 0, 1)),
            Plane("ankle", Vector((0, 0, (J["l-ankle"].z + J["r-ankle"].z) / 2 + 0.03)), _n(0, 0, -1))]

GARMENTS = {
    # Built inner layer first. cuts(J) → cut list; offset (m) from skin; outward-only smoothing passes; drop arm
    # vertices entirely; min_skin = minimum distance from the skin; over = garment it is worn over and the gap kept
    # above that garment's surface (spike v1: the tee dipped under the pants at the buttocks).
    "pants": dict(cuts=pants_cuts, offset=0.008, smooth=20, no_arms=True, min_skin=0.009, over=None, bridge=0.05, over_socks=True),
    "tee": dict(cuts=tee_cuts, offset=0.012, smooth=20, no_arms=False, min_skin=0.014, over=("pants", 0.010), bridge=0.04),
    # same pants with a straight leg (fit step after the shell); the tee is fitted over the skinny pants, which share
    # the waist/hip region, so it fits over both
    "pants_straight": dict(cuts=pants_cuts, offset=0.008, smooth=20, no_arms=True, min_skin=0.009, over=None, bridge=0.05, over_socks=True,
                           fit="straight"),
}

def smooth_points(G, faces, passes, only):
    """Plain laplacian smoothing of the garment points in `only` (boundary fixed). Restricted to the fitted lower leg:
    smoothing the whole garment shrank the thighs into the skin (spike v6)."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in G]
    for f in faces:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    sel = [vs[i] for i in only]
    for _ in range(passes):
        new = {v: v.co.lerp(sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges), 0.5)
               for v in sel if v.link_edges and not v.is_boundary}
        for v, c in new.items(): v.co = c
    out = [v.co.copy() for v in vs]; bm.free()
    return out

def fit_legs(G, J, fit, ease=0.006, bins=24):
    """Leg fit: from the knee down every leg cross-section is at least as wide as the pants at the knee (per angle
    around the leg axis), blending in from mid-thigh. Radial push only (z kept), so the cut hem stays level.
    'straight' = knee width to the hem. Computed per morph state from that state's joints, so it follows the body."""
    out = list(G); moved = set()
    for s in ("l", "r"):
        hip, knee, ank = J[f"{s}-upper-leg"], J[f"{s}-knee"], J[f"{s}-ankle"]
        right_side = knee.x > 0
        top = knee.z + 0.5 * (hip.z - knee.z)  # blend starts at mid-thigh
        def axis(z):
            if z >= knee.z: return knee.lerp(hip, min(1.0, (z - knee.z) / (hip.z - knee.z)))
            return knee.lerp(ank, min(1.2, (knee.z - z) / (knee.z - ank.z)))
        def polar(p):
            c = axis(p.z); r = Vector((p.x - c.x, p.y - c.y, 0.0))
            return c, r, (math.atan2(r.y, r.x) + math.pi) / (2 * math.pi) * bins
        idx = [i for i, p in enumerate(G) if (p.x > 0) == right_side and p.z < top]
        ring = [0.0] * bins
        for i in idx:
            if abs(G[i].z - knee.z) < 0.04:
                _c, r, a = polar(G[i]); b = int(a) % bins; ring[b] = max(ring[b], r.length)
        for _ in range(bins):  # fill empty bins from neighbours
            ring = [x if x else max(ring[(b - 1) % bins], ring[(b + 1) % bins]) for b, x in enumerate(ring)]
        for i in idx:
            p = G[i]; c, r, a = polar(p)
            b0 = int(math.floor(a)) % bins; f = a - math.floor(a)
            want = ring[b0] * (1 - f) + ring[(b0 + 1) % bins] * f + ease
            w = 1.0 if p.z <= knee.z else max(0.0, 1 - (p.z - knee.z) / (top - knee.z))
            w = w * w * (3 - 2 * w)
            L = r.length
            need = L + max(0.0, want - L) * w
            if need > L and L > 1e-6: out[i] = Vector((c.x, c.y, p.z)) + r.normalized() * need
            if w > 0: moved.add(i)
    return out, moved

def shoe_delete_verts():
    """Union of the `delete_verts` ranges ("a - b c …") in every shoe's .mhclo (base-mesh vertex indices)."""
    out = set()
    for cfg in SHOES.values():
        path = os.path.join(L.get_user_data(), "clothes", cfg["src"], cfg["src"] + ".mhclo")
        lines = open(path, encoding="utf-8").read().splitlines()
        i = next(n for n, l in enumerate(lines) if l.strip() == "delete_verts") + 1
        toks = []
        while i < len(lines) and lines[i].strip() and not lines[i].strip()[0].isalpha():
            toks += lines[i].split(); i += 1
        j = 0
        while j < len(toks):
            if j + 2 < len(toks) and toks[j + 1] == "-": out.update(range(int(toks[j]), int(toks[j + 2]) + 1)); j += 3
            else: out.add(int(toks[j])); j += 1
    return out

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
        for key, cfg in SHOES.items():
            prox["shoe:" + key] = H.add_mhclo_asset(os.path.join(data, "clothes", cfg["src"], cfg["src"] + ".mhclo"), body,
                                                    asset_type="Clothes", set_up_rigging=False, subdiv_levels=0)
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
            t = s[lo] / (s[lo] - s[hi])
            # a crossing right next to a kept vertex would duplicate it and leave a sliver face (spike v4: slit at the
            # back of the hem) → reuse the vertex instead
            if t < 0.08 and s[lo] <= 0: pid[k] = vert(lo)
            elif t > 0.92 and s[hi] <= 0: pid[k] = vert(hi)
            else: pid[k] = len(points); points.append((lo, hi, t))
        return pid[k]
    for poly in polys:
        if not all(v in cand for v in poly): continue
        if all(s[v] > 0 for v in poly): continue
        out = []
        for i, a in enumerate(poly):
            b = poly[(i + 1) % len(poly)]
            if s[a] <= 0: out.append(vert(a))
            if (s[a] <= 0) != (s[b] <= 0): out.append(cross(a, b))
        out = [x for i, x in enumerate(out) if x != out[i - 1]]  # merged crossings can repeat a vertex
        if len(out) >= 3 and len(set(out)) == len(out): faces.append(out)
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

def shell(P, faces, offset, passes, body_n, lo, bridge=0.0):
    """Garment surface for one state. P = skin positions of the garment points, body_n = skin normals,
    lo = per-point minimum distance from the skin (incl. the layer below). Returns (positions, distance per point).
    Steps: offset → bridge hollows (gluteal cleft, spine groove; spike v3 sank into them) → smooth → clamp to lo."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in P]
    for f in faces:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bm.verts.ensure_lookup_table(); bm.normal_update()
    kd = mathutils.kdtree.KDTree(len(P))
    for i, p in enumerate(P): kd.insert(p, i)
    kd.balance()
    # cloth direction = skin normal averaged over 4 cm (same-facing skin only). Inside a hollow the local normals tilt
    # towards each other; the averaged one points straight out, so lifting along it doesn't push cloth sideways.
    raw_n, body_n = body_n, []
    for i, p in enumerate(P):
        acc = Vector()
        for _q, j, _d in kd.find_range(p, 0.04):
            if raw_n[j].dot(raw_n[i]) > 0.3: acc += raw_n[j]
        body_n.append(acc.normalized() if acc.length > 1e-6 else raw_n[i])
    for i, v in enumerate(vs): v.co += body_n[i] * offset
    if bridge:
        # cloth spans hollows: each point must sit at least as high (along its cloth direction) as any same-facing skin
        # point within `bridge` metres, plus that point's clearance. Convex areas are unaffected (neighbours fall
        # away); the other leg/arm faces the opposite way and is ignored. (spike v3: cloth sank into the cleft —
        # outward-only smoothing alone stalls in a shallow crease)
        need = list(lo)  # read neighbours from lo only — reading updated values cascades (+11 cm)
        for i, p in enumerate(P):
            n = body_n[i]
            for q, j, _d in kd.find_range(p, bridge):
                if raw_n[j].dot(n) > 0.3: need[i] = max(need[i], (q - p).dot(n) + lo[j])
        for i, v in enumerate(vs):
            d = (v.co - P[i]).dot(body_n[i])
            if d < need[i]: v.co += body_n[i] * (need[i] - d)
    # plain laplacian smoothing (both ways) evens out the bridge's small ridges; the final clamp below restores skin
    # clearance and the layer order only — not the bridge — so a filled hollow stays filled but ridges can settle
    for _ in range(passes):
        new = {}
        for v in vs:
            if v.is_boundary or not v.link_edges: continue
            avg = sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges)
            new[v] = v.co.lerp(avg, 0.5)
        for v, c in new.items(): v.co = c
    # edges (hem, sleeve ends, neckline) are skipped above; even them out along the edge loop, outward only — the
    # hem point over the top of the gluteal cleft sat 8 mm deeper than its neighbours (notch at the back, spike v4)
    idx = {v: i for i, v in enumerate(vs)}
    ring = {v: [e.other_vert(v) for e in v.link_edges if e.is_boundary] for v in vs if v.is_boundary}
    for _ in range(passes):
        new = {}
        for v, ns in ring.items():
            if len(ns) != 2: continue
            delta = ((ns[0].co + ns[1].co) / 2 - v.co) * 0.5
            n = body_n[idx[v]]; inward = delta.dot(n)
            if inward < 0: delta -= n * inward
            new[v] = v.co + delta
        for v, c in new.items(): v.co = c
    dist = []
    for i, v in enumerate(vs):
        n = body_n[i]; d = (v.co - P[i]).dot(n)
        if d < lo[i]: v.co += n * (lo[i] - d); d = lo[i]
        dist.append(d)
    out = [v.co.copy() for v in vs]
    bm.free()
    return out, dist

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
    # MakeHuman shoes don't fit around the foot: their .mhclo lists body vertices to delete (feet/ankles). Split those
    # faces into a separate "feet" mesh; the web app hides it while shoes are worn (spike v7: toes poked 3 cm through).
    covered = shoe_delete_verts()
    feet_faces = [f for f in body_faces if any(v in covered for v in base_body.data.polygons[f].vertices)]
    fs = set(feet_faces)
    body = submesh("body", base_body, [f for f in body_faces if f not in fs], pos)
    feet = submesh("feet", base_body, feet_faces, pos)
    skin = os.path.join(L.get_user_data(), "skins", "young_asian_male", "young_lightskinned_male_diffuse3.png")
    skin_mat = simple_material("skin", skin)
    body.data.materials.append(skin_mat); feet.data.materials.append(skin_mat)
    parts = [body, feet]
    for typ, _ in PROXIES:
        src = st["base"][1][typ]
        ppos = {k: coords(v[1][typ]) for k, v in st.items()}
        o = submesh(typ.lower(), src, [p.index for p in src.data.polygons], ppos)
        o.data.materials.append(simple_material(typ.lower(), proxy_texture(src), alpha=typ != "Eyes"))
        parts.append(o)
    meta["files"]["body"] = export(parts, os.path.join(OUT, "body.glb"))

    # shoes: same morph targets; faces split into <key>_sole / <key>_upper / <key>_sock material slots (the web app
    # finds them by suffix). Tone/normal textures for the upper are built by scripts/build-material-textures.ts.
    ankle_z = sum(J0[f"{s}-ankle"].z for s in ("l", "r")) / 2 if (J0 := joints(base_body, pos["base"])) else 0
    meta["shoes"] = {}
    sock_pts = {}
    for key, cfg in SHOES.items():
        src = st["base"][1]["shoe:" + key]
        spos = {k: coords(v[1]["shoe:" + key]) for k, v in st.items()}
        o = submesh(key, src, [p.index for p in src.data.polygons], spos)
        mats = {}
        for part in ("sole", "upper", "sock"):
            m = bpy.data.materials.new(f"{key}_{part}"); o.data.materials.append(m); mats[part] = len(o.data.materials) - 1
        # sock = the separate tube piece(s) that reach above the ankle; sole = faces within sole_h of the shoe's local
        # underside (2 cm in plan), so the toe spring and heel don't make a jagged sole line (spike v7)
        comp = mesh_components(o.data)
        sock_ids = {c for c in set(comp) if max(o.data.vertices[v].co.z for v in range(len(comp)) if comp[v] == c) > ankle_z + 0.05}
        flat = mathutils.kdtree.KDTree(len(o.data.vertices))
        for v in o.data.vertices:
            if comp[v.index] not in sock_ids: flat.insert(Vector((v.co.x, v.co.y, 0)), v.index)
        flat.balance()
        for p in o.data.polygons:
            if comp[p.vertices[0]] in sock_ids: p.material_index = mats["sock"]; continue
            c = p.center
            bottom = min(o.data.vertices[j].co.z for _q, j, _d in flat.find_range(Vector((c.x, c.y, 0)), 0.02))
            p.material_index = mats["sole"] if c.z - bottom < cfg["sole_h"] else mats["upper"]
        meta["files"]["shoe_" + key] = export([o], os.path.join(OUT, "shoes", key + ".glb"))
        # sock surface per state, for the pants to stay outside of (spike v7: sock poked 7 mm through skinny pants)
        # (submesh keeps every vertex in order here, so o's vertex ids == the proxy's)
        sock_verts = [v for v in range(len(comp)) if comp[v] in sock_ids]
        for k in st:
            sock_pts.setdefault(k, []).extend(spos[k][v] for v in sock_verts)
        # paths relative to MPFB's user data folder (no machine-specific absolute paths in the repo)
        rel = f"clothes/{cfg['src']}/{cfg['src']}"
        has_normal = os.path.exists(os.path.join(L.get_user_data(), rel + "_normal.png"))
        meta["shoes"][key] = {"sole_hex": "#" + cfg["sole_hex"], "diffuse": rel + "_diffuse.png",
                              "normal": rel + "_normal.png" if has_normal else None}

    # garments
    rig = H.add_builtin_rig(base_body, "default", import_weights=True)  # only for bone weights used to cut regions
    bones = dominant_bones(base_body)
    if rig: rig.hide_viewport = rig.hide_render = True
    J = {k: joints(base_body, pos[k]) for k in st}
    polys = [list(p.vertices) for p in base_body.data.polygons]
    BN = {k: vertex_normals(polys, pos[k]) for k in st}
    layer_dist = {}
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
        G = {}
        for k in st:
            lo = [cfg["min_skin"]] * len(points)
            if cfg["over"]:  # stay outside the lower layer: its distance from the skin + a gap
                under, gap = cfg["over"]; ud = layer_dist[under][k]
                for i, (a, b, t) in enumerate(points):
                    da, db = ud.get(a), ud.get(b)
                    if da is not None or db is not None:  # over the lower layer, incl. its cut edge
                        lo[i] = max(lo[i], max(x for x in (da, db) if x is not None) + gap)
            if cfg.get("over_socks") and sock_pts.get(k):  # legs stay 4 mm outside the shoes' sock tube
                kd = mathutils.kdtree.KDTree(len(sock_pts[k]))
                for j, q in enumerate(sock_pts[k]): kd.insert(q, j)
                kd.balance()
                for i, p in enumerate(P[k]):
                    for q, _j, _d in kd.find_range(p, 0.03):
                        lo[i] = max(lo[i], (q - p).dot(N[k][i]) + 0.004)
            G[k], dist = shell(P[k], faces, cfg["offset"], cfg["smooth"], N[k], lo, cfg["bridge"])
            if cfg.get("fit"):  # fit → smooth out the radial push's ripples → fit again so smoothing can't narrow it
                fitted, moved = fit_legs(G[k], J[k], cfg["fit"])
                G[k] = fit_legs(smooth_points(fitted, faces, 8, moved), J[k], cfg["fit"])[0]
                for i in moved:  # smoothing pulled the convex knee front back into the skin (spike v6) → re-clamp
                    d = (G[k][i] - P[k][i]).dot(N[k][i])
                    if d < cfg["min_skin"]: G[k][i] = G[k][i] + N[k][i] * (cfg["min_skin"] - d)
            # distance per body vertex for layers worn over this one; cut-edge points count for both edge ends
            # (spike v5: the pants waistband is all cut points, so the tee above it got no clearance and the band
            # poked through at the hips by up to 4 mm)
            ld = {}
            for (a, b, t), d in zip(points, dist):
                for v in {a, b}: ld[v] = max(ld.get(v, 0.0), d)
            layer_dist.setdefault(g, {})[k] = ld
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
