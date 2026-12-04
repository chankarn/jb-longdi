# Turnaround sheet per shape (US-46 AC2): 8 angles (0°, 45°, … 315°) in a 4×2 grid, 1600×900 px, of the body wearing
# the shape (tops also wear pants-straight), garment in neutral grey. → docs/phase2/renders/<key>.png
#   npm run 3d:render -- --only tee-crew,pants-slim [--mix heavy] [--elev 10] [--leg pants-skinny] [--out docs/phase2/renders]
import sys, os, json, math, bpy
import numpy as np
from mathutils import Vector

ARGV = globals().get("ARGV") or (sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else [])
def arg(name, default=None):
    return ARGV[ARGV.index(name) + 1] if name in ARGV else default
REPO = arg("--repo", os.getcwd())
DIR = os.path.join(REPO, "public", "3d")
OUT = os.path.join(REPO, arg("--out", os.path.join("docs", "phase2", "renders")))
MIXES = {"base": {}, "medium": {"weight_up": 1.0}, "heavy": {"weight_up": 2.0}, "heavy+short": {"weight_up": 2.0, "height_down": 1.0},
         "thin+tall": {"weight_down": 1.0, "height_up": 0.66}}
MIX = arg("--mix", "base")
ELEV = float(arg("--elev", "10"))
LEG = arg("--leg", "pants-straight")  # leg-fit shape detail styles are shown on
TILE_W, TILE_H = 400, 450


def clear():
    for o in list(bpy.data.objects): bpy.data.objects.remove(o, do_unlink=True)


def load(rel):
    before = set(bpy.context.scene.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(DIR, rel))
    return [o for o in bpy.context.scene.objects if o not in before and o.type == "MESH"]


def grey(objs, value=0.55):
    name = f"render_grey_{value}"
    m = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]; b.inputs["Base Color"].default_value = (value, value, value, 1); b.inputs["Roughness"].default_value = 0.8
    for o in objs:
        if not o.material_slots: o.data.materials.append(m); continue
        for s in o.material_slots:
            if not s.material.name.split(".")[0].endswith("_sole"): s.material = m


def detail_material(objs, maps, value=0.30):
    """Grey fabric × detail tone map (+ normal map) sampled through the second UV (the pants detail UV)."""
    m = bpy.data.materials.new("render_detail"); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.8
    uvn = nt.nodes.new("ShaderNodeUVMap")
    tone = nt.nodes.new("ShaderNodeTexImage"); tone.image = bpy.data.images.load(os.path.join(DIR, maps["tone"]))
    nrm = nt.nodes.new("ShaderNodeTexImage"); nrm.image = bpy.data.images.load(os.path.join(DIR, maps["normal"])); nrm.image.colorspace_settings.name = "Non-Color"
    nmap = nt.nodes.new("ShaderNodeNormalMap")
    mul = nt.nodes.new("ShaderNodeMix"); mul.data_type = "RGBA"; mul.blend_type = "MULTIPLY"; mul.inputs["Factor"].default_value = 1.0
    mul.inputs[6].default_value = (value, value, value, 1)
    nt.links.new(uvn.outputs["UV"], tone.inputs["Vector"]); nt.links.new(uvn.outputs["UV"], nrm.inputs["Vector"])
    nt.links.new(tone.outputs["Color"], mul.inputs[7]); nt.links.new(mul.outputs[2], b.inputs["Base Color"])
    nt.links.new(nrm.outputs["Color"], nmap.inputs["Color"]); nt.links.new(nmap.outputs["Normal"], b.inputs["Normal"])
    for o in objs:
        uvn.uv_map = o.data.uv_layers[1].name; nmap.uv_map = o.data.uv_layers[1].name
        o.data.materials.clear(); o.data.materials.append(m)


def set_mix(mix):
    for o in bpy.context.scene.objects:
        if o.type == "MESH" and o.data.shape_keys:
            for kb in o.data.shape_keys.key_blocks[1:]:
                kb.slider_max = 4; kb.value = mix.get(kb.name, 0.0)


