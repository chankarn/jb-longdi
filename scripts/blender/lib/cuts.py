# Cut primitives, contour cut and the SHAPES registry (single source of the 3D shapes; SA_BLUEPRINT §2).
import math
from mathutils import Vector
from .common import _n


class Plane:
    """Keep side: dot(p - point, normal) <= 0. `side` ('l'/'r') = applies only to arm vertices of that side."""
    def __init__(self, name, point, normal, side=None): self.name, self.pt, self.n, self.side = name, point, normal, side
    def sd(self, p): return (p - self.pt).dot(self.n)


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
            # a crossing right next to a kept vertex would duplicate it and leave a sliver face (spike v4) → reuse it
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


# ---------- cut lists per shape (J = joints of the base state) ----------
def _hem(J): return Plane("hem", Vector((0, 0, J["pelvis"].z - 0.02)), _n(0, 0, -1))
def _head(J): return Plane("head", Vector((0, 0, J["neck"].z + 0.04)), _n(0, 0, 1))  # drops the head


def _crew_neck(J):
    nk = J["neck"]
    # MPFB base male neck (incl. trapezius slope) spans x ±0.099, y −0.122..0.022 around joint-neck (y −0.007).
    # Plane rises 0.45 m per m towards the back: front neckline ≈ joint −4.7 cm, back ≈ joint +1.2 cm.
    return NeckHole("neck", nk.x, nk.y - 0.035, 0.105, 0.09, Vector((nk.x, nk.y, nk.z - 0.005)), _n(0, -0.45, 1))


def _sleeves(J, at):
    out = []
    for s in ("l", "r"):
        sh, el = J[f"{s}-shoulder"], J[f"{s}-elbow"]
        out.append(Plane(f"sleeve-{s}", sh.lerp(el, at), (el - sh).normalized(), s))
    return out


class VNeck:
    """Neck hole = crew NeckHole ∪ a front wedge whose half-width grows linearly from 0 at the apex to `half_width` at
    the neck joint. sd > 0 = removed; max() of continuous distances keeps the contour smooth."""
    side = None
    def __init__(self, name, neck, J, apex_drop=0.11, half_width=0.09):
        self.name, self.neck = name, neck
        self.nk = J["neck"]; self.apex = self.nk.z - apex_drop; self.hw = half_width
    def sd(self, p):
        h = (p.z - self.apex) / (self.nk.z - self.apex)
        wedge = min(p.z - self.apex, self.hw * h - abs(p.x - self.nk.x), (self.nk.y - 0.02) - p.y)  # front only (−y)
        return max(self.neck.sd(p), wedge)


def tee_crew_cuts(J):
    return [_hem(J), _crew_neck(J), _head(J), *_sleeves(J, 0.45)]


def tee_vneck_cuts(J):
    return [_hem(J), VNeck("neck", _crew_neck(J), J), _head(J), *_sleeves(J, 0.45)]


def tee_scoop_cuts(J):
    nk = J["neck"]  # wider, 3 cm lower, ry 0.12 reaches over the trapezius slope (ry 0.10 left a flap at the back)
    scoop = NeckHole("neck", nk.x, nk.y - 0.035, 0.13, 0.12, Vector((nk.x, nk.y, nk.z - 0.03)), _n(0, -0.5, 1))
    return [_hem(J), scoop, _head(J), *_sleeves(J, 0.45)]


def tee_longsleeve_cuts(J):
    cuts = [_hem(J), _crew_neck(J), _head(J)]
    for s in ("l", "r"):
        el, hd = J[f"{s}-elbow"], J[f"{s}-hand"]
        axis = (hd - el).normalized()
        cuts.append(Plane(f"sleeve-{s}", hd - axis * 0.02, axis, s))  # cuff 2 cm above the wrist joint
    return cuts


class ArmHole:
    """Removes everything within r of the shoulder→hand axis (z scaled by kz < 1 so it reaches deeper down the side).
    Leaves a strap over the shoulder between it and the neck hole. sd > 0 = removed."""
    side = None
    def __init__(self, name, a, b, r=0.075, kz=0.75): self.name, self.a, self.b, self.r, self.kz = name, a, b, r, kz
    def sd(self, p):
        ab = self.b - self.a
        t = max(0.0, min(1.0, (p - self.a).dot(ab) / ab.length_squared))
        d = p - (self.a + ab * t)
        return self.r - Vector((d.x, d.y, d.z * self.kz)).length


def _past_fingers(J, s):
    """Point 20 cm beyond the wrist along the forearm, so the arm hole also removes the fingers."""
    el, hd = J[f"{s}-elbow"], J[f"{s}-hand"]
    return hd + (hd - el).normalized() * 0.2


