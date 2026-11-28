# MakeHuman shoes refit by MPFB per morph state; faces split into <key>_sole / <key>_upper / <key>_sock.
import os, bpy
from mathutils import Vector
from .common import mesh_components, mpfb_data, kdtree


def mhclo_path(src):
    return os.path.join(mpfb_data(), "clothes", src, src + ".mhclo")


def delete_verts(specs):
    """Union of the `delete_verts` ranges ("a - b c …") in each shoe's .mhclo (base-mesh vertex indices = feet/ankles)."""
    out = set()
    for cfg in specs:
        lines = open(mhclo_path(cfg["src"]), encoding="utf-8").read().splitlines()
        i = next(n for n, l in enumerate(lines) if l.strip() == "delete_verts") + 1
        toks = []
        while i < len(lines) and lines[i].strip() and not lines[i].strip()[0].isalpha():
            toks += lines[i].split(); i += 1
        j = 0
        while j < len(toks):
            if j + 2 < len(toks) and toks[j + 1] == "-": out.update(range(int(toks[j]), int(toks[j + 2]) + 1)); j += 3
            else: out.add(int(toks[j])); j += 1
    return out


def split_parts(o, key, cfg, ankle_z):
    """Material slots <key>_sole/_upper/_sock. Sock = separate tube piece(s) reaching above the ankle; sole = faces
    within sole_h of the shoe's local underside (2 cm in plan) so toe spring/heel don't make a jagged sole (spike v7).
    Returns the sock vertex ids."""
    mats = {}
    for part in ("sole", "upper", "sock"):
        m = bpy.data.materials.new(f"{key}_{part}"); o.data.materials.append(m); mats[part] = len(o.data.materials) - 1
    comp = mesh_components(o.data)
    vz = [v.co.z for v in o.data.vertices]
    top = {}
    for v, c in enumerate(comp): top[c] = max(top.get(c, -1e9), vz[v])
    sock_ids = {c for c, z in top.items() if z > ankle_z + 0.05}
    flat_ids = [v.index for v in o.data.vertices if comp[v.index] not in sock_ids]
    flat = kdtree([Vector((o.data.vertices[i].co.x, o.data.vertices[i].co.y, 0)) for i in flat_ids])
    for p in o.data.polygons:
        if comp[p.vertices[0]] in sock_ids: p.material_index = mats["sock"]; continue
        c = p.center
        bottom = min(o.data.vertices[flat_ids[j]].co.z for _q, j, _d in flat.find_range(Vector((c.x, c.y, 0)), 0.02))
        p.material_index = mats["sole"] if c.z - bottom < cfg["sole_h"] else mats["upper"]
    return [v for v in range(len(comp)) if comp[v] in sock_ids]


def texture_paths(cfg):
    """Upper textures relative to MPFB's user data folder (no machine paths in the repo)."""
    rel = f"clothes/{cfg['src']}/{cfg['src']}"
    has_normal = os.path.exists(os.path.join(mpfb_data(), rel + "_normal.png"))
    return {"diffuse": rel + "_diffuse.png", "normal": rel + "_normal.png" if has_normal else None}
