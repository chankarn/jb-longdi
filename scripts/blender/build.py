# Build every 3D file of the app: public/3d/body.glb, garments/*.glb, shoes/*.glb, manifest.json (US-35).
# Headless:  npm run 3d:build [-- --only tee-crew,pants-straight]
# Via MCP:   exec(open(r"<repo>/scripts/blender/build.py", encoding="utf-8").read(), {"ARGV": ["--repo", r"<repo>"], "__name__": "__main__"})
import sys, os, importlib


def parse_args(argv):
    a = {"repo": os.getcwd(), "out": "public/3d", "only": None}
    it = iter(argv)
    for x in it:
        if x == "--repo": a["repo"] = next(it)
        elif x == "--out": a["out"] = next(it)
        elif x == "--only": a["only"] = [k for k in next(it).split(",") if k]
    return a


ARGS = parse_args(globals().get("ARGV") or (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []))
sys.path.insert(0, os.path.join(ARGS["repo"], "scripts", "blender"))
import lib.common, lib.cuts, lib.shell, lib.shoes, lib.body, lib.export, lib.collar  # noqa: E402
for m in (lib.common, lib.cuts, lib.shell, lib.shoes, lib.body, lib.export, lib.collar): importlib.reload(m)  # MCP re-runs
from lib.common import H, STATES, EXTRAP, extrapolate, PROXIES, SKIN, scene, coords, joints, arm_side, dominant_bones, vertex_normals, submesh, garment_object, mpfb_data  # noqa: E402
from lib.cuts import SHAPES, LEG_FITS, contour_cut, deps  # noqa: E402
from lib.shell import shell, fit_legs, smooth_points, clearance, layer_distances  # noqa: E402
from lib import shoes as SH, body as B, export as X  # noqa: E402
from lib.collar import fold_collar  # noqa: E402


