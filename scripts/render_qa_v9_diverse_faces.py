#!/usr/bin/env python3
"""
Renders a 4x4 high-res Close-Up Bust & Face QA Contact Sheet (`qa_v9_diverse_3d_faces_proof.png`)
across 16 diverse Original-IP heroes (covering meter rigs, 0.01-cm rigs, 4 heroines, blindfolds,
Oni half-masks, visors, mustaches, scars, freckles, tusks, & distinct jaw/eye silhouettes),
with `show_backface_culling = True` so inverted-hull `*_Outline` shells render as crisp anime ink lines!
"""

from __future__ import annotations

import json
import os
import subprocess
import tempfile

HERO_SAMPLES = [
    ("Ignis (Freckles & Flame)", "ignis_pyro_brawler"),
    ("Raizen (Scarred Demon Eye)", "raizen_jade_samurai"),
    ("Veyron (Curly Brow Smirk)", "veyron_sky_chevalier"),
    ("Seijuro (3D Blindfold)", "seijuro_gravity_kensai"),
    ("Morvain (3D Oni Half-Mask)", "morvain_crimson_lancer"),
    ("Vesper (3D Crimson Visor)", "vesper_crimson_puppeteer"),
    ("Atlas (3D Crescent Mustache)", "atlas_quake_patriarch"),
    ("Aurelion (3D Sovereign Stache)", "aurelion_supreme_sovereign"),
    ("Auron (0.01-Rig Paladin)", "auron_zenith_paladin"),
    ("Drakonis (0.01-Rig Dragon)", "drakonis_azure_drake"),
    ("Valen (Jotun Warpaint)", "valen_thunder_hammer"),
    ("Taidon (Broad Jaw & Tusks)", "taidon_tide_monk"),
    ("Lyra (Sparkle Heroine)", "lyra_storm_valkyrie"),
    ("Selene (Mystic Archivist)", "selene_astral_archivist"),
    ("Seraphina (Ruby Cat-Eye)", "seraphina_ruby_empress"),
    ("Astralia (0.01-Rig Valkyrie)", "astralia_eclipse_empress"),
]


def render_bust(glb_path: str, out_png: str) -> None:
    import bpy
    from mathutils import Vector

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    bpy.context.view_layer.update()

    # Sync Principled BSDF Base Color into `mat.diffuse_color` & enable backface culling so Workbench renders
    # both UV textures AND solid-colored 3D hair/props/outlines accurately!
    for mat in bpy.data.materials:
        mat.use_backface_culling = True
        if mat.use_nodes and mat.node_tree:
            bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
            if bsdf and "Base Color" in bsdf.inputs:
                bc = bsdf.inputs["Base Color"].default_value
                mat.diffuse_color = (bc[0], bc[1], bc[2], bc[3])
            else:
                em = next((n for n in mat.node_tree.nodes if n.type == "EMISSION"), None)
                if em and "Color" in em.inputs:
                    ec = em.inputs["Color"].default_value
                    mat.diffuse_color = (ec[0], ec[1], ec[2], 1.0)

    for obj in list(bpy.data.objects):
        if obj.type == "MESH" and ("icosphere" in obj.name.lower()):
            obj.hide_render = True
            obj.hide_viewport = True

    face_obj = next(
        (
            o
            for o in bpy.data.objects
            if o.type == "MESH"
            and ("AnimeFace" in o.name or "HeadFace" in o.name)
            and "outline" not in o.name.lower()
        ),
        None,
    )
    skull_obj = next(
        (
            o
            for o in bpy.data.objects
            if o.type == "MESH" and "InnerSkull" in o.name and "outline" not in o.name.lower()
        ),
        None,
    )
    if face_obj is None:
        return

    depsgraph = bpy.context.evaluated_depsgraph_get()
    face_eval = face_obj.evaluated_get(depsgraph)
    me_f = face_eval.to_mesh()
    f_pts = [face_eval.matrix_world @ v.co for v in me_f.vertices]
    face_eval.to_mesh_clear()
    f_center = sum(f_pts, Vector((0.0, 0.0, 0.0))) / len(f_pts)
    if skull_obj is not None and len(skull_obj.data.vertices) > 0:
        skull_eval = skull_obj.evaluated_get(depsgraph)
        me_s = skull_eval.to_mesh()
        s_pts = [skull_eval.matrix_world @ v.co for v in me_s.vertices]
        skull_eval.to_mesh_clear()
        s_center = sum(s_pts, Vector((0.0, 0.0, 0.0))) / len(s_pts)
        dxy = Vector((f_center.x - s_center.x, f_center.y - s_center.y, 0.0))
        fwd = dxy.normalized() if dxy.length > 1e-7 else Vector((0.0, -1.0, 0.0))
    else:
        fwd = Vector((0.0, -1.0, 0.0))

    zs = [p.z for p in f_pts]
    face_h = max(1e-6, max(zs) - min(zs))
    target = Vector((f_center.x, f_center.y, min(zs) + face_h * 0.44))
    lat = fwd.cross(Vector((0.0, 0.0, 1.0))).normalized()

    cam_data = bpy.data.cameras.new("QACam")
    cam_data.lens = 72.0
    cam_dist = face_h * 4.9
    cam_data.clip_start = max(1e-5, face_h * 0.2)
    cam_data.clip_end = max(10.0, face_h * 250.0)
    cam_obj = bpy.data.objects.new("QACam", cam_data)
    bpy.context.scene.collection.objects.link(cam_obj)
    cam_pos = target + fwd * cam_dist + lat * (face_h * 0.36) + Vector((0.0, 0.0, face_h * 0.14))
    cam_obj.location = cam_pos
    direction = (target - cam_pos).normalized()
    cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam_obj

    scene = bpy.context.scene
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.light = "STUDIO"
    scene.display.shading.color_type = "TEXTURE"
    scene.display.shading.show_backface_culling = True
    scene.display.shading.show_specular_highlight = False
    scene.display.shading.background_type = "VIEWPORT"
    scene.display.shading.background_color = (0.015, 0.022, 0.052)

    scene.render.resolution_x = 440
    scene.render.resolution_y = 480
    scene.render.filepath = out_png
    scene.render.image_settings.file_format = "PNG"
    bpy.ops.render.render(write_still=True)


