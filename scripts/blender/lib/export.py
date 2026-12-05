# UVs, simple materials, glb export and manifest.json (SA_BLUEPRINT §3.2).
import bpy, json, os, subprocess


def world_uv(ob):
    """Box-projected UVs in metres (1 UV unit = 1 m) so fabric tiles at a real-world size. No UI context needed."""
    me = ob.data; uv = me.uv_layers.active.data
    for p in me.polygons:
        n = p.normal; ax = max(range(3), key=lambda i: abs(n[i]))
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            uv[li].uv = (c.y, c.z) if ax == 0 else (c.x, c.z) if ax == 1 else (c.x, c.y)


DETAIL_V = (0.0, 1.20)  # detail UV v range (whole pants: below the range the texture would repeat) (m, base-state height) mapped to texture rows 1 → 0
DETAIL_V_TOP = (0.70, 1.60)  # tops (hem … neck; long sleeves reach the wrists at ≈ 0.8 m in the A-pose)


def detail_uv(ob, center_y, frame=None):
    """Second UV (TEXCOORD_1) for pants: u = angle around the body's vertical axis / π (front centre 0, sides ±0.5,
    back centre ±1) remapped to 0…1; v = base-state height remapped over DETAIL_V. Faces straddling the back centre get
    their negative side shifted by +2 so they don't interpolate across the whole texture (glTF splits those vertices).
    Tops use DETAIL_V_TOP (their own maps; the pants frame stops below the chest)."""
    lo, hi = frame or DETAIL_V
    import math
    me = ob.data; uv = me.uv_layers.new(name="Detail").data
    for p in me.polygons:
        us = []
        for li in p.loop_indices:
            c = me.vertices[me.loops[li].vertex_index].co
            us.append(math.atan2(c.x, -(c.y - center_y)) / math.pi)
        if max(us) - min(us) > 1: us = [u + 2 if u < 0 else u for u in us]
        for li, u in zip(p.loop_indices, us):
            z = me.vertices[me.loops[li].vertex_index].co.z
            uv[li].uv = ((u + 1) / 2, (z - lo) / (hi - lo))  # > 1 wraps (RepeatWrapping)


def simple_material(name, img_path, alpha=False):
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes["Principled BSDF"]
    if img_path and os.path.exists(img_path):
        t = nt.nodes.new("ShaderNodeTexImage"); t.image = bpy.data.images.load(img_path, check_existing=True)
        nt.links.new(t.outputs["Color"], b.inputs["Base Color"])
        if alpha: nt.links.new(t.outputs["Alpha"], b.inputs["Alpha"])
    b.inputs["Roughness"].default_value = 0.6
    if alpha and hasattr(m, "blend_method"): m.blend_method = "HASHED"
    return m


def proxy_texture(proxy_obj):
    for slot in proxy_obj.material_slots:
        if slot.material and slot.material.node_tree:
            for n in slot.material.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image and "diffuse" in (n.image.name + n.label + n.name).lower():
                    return bpy.path.abspath(n.image.filepath)
            for n in slot.material.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image: return bpy.path.abspath(n.image.filepath)
    return None


def export_glb(objs, path, morph_normals=True):
    """morph_normals=False (garments): the morphs grow the cloth radially / stretch it vertically, which barely turns its
    normals, and dropping the NORMAL targets saves ~⅓ of the file (polo-long was over the 250 KB NFR)."""
    for sc in bpy.data.scenes:  # selection is per view layer: clear it everywhere, not only in this scene
        for vl in sc.view_layers:
            for o in sc.objects:
                try: o.select_set(o in objs and sc == bpy.context.scene, view_layer=vl)
                except RuntimeError: pass
    bpy.context.view_layer.objects.active = objs[0]
    os.makedirs(os.path.dirname(path), exist_ok=True)
    for o in objs:  # web size: textures ≤ 1024 px (in memory only), WebP, meshopt geometry
        for slot in o.material_slots:
            if not (slot.material and slot.material.node_tree): continue
            for n in slot.material.node_tree.nodes:
                if n.type == "TEX_IMAGE" and n.image and max(n.image.size) > 1024:
                    w, h = n.image.size; f = 1024 / max(w, h); n.image.scale(int(w * f), int(h * f))
    bpy.ops.export_scene.gltf(filepath=path, export_format="GLB", use_selection=True, export_apply=False,
                              export_morph=True, export_morph_normal=morph_normals, export_skins=False, export_animations=False,
                              export_materials="EXPORT", export_yup=True, export_extras=True,
                              export_image_format="WEBP", export_image_quality=80,
                              export_meshopt_compression_enable=True, export_meshopt_extension="EXT_meshopt_compression")
    return os.path.getsize(path)


def git_sha(repo):
    try:
        return subprocess.run(["git", "rev-parse", "--short", "HEAD"], cwd=repo, capture_output=True, text=True).stdout.strip() or "unknown"
    except OSError:
        return "unknown"


def write_manifest(out_dir, repo, manifest, known=None):
    """Merge into an existing manifest (partial --only builds keep the other shapes). Shapes not in `known` (removed
    from SHAPES) are dropped, and .glb files under garments/ and shoes/ that no shape references are deleted."""
    path = os.path.join(out_dir, "manifest.json")
    old = {}
    if os.path.exists(path):
        with open(path, encoding="utf-8") as f: old = json.load(f)
    shapes = {**old.get("shapes", {}), **manifest["shapes"]}
    tex = {**old.get("shoeTextures", {}), **manifest.get("shoeTextures", {})}
    if known is not None:
        shapes = {k: v for k, v in shapes.items() if k in known}
        tex = {k: v for k, v in tex.items() if k in known}
        used = {v["file"] for v in shapes.values() if v.get("file")}
        for d in ("garments", "shoes"):
            folder = os.path.join(out_dir, d)
            if not os.path.isdir(folder): continue
            for name in os.listdir(folder):
                if name.endswith(".glb") and f"{d}/{name}" not in used: os.remove(os.path.join(folder, name))
    data = {**manifest, "version": 1, "generatedBy": f"scripts/blender/build.py@{git_sha(repo)}",
            "shapes": dict(sorted(shapes.items())), "shoeTextures": dict(sorted(tex.items()))}
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        json.dump(data, f, indent=2); f.write("\n")
    return data
