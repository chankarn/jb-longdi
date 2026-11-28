# MPFB body in 5 morph states + head proxies + shoes refit per state; body/feet split; measurements for the manifest.
import os
from .common import H, STATES, PROXIES, coords, hull_perimeter, mpfb_data, macro
from .shoes import mhclo_path


def build_states(shoe_specs):
    """{state: (body, {proxy_type | 'shoe:<key>': obj})}."""
    data = mpfb_data()
    res = {}
    for name, (h, w) in STATES.items():
        body = H.create_human(macro_detail_dict=macro(h, w)); body.name = "S_" + name
        prox = {}
        for typ, rel in PROXIES:
            prox[typ] = H.add_mhclo_asset(os.path.join(data, rel), body, asset_type=typ, set_up_rigging=False, subdiv_levels=0)
        for key, cfg in shoe_specs.items():
            prox["shoe:" + key] = H.add_mhclo_asset(mhclo_path(cfg["src"]), body, asset_type="Clothes", set_up_rigging=False, subdiv_levels=0)
        res[name] = (body, prox)
    return res


def positions(st):
    return {k: coords(v[0]) for k, v in st.items()}


def body_vertices(base_body):
    gi = base_body.vertex_groups["body"].index
    return {v.index for v in base_body.data.vertices if any(g.group == gi and g.weight > 0.5 for g in v.groups)}


def blend(pos, s):
    """Base positions with the height morph at signed influence s (−1 = height_down 1 … +1 = height_up 1)."""
    tgt = pos["height_up"] if s > 0 else pos["height_down"]
    a = abs(s)
    return [b + (t - b) * a for b, t in zip(pos["base"], tgt)]


def measure_heights(pos, in_body, samples=(-1.0, -0.5, 0.0, 0.5, 1.0)):
    """[[s, cm]]: floor-to-crown height of the blended mesh (what the web app shows)."""
    out = []
    for s in samples:
        P = blend(pos, s); zs = [P[v].z for v in in_body]
        out.append([s, round((max(zs) - min(zs)) * 100, 2)])
    return out


def measure_girth(pos, in_body, J):
    """Waist girth (convex hull, 2 cm band 10 cm above the pelvis joint) at weight_up / weight_down vs base."""
    z0 = J["pelvis"].z + 0.10
    def girth(P): return hull_perimeter([(P[v].x, P[v].y) for v in in_body if abs(P[v].z - z0) < 0.01])
    g = girth(pos["base"])
    return {"up": round(girth(pos["weight_up"]) / g, 4), "down": round(girth(pos["weight_down"]) / g, 4)}