def main() -> None:
    root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    out_grid = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v9_diverse_3d_faces_proof.png"

    with tempfile.TemporaryDirectory() as td:
        tiles = []
        for idx, (label, slug) in enumerate(HERO_SAMPLES):
            glb_p = os.path.join(root, f"public/models/heroes_orig/{slug}.glb")
            port_p = os.path.join(root, f"public/assets/portraits_orig/{slug}.jpg")
            png_p = os.path.join(td, f"tile_{idx:02d}.png")
            render_bust(glb_p, png_p)
            tiles.append((label, png_p, port_p))
            print(f"  Rendered [{idx + 1}/{len(HERO_SAMPLES)}] {label}", flush=True)

        stitch_py = os.path.join(td, "stitch.py")
        with open(stitch_py, "w") as sf:
            sf.write(
                """
import json, os, sys
from PIL import Image, ImageDraw

tiles = json.loads(sys.argv[1])
out_p = sys.argv[2]
cols, rows = 4, 4
tw, th = 440, 480
canvas = Image.new("RGB", (cols * tw, rows * th), (9, 13, 28))
draw = ImageDraw.Draw(canvas)

for i, (label, png_p, port_p) in enumerate(tiles):
    cx = (i % cols) * tw
    cy = (i // cols) * th
    if os.path.exists(png_p):
        im = Image.open(png_p).convert("RGB")
        canvas.paste(im, (cx, cy))
    if os.path.exists(port_p):
        pm = Image.open(port_p).convert("RGB").resize((100, 125), Image.Resampling.LANCZOS)
        canvas.paste(pm, (cx + 10, cy + 10))
        draw.rectangle([cx + 9, cy + 9, cx + 111, cy + 136], outline=(245, 196, 81), width=2)
    draw.rectangle([cx, cy + th - 34, cx + tw, cy + th], fill=(6, 10, 22))
    draw.text((cx + 12, cy + th - 23), label, fill=(248, 250, 252))
    draw.rectangle([cx, cy, cx + tw - 1, cy + th - 1], outline=(38, 52, 88), width=1)

canvas.save(out_p)
"""
            )
        subprocess.run(["/usr/bin/python3", stitch_py, json.dumps(tiles), out_grid], check=True)
    print(f"Saved 16-hero diverse 3D face QA proof to {out_grid}", flush=True)


if __name__ == "__main__":
    main()