def setup(height):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in [e.identifier for e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items] else "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = TILE_W, TILE_H
    sc.render.film_transparent = False
    sc.view_settings.view_transform = "Standard"
    sc.world = sc.world or bpy.data.worlds.new("w"); sc.world.use_nodes = True
    sc.world.node_tree.nodes["Background"].inputs["Color"].default_value = (0.96, 0.94, 0.92, 1)
    sc.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 0.35
    for name, rot, e in (("key", (50, 0, 35), 1.4), ("fill", (60, 0, -60), 0.45), ("rim", (60, 0, 180), 0.9)):
        L = bpy.data.lights.new(name, "SUN"); L.energy = e
        o = bpy.data.objects.new(name, L); o.rotation_euler = [math.radians(a) for a in rot]; sc.collection.objects.link(o)
    cam = bpy.data.cameras.new("cam"); cam.type = "ORTHO"; cam.ortho_scale = height * 1.15
    co = bpy.data.objects.new("cam", cam); sc.collection.objects.link(co); sc.camera = co
    return co


def aim(co, az_deg, height):
    target = Vector((0, 0, height / 2)); d = 6.0
    az, el = math.radians(az_deg), math.radians(ELEV)
    co.location = target + Vector((math.sin(az) * math.cos(el), -math.cos(az) * math.cos(el), math.sin(el))) * d
    co.rotation_euler = (target - co.location).to_track_quat("-Z", "Y").to_euler()


def render_sheet(key, man):
    clear()
    load(man["body"]["file"])
    spec = man["shapes"][key]
    if spec["kind"] == "detail":  # detail maps shown on a leg-fit shape (straight unless --leg)
        detail_material(load(man["shapes"][LEG]["file"]), spec["maps"][LEG])
        spec = man["shapes"][LEG]
    else:
        worn = [key] + (["pants-straight"] if spec["slot"] == "top" and "pants-straight" in man["shapes"] else [])
        if spec["slot"] in ("shoes",) and "boxers" in man["shapes"]: worn.append("boxers")
        for i, k in enumerate(worn):
            objs = load(man["shapes"][k]["file"])
            if i == 0 and man["shapes"][k].get("detail"): detail_material(objs, man["shapes"][k]["detail"])  # own map
            else: grey(objs, 0.30 if i == 0 else 0.62)  # the shape darker than its companion
    for o in bpy.context.scene.objects:
        if o.name.split(".")[0] == "feet" and spec["slot"] == "shoes": o.hide_render = True
    set_mix(MIXES[MIX])
    height = max(v.co.z for o in bpy.context.scene.objects if o.type == "MESH" for v in o.data.vertices) + 0.2
    co = setup(height)
    sheet = np.zeros((TILE_H * 2, TILE_W * 4, 4), dtype=np.float32)
    tmp = os.path.join(OUT, f"_{key}_tile.png")
    for i, az in enumerate(range(0, 360, 45)):
        aim(co, az, height)
        bpy.context.scene.render.filepath = tmp
        bpy.ops.render.render(write_still=True)
        img = bpy.data.images.load(tmp, check_existing=False)
        px = np.array(img.pixels[:], dtype=np.float32).reshape(TILE_H, TILE_W, 4)
        r, c = divmod(i, 4)
        sheet[(1 - r) * TILE_H:(2 - r) * TILE_H, c * TILE_W:(c + 1) * TILE_W] = px  # pixel rows start at the bottom
        bpy.data.images.remove(img)
    os.remove(tmp)
    out = bpy.data.images.new(f"sheet_{key}", TILE_W * 4, TILE_H * 2, alpha=True)
    out.pixels[:] = sheet.ravel()
    suffix = ("" if MIX == "base" and ELEV == 10 else f".{MIX}.e{int(ELEV)}") + ("" if LEG == "pants-straight" else f".{LEG}")
    out.filepath_raw = os.path.join(OUT, f"{key}{suffix}.png"); out.file_format = "PNG"; out.save()
    print("RENDER", out.filepath_raw)


def main():
    man = json.load(open(os.path.join(DIR, "manifest.json"), encoding="utf-8"))
    os.makedirs(OUT, exist_ok=True)
    keys = [k for k in (arg("--only") or "").split(",") if k] or [k for k, s in man["shapes"].items() if s["kind"] in ("shape", "detail")]
    for k in keys: render_sheet(k, man)


if __name__ == "__main__":
    main()
