# Folded shirt collar (polo, US-47 AC2) built from the neckline of a shell garment. Same topology on every morph state
# (one ring per neckline vertex), so the collar morphs with the shirt. Single surface, drawn double-sided by the app.
from mathutils import Vector
from mathutils.bvhtree import BVHTree

UP = Vector((0, 0, 1))


def neck_loop(faces, G0):
    """Ordered vertex indices of the highest boundary loop (the neckline) of a shell mesh."""
    count = {}
    for f in faces:
        for i, a in enumerate(f):
            b = f[(i + 1) % len(f)]
            e = (a, b) if a < b else (b, a)
            count[e] = count.get(e, 0) + 1
    nb = {}
    for (a, b), c in count.items():
        if c == 1: nb.setdefault(a, []).append(b); nb.setdefault(b, []).append(a)
    seen, loops = set(), []
    for start in nb:
        if start in seen: continue
        loop, prev, cur = [start], None, start
        seen.add(start)
        while True:
            nxt = [n for n in nb[cur] if n != prev and (n not in seen or (n == start and len(loop) > 2))]
            if not nxt or nxt[0] == start: break
            prev, cur = cur, nxt[0]; loop.append(cur); seen.add(cur)
        loops.append(loop)
    return max(loops, key=lambda l: sum(G0[i].z for i in l) / len(l))


def _outward(loop, P):
    c = sum((P[i] for i in loop), Vector()) / len(loop)
    out = []
    for i in loop:
        r = P[i] - c; r.z = 0
        out.append(r.normalized() if r.length > 1e-6 else Vector((0, -1, 0)))
    return c, out


def fold_collar(G, faces, stand=0.012, fall=0.035, gap=0.004, split_front=0.012, point=0.6):
    """G: {state: [Vector]} shell positions, faces: shell faces. Returns ({state: [Vector]}, faces) of the collar.
    Rings per neckline vertex: neckline → top of the stand → fold → mid fall → fall edge; the fall rings are pushed out
    to at least `gap` above the shirt surface of that state. `split_front` (m) opens the collar at the front centre;
    `point` lengthens the fall towards the front (collar points)."""
    loop = neck_loop(faces, G["base"])
    c0, _ = _outward(loop, G["base"])
    if split_front:  # polo: the collar ends either side of the placket → open strip starting after the gap
        keep = [abs(G["base"][i].x - c0.x) >= split_front or G["base"][i].y > c0.y for i in loop]
        cut = next(j for j in range(len(loop)) if not keep[j])
        while not keep[cut % len(loop)]: cut += 1
        order = [loop[(cut + j) % len(loop)] for j in range(len(loop))]
        loop = [i for i in order if keep[loop.index(i)]]
    closed = not split_front
    R = 5
    out_pos = {}
    for k, P in G.items():
        tree = BVHTree.FromPolygons(P, faces)
        _, rs = _outward(loop, P)
        def clear(q, r):
            loc, n, _, _ = tree.find_nearest(q)
            if loc is None: return q
            if n.dot(r) < 0: n = -n
            d = (q - loc).dot(n)
            return q if d >= gap else loc + n * gap
        pts = []
        for i, r in zip(loop, rs):
            p = P[i]
            front = max(0.0, -r.y)  # collar points: the fall is longer and spreads further at the front
            fl, sp = fall * (1 + point * front ** 2), 0.03 * (1 + point * front ** 2)
            pts += [p, p + UP * stand + r * 0.001, p + UP * (stand + 0.002) + r * 0.005,
                    clear(p + r * sp * 0.53 + UP * (stand - fl * 0.45), r), clear(p + r * sp + UP * (stand - fl), r)]
        out_pos[k] = pts
    n = len(loop)
    cf = []
    for j in range(n if closed else n - 1):
        a, b = j, (j + 1) % n
        for s in range(R - 1):
            cf.append([a * R + s, b * R + s, b * R + s + 1, a * R + s + 1])
    return out_pos, cf