def tank_cuts(J):
    nk = J["neck"]  # narrow-ish neck + armholes → ~2.5 cm straps over the shoulders
    neck = NeckHole("neck", nk.x, nk.y - 0.035, 0.075, 0.12, Vector((nk.x, nk.y, nk.z - 0.03)), _n(0, -0.5, 1))
    # shoulder end of the axis 3 cm behind the joint (the lower armhole stays put): on the joint the back strap ran
    # wider than the front one and its inside showed as a dark sliver over the shoulder from the front (chunk 4 review)
    back = Vector((0, 0.03, 0))
    return [_hem(J), neck, _head(J), *(ArmHole(f"arm-{s}", J[f"{s}-shoulder"] + back, _past_fingers(J, s)) for s in ("l", "r"))]


class ChinPlane(Plane):
    """Top edge of a high neck: keeps the body below a plane that is `drop` below the neck joint at the front of the
    throat and rises 0.54 m per m towards the back (MPFB base male: chin underside ≈ joint +1 cm at the front, back of
    the neck free up to ≈ joint +5.5 cm). Replaces NeckHole + _head."""
    def __init__(self, J, drop):
        nk = J["neck"]
        super().__init__("chin", Vector((nk.x, nk.y - 0.073, nk.z - drop)), _n(0, -0.54, 1))


def _long_sleeves(J):
    out = []
    for s in ("l", "r"):
        el, hd = J[f"{s}-elbow"], J[f"{s}-hand"]
        axis = (hd - el).normalized()
        out.append(Plane(f"sleeve-{s}", hd - axis * 0.02, axis, s))  # cuff 2 cm above the wrist joint
    return out


def turtleneck_cuts(J):
    return [_hem(J), ChinPlane(J, 0.005), *_long_sleeves(J)]


def mockneck_cuts(J):  # half the height of the turtleneck collar, short sleeves
    return [_hem(J), ChinPlane(J, 0.03), *_sleeves(J, 0.45)]


def pants_cuts(J):
    return [Plane("waist", Vector((0, 0, J["pelvis"].z + 0.07)), _n(0, 0, 1)),
            Plane("ankle", Vector((0, 0, (J["l-ankle"].z + J["r-ankle"].z) / 2 + 0.03)), _n(0, 0, -1))]


def jogger_cuts(J):  # cuffed hem 3 cm higher than the other pants
    return [Plane("waist", Vector((0, 0, J["pelvis"].z + 0.07)), _n(0, 0, 1)),
            Plane("ankle", Vector((0, 0, (J["l-ankle"].z + J["r-ankle"].z) / 2 + 0.06)), _n(0, 0, -1))]


def shorts_cuts(J, above_knee):
    knee = (J["l-knee"].z + J["r-knee"].z) / 2
    return [Plane("waist", Vector((0, 0, J["pelvis"].z + 0.07)), _n(0, 0, 1)),
            Plane("hem", Vector((0, 0, knee + above_knee)), _n(0, 0, -1))]


def boxers_cuts(J):
    """Base layer of the avatar (US-38 AC6): waistband 5 cm above the pelvis joint, legs end at 60 % up the thigh."""
    thigh = sum(J[f"{s}-knee"].z + 0.6 * (J[f"{s}-upper-leg"].z - J[f"{s}-knee"].z) for s in ("l", "r")) / 2
    return [Plane("waist", Vector((0, 0, J["pelvis"].z + 0.05)), _n(0, 0, 1)), Plane("legs", Vector((0, 0, thigh)), _n(0, 0, -1))]


# ---------- registry ----------
# method: shell = cut from the body surface (garments) · mhclo = MakeHuman asset refit by MPFB (shoes)
# Order matters: shoes first (pants keep clear of their sock tube), then inner → outer layers.
# offset (m) from skin; smooth = laplacian passes; no_arms = drop arm vertices; min_skin = minimum distance from the
# skin; over = (shape worn under, gap kept above it); bridge = radius (m) over which cloth spans hollows.
_PANTS = dict(slot="bottom", kind="shape", method="shell", cuts=pants_cuts, offset=0.008, smooth=20, no_arms=True,
              min_skin=0.009, over=None, bridge=0.05, over_socks=True)
_TOP = dict(slot="top", kind="shape", method="shell", offset=0.012, smooth=20, no_arms=False, min_skin=0.014,
            over=("pants-skinny", 0.010), bridge=0.04)  # fitted over the skinny pants: all fits share the waist/hip
