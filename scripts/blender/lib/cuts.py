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


def tee_crew_cuts(J):
    return [_hem(J), _crew_neck(J), _head(J), *_sleeves(J, 0.45)]


def pants_cuts(J):
    return [Plane("waist", Vector((0, 0, J["pelvis"].z + 0.07)), _n(0, 0, 1)),
            Plane("ankle", Vector((0, 0, (J["l-ankle"].z + J["r-ankle"].z) / 2 + 0.03)), _n(0, 0, -1))]


# ---------- registry ----------
# method: shell = cut from the body surface (garments) · mhclo = MakeHuman asset refit by MPFB (shoes)
# Order matters: shoes first (pants keep clear of their sock tube), then inner → outer layers.
# offset (m) from skin; smooth = laplacian passes; no_arms = drop arm vertices; min_skin = minimum distance from the
# skin; over = (shape worn under, gap kept above it); bridge = radius (m) over which cloth spans hollows.
_PANTS = dict(slot="bottom", kind="shape", method="shell", cuts=pants_cuts, offset=0.008, smooth=20, no_arms=True,
              min_skin=0.009, over=None, bridge=0.05, over_socks=True)
_TOP = dict(slot="top", kind="shape", method="shell", offset=0.012, smooth=20, no_arms=False, min_skin=0.014,
            over=("pants-skinny", 0.010), bridge=0.04)  # fitted over the skinny pants: all fits share the waist/hip
SHAPES = {
    "shoe-canvas-low": dict(slot="shoes", kind="shape", method="mhclo", src="shoes05", sole_h=0.022, sole_hex="#F2F0EA"),
    "shoe-derby": dict(slot="shoes", kind="shape", method="mhclo", src="shoes01", sole_h=0.012, sole_hex="#2B2420"),
    "pants-skinny": dict(_PANTS),
    "pants-straight": dict(_PANTS, fit="straight"),
    "tee-crew": dict(_TOP, cuts=tee_crew_cuts),
}


def deps(keys):
    """`keys` plus the shapes they are layered over (built but not necessarily exported)."""
    out = set(keys)
    changed = True
    while changed:
        changed = False
        for k in list(out):
            o = SHAPES[k].get("over")
            if o and o[0] not in out: out.add(o[0]); changed = True
            if SHAPES[k].get("over_socks"):
                for s, v in SHAPES.items():
                    if v["method"] == "mhclo" and s not in out: out.add(s); changed = True
    return [k for k in SHAPES if k in out]
