# Garment surface from the skin: offset, bridge hollows, smoothing, layer clearance, leg fit (moved from spike_build.py).
import bmesh, math
from mathutils import Vector
from .common import kdtree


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


def leg_target(fit, ring_r, t):
    """Wanted radius below the knee for a fit. t = 0 at the knee … 1 at the ankle."""
    if fit == "straight": return ring_r                  # knee width to the hem
    if fit == "slim": return 0.85 * ring_r               # never narrower than 85 % of the knee
    if fit == "tapered": return ring_r * (1 - 0.25 * t)  # knee width narrowing to 75 % at the ankle
    if fit == "jogger": return ring_r * (1 - 0.30 * t)   # narrowing to 70 %; the cuff (fit_legs) hugs the ankle
    if fit == "sweat": return ring_r * (1 - 0.15 * t) + 0.008  # looser jogger (hips as every pants: tops fit over them)
    raise ValueError(f"unknown fit {fit}")


def flare_legs(G, J, amount=0.15, hem_above_knee=0.15):
    """Shorts (fit = ("flare", amount, hem_above_knee)): each leg widens radially (around its hip→knee axis) from the hip joint down to the hem, to
    1 + amount of its own width at the hem. Hips untouched (tops are fitted over them)."""
    out = list(G); moved = set()
    for s in ("l", "r"):
        hip, knee = J[f"{s}-upper-leg"], J[f"{s}-knee"]
        hem = knee.z + hem_above_knee
        for i, p in enumerate(G):
            if (p.x > 0) != (knee.x > 0) or p.z >= hip.z: continue
            t = max(0.0, min(1.0, (hip.z - p.z) / (hip.z - hem)))
            t = t * t * (3 - 2 * t)
            c = hip.lerp(knee, (hip.z - p.z) / (hip.z - knee.z))
            r = Vector((p.x - c.x, p.y - c.y, 0.0))
            out[i] = Vector((c.x, c.y, p.z)) + r * (1 + amount * t)
            moved.add(i)
    return out, moved


def fit_legs(G, J, fit, ease=0.006, bins=24):
    if isinstance(fit, tuple): return flare_legs(G, J, *fit[1:])  # ("flare", amount, hem_above_knee)
    """Leg fit: from the knee down every leg cross-section is pushed out to the fit's width (per angle around the leg
    axis, from the pants' own width at the knee), blending in from mid-thigh. Radial push only (z kept), so the cut
    hem stays level. Computed per morph state from that state's joints, so it follows the body."""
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
            t = 0.0 if p.z >= knee.z else min(1.0, (knee.z - p.z) / (knee.z - ank.z))
            want = leg_target(fit, ring[b0] * (1 - f) + ring[(b0 + 1) % bins] * f, t) + ease
            w = 1.0 if p.z <= knee.z else max(0.0, 1 - (p.z - knee.z) / (top - knee.z))
            w = w * w * (3 - 2 * w)
            if fit in ("jogger", "sweat"):  # cuff: no push over the last ~10 cm above the ankle → cloth stays at its shell
                c_ = max(0.0, min(1.0, (p.z - (ank.z + 0.10)) / 0.05)); w *= c_ * c_ * (3 - 2 * c_)  # distance, gathered
            L = r.length
            need = L + max(0.0, want - L) * w
            if need > L and L > 1e-6: out[i] = Vector((c.x, c.y, p.z)) + r.normalized() * need
            if w > 0: moved.add(i)
    return out, moved


def shell(P, faces, offset, passes, body_n, lo, bridge=0.0):
    """Garment surface for one state. P = skin positions of the garment points, body_n = skin normals,
    lo = per-point minimum distance from the skin (incl. the layer below). Returns (positions, distance per point).
    Steps: offset → bridge hollows (gluteal cleft, spine groove; spike v3 sank into them) → smooth → clamp to lo."""
    bm = bmesh.new(); vs = [bm.verts.new(p) for p in P]
    for f in faces:
        try: bm.faces.new([vs[i] for i in f])
        except ValueError: pass
    bm.verts.ensure_lookup_table(); bm.normal_update()
    kd = kdtree(P)
    # cloth direction = skin normal averaged over 4 cm (same-facing skin only): inside a hollow it points straight out
    raw_n, body_n = body_n, []
    for i, p in enumerate(P):
        acc = Vector()
        for _q, j, _d in kd.find_range(p, 0.04):
            if raw_n[j].dot(raw_n[i]) > 0.3: acc += raw_n[j]
        body_n.append(acc.normalized() if acc.length > 1e-6 else raw_n[i])
    for i, v in enumerate(vs): v.co += body_n[i] * offset
    if bridge:
        # each point sits at least as high (along its cloth direction) as any same-facing skin point within `bridge`
        # metres plus that point's clearance; read neighbours from lo only — reading updated values cascades (+11 cm)
        need = list(lo)
        for i, p in enumerate(P):
            n = body_n[i]
            for q, j, _d in kd.find_range(p, bridge):
                if raw_n[j].dot(n) > 0.3: need[i] = max(need[i], (q - p).dot(n) + lo[j])
        for i, v in enumerate(vs):
            d = (v.co - P[i]).dot(body_n[i])
            if d < need[i]: v.co += body_n[i] * (need[i] - d)
    for _ in range(passes):  # plain laplacian (both ways) evens out the bridge's ridges; the final clamp restores clearance
        new = {}
        for v in vs:
            if v.is_boundary or not v.link_edges: continue
            avg = sum((e.other_vert(v).co for e in v.link_edges), Vector()) / len(v.link_edges)
            new[v] = v.co.lerp(avg, 0.5)
        for v, c in new.items(): v.co = c
    # edge loops (hem, sleeve ends, neckline): even out along the loop, outward only (spike v4: notch at the back hem)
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


def clearance(points, min_skin, over_dist=None, gap=0.0, socks=None, P=None, N=None, sock_gap=0.004):
    """Per-point minimum distance from the skin: min_skin, the layer below (+gap), and sock_gap outside the sock tube."""
    lo = [min_skin] * len(points)
    if over_dist is not None:
        for i, (a, b, _t) in enumerate(points):
            da, db = over_dist.get(a), over_dist.get(b)
            if da is not None or db is not None:  # over the lower layer, incl. its cut edge
                lo[i] = max(lo[i], max(x for x in (da, db) if x is not None) + gap)
    if socks:
        kd = kdtree(socks)
        for i, p in enumerate(P):
            for q, _j, _d in kd.find_range(p, 0.03):
                lo[i] = max(lo[i], (q - p).dot(N[i]) + sock_gap)
    return lo


def layer_distances(points, dist):
    """Distance per body vertex for layers worn over this one; cut-edge points count for both edge ends (spike v5)."""
    ld = {}
    for (a, b, _t), d in zip(points, dist):
        for v in {a, b}: ld[v] = max(ld.get(v, 0.0), d)
    return ld
