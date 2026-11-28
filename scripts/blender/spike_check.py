# Phase 2 spike: poke-through check for the exported body/tee/pants at several morph mixes (incl. the extrapolated
# weight_up = 2 the web app uses for BMI ≥ 45). Run in Blender after spike_build.py, in the Spike3D scene:
#   exec(open(r"<repo>/scripts/blender/spike_check.py").read(), {})
# For every vertex of an inner layer that lies under an outer layer (nearest outer surface within 6 cm), it reports
# the vertex as poking through when it is on the outer side of that surface by more than 1 mm.
import bpy
from mathutils.bvhtree import BVHTree

MIXES = {
    "base": {},
    "heavy (BMI≥45, w×2)": {"weight_up": 2.0},
    "heavy+short": {"weight_up": 2.0, "height_down": 1.0},
    "heavy+tall": {"weight_up": 2.0, "height_up": 0.66},
    "thin+tall": {"weight_down": 1.0, "height_up": 0.66},
    "thin+short": {"weight_down": 1.0, "height_down": 1.0},
}
REACH, TOL = 0.06, 0.001
SHOE_NAMES = ("sneaker", "derby")

def mesh(name):
    return next(o for o in bpy.context.scene.objects if o.name.split(".")[0] == name and o.type == "MESH" and not o.hide_viewport)

def set_mix(mix):
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.data.shape_keys and not o.hide_viewport:
            for kb in o.data.shape_keys.key_blocks[1:]:
                kb.slider_max = 4; kb.value = mix.get(kb.name, 0.0)

def evaluated(o):
    dg = bpy.context.evaluated_depsgraph_get(); e = o.evaluated_get(dg); me = e.to_mesh()
    verts = [v.co.copy() for v in me.vertices]; polys = [list(p.vertices) for p in me.polygons]
    normals = [v.normal.copy() for v in me.vertices]
    e.to_mesh_clear()
    return verts, polys, normals

def pokes(inner, outer, z_range=None):
    """Inner vertex pokes through when the outer layer is found behind it (ray along −normal) but not in front of it
    (ray along +normal). Nearest-point tests flag uncovered skin next to a hem or sleeve edge, so rays are used."""
    iv, _, inn = evaluated(inner); ov, op, _ = evaluated(outer)
    tree = BVHTree.FromPolygons(ov, op)
    bad, worst = 0, 0.0
    for p, n in zip(iv, inn):
        if z_range and not (z_range[0] <= p.z <= z_range[1]): continue
        front = tree.ray_cast(p + n * 1e-4, n, REACH)
        if front[0] is not None: continue  # covered
        back = tree.ray_cast(p, -n, 0.03)
        if back[0] is not None and back[3] > TOL: bad += 1; worst = max(worst, back[3])
    return bad, round(worst * 1000, 1)

def main():
    # "body" excludes the feet (separate "feet" mesh, hidden while shoes are worn)
    body, tee, pants = mesh("body"), mesh("tee"), mesh("pants")
    out = {}
    for name, mix in MIXES.items():
        set_mix(mix)
        tv = evaluated(tee)[0]; pv = evaluated(pants)[0]
        hem = min(v.z for v in tv); waist = max(v.z for v in pv)
        out[name] = {
            "body→pants": pokes(body, pants),
            "body→tee": pokes(body, tee),
            "pants→tee": pokes(pants, tee, (hem + 0.01, waist)),
        }
        for shoe in SHOE_NAMES:
            try: s = mesh(shoe)
            except StopIteration: continue
            out[name][f"body→{shoe}"] = pokes(body, s, (-1, 0.09))  # foot inside the shoe (sock tube excluded by z)
            # the shoe/sock top inside the pants hem: shoe vertices must stay inside both leg fits
            for pn in ("pants", "pants_straight"):
                try: ps = mesh(pn)
                except StopIteration: continue
                pz = min(v.z for v in evaluated(ps)[0])
                out[name][f"{shoe}→{pn}"] = pokes(s, ps, (pz + 0.005, 1.0))
    set_mix({})
    return out

result = main()