def main(args):
    out = os.path.join(args["repo"], args["out"])
    wanted = args["only"] or list(SHAPES)
    unknown = [k for k in wanted if k not in SHAPES]
    if unknown: raise SystemExit(f"unknown shape(s): {unknown}")
    build = deps(wanted)
    shoe_specs = {k: SHAPES[k] for k in build if SHAPES[k]["method"] == "mhclo"}
    all_shoes = [v for v in SHAPES.values() if v["method"] == "mhclo"]

    scene()
    st = B.build_states(shoe_specs)
    base_body = st["base"][0]
    pos = B.positions(st)
    in_body = B.body_vertices(base_body)
    J = {k: joints(base_body, pos[k]) for k in st}
    manifest = {"morphs": [k for k in STATES if k != "base"], "heights": B.measure_heights(pos, in_body),
                "girth": B.measure_girth(pos, in_body, J["base"]), "shapes": {}, "shoeTextures": {}}

    # body: feet covered by any shoe go to a separate "feet" mesh the app hides while shoes are worn (spike v7)
    body_faces = [p.index for p in base_body.data.polygons if all(v in in_body for v in p.vertices)]
    covered = SH.delete_verts(all_shoes)
    fs = {f for f in body_faces if any(v in covered for v in base_body.data.polygons[f].vertices)}
    body = submesh("body", base_body, [f for f in body_faces if f not in fs], pos)
    feet = submesh("feet", base_body, sorted(fs), pos)
    skin_mat = X.simple_material("skin", os.path.join(mpfb_data(), *SKIN))
    body.data.materials.append(skin_mat); feet.data.materials.append(skin_mat)
    parts = [body, feet]
    for typ, _ in PROXIES:
        src = st["base"][1][typ]
        o = submesh(typ.lower(), src, [p.index for p in src.data.polygons], {k: coords(v[1][typ]) for k, v in st.items()})
        o.data.materials.append(X.simple_material(typ.lower(), X.proxy_texture(src), alpha=typ != "Eyes"))
        parts.append(o)
    size = X.export_glb(parts, os.path.join(out, "body.glb"))
    manifest["body"] = {"file": "body.glb", "vertices": sum(len(o.data.vertices) for o in parts), "bytes": size}

    ankle_z = (J["base"]["l-ankle"].z + J["base"]["r-ankle"].z) / 2
    sock_pts, high_tops = {}, {}
    def export_shoe(key, objs, spos, cfg):
        f = f"shoes/{key}.glb"
        manifest["shapes"][key] = {"file": f, "slot": "shoes", "kind": "shape", "vertices": sum(len(x.data.vertices) for x in objs),
                                   "bytes": X.export_glb(objs, os.path.join(out, f)), "hidesFeet": True, "soleHex": cfg["sole_hex"],
                                   "lift": SH.floor_lift(objs[0], spos, manifest["morphs"])}
        manifest["shoeTextures"][key] = SH.texture_paths(cfg)
    for key, cfg in shoe_specs.items():
        src = st["base"][1]["shoe:" + key]
        spos = {k: coords(v[1]["shoe:" + key]) for k, v in st.items()}
        o = submesh(key, src, [p.index for p in src.data.polygons], spos)
        socks = SH.split_parts(o, key, cfg, ankle_z)
        for k in st: sock_pts.setdefault(k, []).extend(extrapolate(spos, k)[v] for v in socks)
        if cfg.get("high_collar"):  # exported after its ankle collar is built, outside the shoe's own sock and tongue
            inside = set(socks) | {v for v in range(len(spos["base"])) if spos["base"][v].z > ankle_z + cfg["high_collar"]["from"] + 0.015}
            high_tops[key] = (o, spos, cfg, {k: [extrapolate(spos, k)[v] for v in inside] for k in st})
        elif key in wanted: export_shoe(key, [o], spos, cfg)

    rig = H.add_builtin_rig(base_body, "default", import_weights=True)  # bone weights only, to cut arm regions
    bones = dominant_bones(base_body)
    if rig: rig.hide_viewport = rig.hide_render = True
    polys = [list(p.vertices) for p in base_body.data.polygons]
    # garments are fitted against the skin at the strongest influence the app uses (EXTRAP: weight_up 2), then the
    # morph is scaled back — the app's weight_up 2 is then exactly the checked shape (crotch poked 27 mm at ×2 when
    # the ×1 shell was extrapolated)
    GP = {k: extrapolate(pos, k) for k in st}
    GJ = {k: joints(base_body, GP[k]) for k in st}
    BN = {k: vertex_normals(polys, GP[k]) for k in st}
    bx = {v: arm_side(bones.get(v)) for v in in_body}
    # high-top: canvas tube around each ankle (US-49 AC2), cut from the skin and offset like a garment; built before the
    # pants, which keep clear of it like of a sock tube
    for key, (o, spos, cfg, own_socks) in high_tops.items():
        hc = cfg["high_collar"]
        z0, z1 = ankle_z + hc["from"], ankle_z + hc["to"]
        pts, fcs = [], []
        for right in (True, False):  # contour_cut keeps one connected piece: one call per ankle
            cand = {v for v in in_body if (pos["base"][v].x > 0) == right and bx[v] is None}
            s_ = {v: max(z0 - pos["base"][v].z, pos["base"][v].z - z1) for v in cand}
            p_, f_ = contour_cut(polys, cand, s_)
            fcs += [[i + len(pts) for i in fc] for fc in f_]; pts += p_
        P = {k: [GP[k][a].lerp(GP[k][b], t) for a, b, t in pts] for k in st}
        N = {k: [BN[k][a].lerp(BN[k][b], t).normalized() for a, b, t in pts] for k in st}
        # at least hc offset from the skin and 7 mm outside the shoe's sock and tongue (inside the sock the tube only
        # showed in patches; at tall sizes the tongue poked 27 mm through it)
        lo = {k: [d + 0.003 for d in clearance(pts, hc["offset"], socks=own_socks[k], P=P[k], N=N[k])] for k in st}
        G = {k: shell(P[k], fcs, hc["offset"], 8, N[k], lo[k], 0.02)[0] for k in st}
        for k in st: sock_pts.setdefault(k, []).extend(G[k])
        if key in wanted:
            col = garment_object(f"{key}_collar", fcs, {k: [b + (g - b) / EXTRAP.get(k, 1.0) for b, g in zip(G["base"], G[k])] for k in G})
            uv = col.data.uv_layers.active.data
            for l in uv: l.uv = hc["uv"]  # one plain spot of the upper texture (the app tints it with the shoe colour)
            col.data.materials.append(next(m for m in o.data.materials if m.name.startswith(f"{key}_upper")))
            export_shoe(key, [o, col], spos, cfg)
    layer_dist = {}
    for key in build:
        cfg = SHAPES[key]
        if cfg["method"] != "shell": continue
        cuts0 = cfg["cuts"](J["base"])
        def applies(c, v, p):  # sleeve cuts apply only to arm vertices on that side
            if c.side is None: return True
            return bx[v] is not None and ((p.x > 0) == (J["base"][f"{c.side}-shoulder"].x > 0))
        cand = {v for v in in_body if not (cfg["no_arms"] and bx[v])}
        s = {v: max([c.sd(pos["base"][v]) for c in cuts0 if applies(c, v, pos["base"][v])] or [-1.0]) for v in cand}
        points, faces = contour_cut(polys, cand, s)
        # same (edge, t) on every state → identical topology; the cut edge follows the body as it morphs
        P = {k: [GP[k][a].lerp(GP[k][b], t) for a, b, t in points] for k in st}
        N = {k: [BN[k][a].lerp(BN[k][b], t).normalized() for a, b, t in points] for k in st}
        G = {}
        for k in st:
            over = cfg.get("over")
            lo = clearance(points, cfg["min_skin"], layer_dist[over[0]][k] if over else None, over[1] if over else 0.0,
                           sock_pts.get(k) if cfg.get("over_socks") else None, P[k], N[k],
                           sock_gap=0.008)  # 8 mm: blended sizes drift (4 mm let the high-top collar through skinny by 2–4 mm)
            G[k], dist = shell(P[k], faces, cfg["offset"], cfg["smooth"], N[k], lo, cfg["bridge"])
            if cfg.get("fit"):  # fit → smooth the radial push's ripples → fit again so smoothing can't narrow it
                fitted, moved = fit_legs(G[k], GJ[k], cfg["fit"])
                sm = smooth_points(fitted, faces, 8, moved)
                G[k] = sm if isinstance(cfg["fit"], tuple) else fit_legs(sm, GJ[k], cfg["fit"])[0]  # the flare is relative: once
                for i in moved:  # smoothing pulled the convex knee front into the skin (spike v6) → re-clamp
                    d = (G[k][i] - P[k][i]).dot(N[k][i])
                    # +2 mm: mixed sizes blend the per-state clamps (slim knee poked 1.1 mm); lo keeps the sock / high-top
                    # clearance, which the smoothing also undid (high-top collar poked through tapered pants)
                    want = max(cfg["min_skin"], lo[i]) + 0.002
                    if d < want: G[k][i] = G[k][i] + N[k][i] * (want - d)
            layer_dist.setdefault(key, {})[k] = layer_distances(points, dist)
        if key in wanted:
            unext = lambda G_: {k: [b + (g - b) / EXTRAP.get(k, 1.0) for b, g in zip(G_["base"], G_[k])] for k in G_}
            objs = [garment_object(key, faces, unext(G))]
            if cfg.get("collar"):  # folded collar: second mesh of the same file, same material (US-47 AC2)
                CP, CF = fold_collar(G, faces, **cfg["collar"])
                objs.append(garment_object(f"{key}_collar", CF, unext(CP)))
            for ob in objs:
                X.world_uv(ob)
                if cfg["slot"] in ("bottom", "top"):
                    X.detail_uv(ob, J["base"]["pelvis"].y, X.DETAIL_V_TOP if cfg["slot"] == "top" else None)
            f = f"garments/{key}.glb"
            manifest["shapes"][key] = {"file": f, "slot": cfg["slot"], "kind": "shape", "vertices": sum(len(o.data.vertices) for o in objs),
                                       "bytes": X.export_glb(objs, os.path.join(out, f), morph_normals=False)}
            if cfg.get("detail"):  # the shape's own map (scripts/detail-textures.ts draws details/<name>/)
                d = cfg["detail"]
                manifest["shapes"][key]["detail"] = {"tone": f"details/{d}/tone.webp", "normal": f"details/{d}/normal.webp"}

    for key in wanted:
        if SHAPES[key]["method"] != "detail": continue
        style = key[len("detail-"):]
        maps = {p: {"tone": f"details/{style}/tone.webp", "normal": f"details/{style}/normal.webp"} for p in LEG_FITS}
        manifest["shapes"][key] = {"slot": "bottom", "kind": "detail", "maps": maps}
    J0 = J["base"]
    manifest["detailFrame"] = {"v": list(X.DETAIL_V), "topV": list(X.DETAIL_V_TOP), "neck": round(J0["neck"].z, 4),
                               "waist": round(J0["pelvis"].z + 0.07, 4), "pelvis": round(J0["pelvis"].z, 4),
                               "crotch": round(min(pos["base"][v].z for v in in_body if abs(pos["base"][v].x) < 0.01 and pos["base"][v].z > 0.5 and pos["base"][v].z < J0["pelvis"].z), 4)}
    for _k, (b, prox) in st.items():  # hide the state rigs; exported objects stay visible for previews
        for o in [b, *prox.values()]: o.hide_viewport = o.hide_render = True
    data = X.write_manifest(out, args["repo"], manifest, known=set(SHAPES))
    for k in wanted: print(f"BUILD {k}: {data['shapes'][k].get('vertices')} verts, {data['shapes'][k].get('bytes')} bytes")
    print("BUILD heights", data["heights"], "girth", data["girth"])
    return data


if __name__ == "__main__":
    result = main(ARGS)