_POLO_COLLAR = dict(stand=0.012, fall=0.035, gap=0.004, split_front=0.02, point=0.6)
SHAPES = {
    "shoe-canvas-low": dict(slot="shoes", kind="shape", method="mhclo", src="shoes05", sole_h=0.022, sole_hex="#F2F0EA"),
    "shoe-court": dict(slot="shoes", kind="shape", method="mhclo", src="shoes02", sole_h=0.02, sole_hex="#EDEAE4"),
    "shoe-derby": dict(slot="shoes", kind="shape", method="mhclo", src="shoes01", sole_h=0.012, sole_hex="#2B2420"),
    "shoe-loafer": dict(slot="shoes", kind="shape", method="mhclo", src="shoes03", sole_h=0.012, sole_hex="#2B2420"),
    "shoe-oxford": dict(slot="shoes", kind="shape", method="mhclo", src="shoes04", sole_h=0.012, sole_hex="#1E1A17"),
    # running / slip-on / high-top: marks (and the slip-on's laces) painted over in scripts/build-material-textures.ts
    "shoe-running": dict(slot="shoes", kind="shape", method="mhclo", src="shoes06", sole_h=0.025, sole_hex="#F4F4F2"),
    "shoe-slipon": dict(slot="shoes", kind="shape", method="mhclo", src="shoes05", sole_h=0.022, sole_hex="#F2F0EA"),
    # + ankle tube (build.py high_tops): from 1 cm below to 7 cm above the ankle joints, 6 mm off the skin
    "shoe-canvas-high": dict(slot="shoes", kind="shape", method="mhclo", src="shoes05", sole_h=0.022, sole_hex="#F2F0EA",
                             high_collar=dict(**{"from": -0.01, "to": 0.07}, offset=0.006, uv=(0.293, 0.623))),
    # always worn under everything; the app hides it while a bottom is worn
    "boxers": dict(slot="base", kind="shape", method="shell", cuts=boxers_cuts, offset=0.006, smooth=12, no_arms=True,
                   min_skin=0.006, over=None, bridge=0.04),
    "pants-skinny": dict(_PANTS),
    "pants-slim": dict(_PANTS, fit="slim"),
    "pants-straight": dict(_PANTS, fit="straight"),
    "pants-tapered": dict(_PANTS, fit="tapered"),
    # styles with their own leg shape (ignore the fit): cuffed above the ankle; sweatpants = looser jogger
    "pants-jogger": dict(_PANTS, cuts=jogger_cuts, fit="jogger"),
    "pants-sweat": dict(_PANTS, cuts=jogger_cuts, fit="sweat"),
    # shorts: own shape per style (the app ignores the fit), hem height + flare per style (lib/shell.py flare_legs:
    # without one the hem hugged the thigh like bike shorts), own detail map, no sock clearance
    "shorts-chino": dict(_PANTS, cuts=lambda J: shorts_cuts(J, 0.10), over_socks=False, detail="chino", fit=("flare", 0.07, 0.10)),
    "shorts-cargo": dict(_PANTS, cuts=lambda J: shorts_cuts(J, 0.05), over_socks=False, detail="shorts-cargo", fit=("flare", 0.10, 0.05)),
    "shorts-sport": dict(_PANTS, cuts=lambda J: shorts_cuts(J, 0.15), over_socks=False, fit=("flare", 0.15, 0.15)),
    "tee-crew": dict(_TOP, cuts=tee_crew_cuts),
    "tee-vneck": dict(_TOP, cuts=tee_vneck_cuts),
    "tee-scoop": dict(_TOP, cuts=tee_scoop_cuts),
    "tee-longsleeve": dict(_TOP, cuts=tee_longsleeve_cuts),
    "tank": dict(_TOP, cuts=tank_cuts),
    # henley = crew + placket/buttons drawn in its own detail map (scripts/detail-textures.ts)
    "tee-henley": dict(_TOP, cuts=tee_crew_cuts, detail="henley"),
    # polo: crew neckline + a folded collar mesh (lib/collar.py) open at the front over the 2-button placket
    "polo-short": dict(_TOP, cuts=tee_crew_cuts, detail="polo", collar=_POLO_COLLAR),
    "polo-long": dict(_TOP, cuts=tee_longsleeve_cuts, detail="polo", collar=_POLO_COLLAR),
    # high necks: the body cut under the chin (ChinPlane); the check also looks for fabric inside the head
    "turtleneck": dict(_TOP, cuts=turtleneck_cuts),
    "mockneck": dict(_TOP, cuts=mockneck_cuts),
    # pocket/seam maps drawn in the pants detail UV (TEXCOORD_1) by scripts/build-material-textures.ts; the hip area is
    # the same for every leg fit, so one map per style serves every pants-* shape
    "detail-jeans": dict(slot="bottom", kind="detail", method="detail"),
    "detail-chino": dict(slot="bottom", kind="detail", method="detail"),
    "detail-slacks": dict(slot="bottom", kind="detail", method="detail"),
    "detail-cargo": dict(slot="bottom", kind="detail", method="detail"),
}


# leg-fit shapes: the ones a detail-* style is drawn on (styles with their own leg shape, e.g. jogger, are not)
LEG_FITS = [k for k, v in SHAPES.items() if v["slot"] == "bottom" and v.get("cuts") is pants_cuts]


def deps(keys):
    """`keys` plus the shapes they are layered over (built but not necessarily exported)."""
    out = set(keys)
    changed = True
    while changed:
        changed = False
        for k in list(out):
            o = SHAPES[k].get("over")
            if o and o[0] not in out: out.add(o[0]); changed = True
            if SHAPES[k]["method"] == "detail":  # maps reference every leg-fit shape
                for s in LEG_FITS:
                    if s not in out: out.add(s); changed = True
            if SHAPES[k].get("over_socks"):
                for s, v in SHAPES.items():
                    if v["method"] == "mhclo" and s not in out: out.add(s); changed = True
    return [k for k in SHAPES if k in out]
