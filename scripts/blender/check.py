# Poke-through, floor and height check of the exported files in public/3d (US-36). Imports the .glb files from
# manifest.json into an empty scene (tests what the app loads, not the build scene) and writes docs/phase2/CHECK_3D.md.
# Exit code 1 (headless) when any layer pokes through, a sole leaves the floor, or a blended height drifts > 1 cm.
#   npm run 3d:check
import sys, os, json, math, datetime, bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ARGV = globals().get("ARGV") or (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
REPO = ARGV[ARGV.index("--repo") + 1] if "--repo" in ARGV else os.getcwd()
DIR = os.path.join(REPO, "public", "3d")
REPORT = os.path.join(REPO, "docs", "phase2", "CHECK_3D.md")

# morph mixes: incl. the extrapolated weight_up = 2 the app uses at BMI ≥ 45; height_up 0.66 ≈ 210 cm
MIXES = {
    "base": {},
    "medium": {"weight_up": 1.0},
    "heavy": {"weight_up": 2.0},
    "heavy+short": {"weight_up": 2.0, "height_down": 1.0},
    "heavy+tall": {"weight_up": 2.0, "height_up": 0.66},
    "thin+tall": {"weight_down": 1.0, "height_up": 0.66},
    "thin+short": {"weight_down": 1.0, "height_down": 1.0},
}
REACH, TOL, FLOOR_TOL, HEIGHT_TOL_CM = 0.06, 0.001, 0.002, 1.0


def clear():
    for o in list(bpy.context.scene.objects): bpy.data.objects.remove(o, do_unlink=True)


def load(rel):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(DIR, rel))
    return [o for o in bpy.context.scene.objects if o not in before and o.type == "MESH"]


def set_mix(mix):
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.data.shape_keys:
            for kb in o.data.shape_keys.key_blocks[1:]:
                kb.slider_max = 4; kb.value = mix.get(kb.name, 0.0)


def evaluated(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh()
    verts = [o.matrix_world @ v.co for v in me.vertices]; polys = [list(p.vertices) for p in me.polygons]
    raw = [o.matrix_world.to_3x3() @ v.normal for v in me.vertices]
    # glTF splits vertices along UV/mirror seams; each copy's normal sees only one side (false pokes at the crotch seam
    # x = 0) → average the normals of vertices at the same position, as on the welded mesh the app renders
    acc = {}
    for p, n in zip(verts, raw): acc[(round(p.x, 5), round(p.y, 5), round(p.z, 5))] = acc.get((round(p.x, 5), round(p.y, 5), round(p.z, 5)), n * 0) + n
    normals = [acc[(round(p.x, 5), round(p.y, 5), round(p.z, 5))].normalized() for p in verts]
    mats = [p.material_index for p in me.polygons]
    e.to_mesh_clear()
    return verts, polys, normals, mats


def lift(spec, mix):
    """How far the app raises the avatar for this shoe at a morph mix (manifest `lift`: base + per-morph deltas)."""
    L = spec.get("lift") or {}
    return L.get("base", 0.0) + sum(v * L.get(k, 0.0) for k, v in mix.items())


# camera directions the app allows (US-45 AC1: polar 10°–100° → elevation −10° … 80°, any azimuth)
VIEWS = [Vector((math.sin(math.radians(a)) * math.cos(math.radians(e)), -math.cos(math.radians(a)) * math.cos(math.radians(e)), math.sin(math.radians(e))))
         for a in range(0, 360, 22) for e in (-10, 0, 20, 45, 80)]


def visible(p, scene_tree):
    """True when some allowed camera direction sees p (ray towards the camera hits nothing)."""
    return any(scene_tree.ray_cast(p + d * 0.002, d, 10.0)[0] is None for d in VIEWS)


def pokes(inner, outer, z_range=None, scene_tree=None):
    """Inner vertex pokes through when the outer layer is found behind it (ray along −normal) but not in front of it
    (ray along +normal). Nearest-point tests flag uncovered skin next to a hem or sleeve edge, so rays are used."""
    iv, _, inn, _ = evaluated(inner); ov, op, _, _ = evaluated(outer)
    tree = BVHTree.FromPolygons(ov, op)
    bad, worst, where = 0, 0.0, None
    for p, n in zip(iv, inn):
        if z_range and not (z_range[0] <= p.z <= z_range[1]): continue
        if tree.ray_cast(p + n * 1e-4, n, REACH)[0] is not None: continue  # covered
        back = tree.ray_cast(p, -n, 0.03)
        if back[0] is not None and back[3] > TOL and (scene_tree is None or visible(p, scene_tree)):
            bad += 1
            if back[3] > worst: worst, where = back[3], tuple(round(c, 3) for c in p)
    return bad, round(worst * 1000, 1), where


def inside_head(garment, body, neck_z):
    """Garment points above the neck that sit inside the head / chin (US-47 AC3): a ray straight up from the point
    crosses the body surface an odd number of times AND the point is behind the nearest body face (parity alone
    flagged points 13–18 mm outside the neck: rays grazing edges). Returns (count, worst depth mm, where)."""
    bv, bp, _, _ = evaluated(body); tree = BVHTree.FromPolygons(bv, bp)
    gv = evaluated(garment)[0]
    up = Vector((0, 0, 1))
    bad, worst, where = 0, 0.0, None
    for p in gv:
        if p.z <= neck_z: continue
        hits, q = 0, p.copy()
        while True:
            h = tree.ray_cast(q, up, 1.0)
            if h[0] is None: break
            hits += 1; q = h[0] + up * 1e-5
        loc, n, _, d = tree.find_nearest(p)
        if hits % 2 and loc is not None and (p - loc).dot(n) < 0:
            bad += 1
            if d > worst: worst, where = d, tuple(round(c, 3) for c in p)
    return bad, round(worst * 1000, 1), where


def sole_min_z(o):
    v, polys, _, mats = evaluated(o)
    idx = [i for i, s in enumerate(o.material_slots) if s.material and s.material.name.split(".")[0].endswith("_sole")]
    zs = [v[j].z for p, m in zip(polys, mats) if m in idx for j in p]
    return min(zs) if zs else None


def main():
    man = json.load(open(os.path.join(DIR, "manifest.json"), encoding="utf-8"))
    clear()
    body_parts = {o.name.split(".")[0]: o for o in load(man["body"]["file"])}
    body = body_parts["body"]
    feet = body_parts.get("feet")
    if feet: feet.hide_viewport = True  # hidden in the app while shoes are worn
    shapes, collars = {}, {}
    for k, s in man["shapes"].items():
        if s["kind"] != "shape": continue
        objs = load(s["file"])
        main_obj = next(o for o in objs if not o.name.split(".")[0].endswith("_collar"))
        shapes[k] = (s["slot"], main_obj)
        for o in objs:
            if o is not main_obj: collars[k] = o
    by_slot = lambda slot: {k: o for k, (sl, o) in shapes.items() if sl == slot}
    bottoms, tops, shoes, base = by_slot("bottom"), by_slot("top"), by_slot("shoes"), by_slot("base")

    rows, fails, crown0 = {}, [], None
    def rec(pair, mix, res):
        rows.setdefault(pair, {})[mix] = res
        if res[0] > 0: fails.append(f"{pair} @ {mix}: {res[0]} pts (worst {res[1]} mm at {res[2]})")
    floor = {}
    for mix_name, mix in MIXES.items():
        set_mix(mix)
        def tree_of(*objs):  # what the camera sees: these meshes together
            V, F = [], []
            for o in objs:
                v, p, _, _ = evaluated(o); F += [[i + len(V) for i in f] for f in p]; V += v
            return BVHTree.FromPolygons(V, F)
        for k, o in bottoms.items(): rec(f"skin → {k}", mix_name, pokes(body, o, scene_tree=tree_of(body, o)))
        for bk, b in base.items():  # boxers: on the skin, under every top (hidden while a bottom is worn)
            rec(f"skin → {bk}", mix_name, pokes(body, b, scene_tree=tree_of(body, b)))
            for tk, t in tops.items():
                hem = min(v.z for v in evaluated(t)[0])
                rec(f"{bk} → {tk}", mix_name, pokes(b, t, (hem + 0.01, 10.0), tree_of(body, b, t)))
        for k, o in tops.items(): rec(f"skin → {k}", mix_name, pokes(body, o, scene_tree=tree_of(body, o)))
        crown = max(v.z for v in evaluated(body)[0]); crown0 = crown0 or crown  # MIXES starts with base
        neck_z = man["detailFrame"]["neck"] * crown / crown0  # base-state neck joint, scaled with the height
        for k, o in tops.items(): rec(f"{k} in head", mix_name, inside_head(o, body, neck_z))
        for k, c in collars.items():  # collar clear of the neck and not sunk into its own shirt (US-47 AC2)
            t = shapes[k][1]
            if shapes[k][0] == "shoes":  # high-top ankle tube: off the skin, inside every pants hem (US-49 AC2)
                rec(f"skin → {k}_collar", mix_name, pokes(body, c, scene_tree=tree_of(body, c)))
                # above the shoe opening only the sock is inside the tube (the vamp overlaps its lowest 4 cm from outside,
                # as on a real high-top: same upper material)
                cz = [v.z for v in evaluated(c)[0]]
                rec(f"{k} sock → {k}_collar", mix_name, pokes(t, c, (min(cz) + 0.04, max(cz)), tree_of(body, t, c)))
                for bk, b in bottoms.items():
                    pz = min(v.z for v in evaluated(b)[0])
                    rec(f"{k}_collar → {bk}", mix_name, pokes(c, b, (pz + 0.005, 1.0), tree_of(body, c, b)))
                continue
            rec(f"skin → {k}_collar", mix_name, pokes(body, c, scene_tree=tree_of(body, t, c)))
            rec(f"{k} → {k}_collar", mix_name, pokes(t, c, scene_tree=tree_of(body, t, c)))
        for tk, t in tops.items():
            hem = min(v.z for v in evaluated(t)[0])
            for bk, b in bottoms.items():
                waist = max(v.z for v in evaluated(b)[0])
                rec(f"{bk} → {tk}", mix_name, pokes(b, t, (hem + 0.01, waist), tree_of(body, b, t)))
        for sk, s in shoes.items():
            rec(f"skin → {sk}", mix_name, pokes(body, s, (-1, 0.09), tree_of(body, s)))  # foot inside the shoe (sock tube excluded by z)
            for bk, b in bottoms.items():
                pz = min(v.z for v in evaluated(b)[0])
                rec(f"{sk} → {bk}", mix_name, pokes(s, b, (pz + 0.005, 1.0), tree_of(body, s, b)))  # sock/shoe top stays inside the hem
            z = sole_min_z(s)
            z = None if z is None else z + lift(man["shapes"][sk], mix)
            floor.setdefault(sk, {})[mix_name] = z
            if z is None or abs(z) > FLOOR_TOL: fails.append(f"{sk} sole @ {mix_name}: z = {z}")

    heights = []
    for s, cm in man["heights"]:
        set_mix({"height_up": s} if s > 0 else {"height_down": -s} if s < 0 else {})
        zs = [v.z for v in evaluated(body)[0]] + ([v.z for v in evaluated(feet)[0]] if feet else [])
        got = round((max(zs) - min(zs)) * 100, 2)
        heights.append((s, cm, got))
        if abs(got - cm) > HEIGHT_TOL_CM: fails.append(f"height s={s}: manifest {cm} cm, measured {got} cm")
    set_mix({})

    cols = list(MIXES)
    md = [f"# 3D check — {datetime.date.today().isoformat()}", "",
          "Generated by `npm run 3d:check` (scripts/blender/check.py) from `public/3d/manifest.json`. "
          "Cell = points poking through that an allowed camera angle can see (elevation −10° … 80°, any azimuth) — worst depth in mm. 0 everywhere = pass (US-36).", "",
          "| pair | " + " | ".join(cols) + " |", "|---|" + "---|" * len(cols)]
    for pair, r in rows.items():
        md.append(f"| {pair} | " + " | ".join(f"{r[c][0]}" + (f" ({r[c][1]})" if r[c][0] else "") for c in cols) + " |")
    md += ["", "## Soles on the floor (lowest sole point + manifest lift, mm)", "",
           "| shoe | " + " | ".join(cols) + " |", "|---|" + "---|" * len(cols)]
    for sk, r in floor.items():
        md.append(f"| {sk} | " + " | ".join("—" if r[c] is None else f"{r[c] * 1000:.1f}" for c in cols) + " |")
    md += ["", "## Heights (blended body, floor to crown)", "", "| s | manifest cm | measured cm |", "|---|---|---|"]
    md += [f"| {s} | {cm} | {got} |" for s, cm, got in heights]
    md += ["", "## Result", "", "PASS" if not fails else "FAIL", ""] + [f"- {f}" for f in fails]
    os.makedirs(os.path.dirname(REPORT), exist_ok=True)
    with open(REPORT, "w", encoding="utf-8", newline="\n") as f: f.write("\n".join(md) + "\n")
    print("CHECK", "PASS" if not fails else "FAIL", len(fails))
    for f in fails[:40]: print("CHECK", f)
    return fails


if __name__ == "__main__":
    result = main()
    if result and bpy.app.background: sys.exit(1)
