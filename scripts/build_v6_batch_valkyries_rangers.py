#!/usr/bin/env python3
"""Studio v6 Batch B — Valkyries, Sorceresses, Empresses & Rangers (20 Rigged 3D GLBs).

Rebuilds all 20 3D rigged `.glb` models for **Lyra**, **Selene**, **Seraphina**, and **Zephyr**
to the full Studio v6 Original-IP 3D Anime standard:
  - Heroes (`public/models/heroes_orig/` — 7 GLBs):
      1. `nami_pre_ts.glb`     -> Lyra (Sky-Current Navigator)
      2. `nami_storm.glb`      -> Lyra (Tempest Valkyrie)
      3. `robin_pre_ts.glb`    -> Selene (Astral Archivist)
      4. `robin_fishman.glb`   -> Selene (Night-Lotus Sorceress)
      5. `boa_empress.glb`     -> Seraphina (Serpent-Star Empress)
      6. `usopp_sogeking.glb`  -> Zephyr (Hawk-Star Marksman)
      7. `usopp_fishman.glb`   -> Zephyr (Sylvan Deadeye)
  - Outfits (`public/models/outfits_orig/` — 13 GLBs):
      8.  `nami_bikini_summer.glb`       -> Lyra Coral Valkyrie Tunic
      9.  `nami_onigashima_kunoichi.glb` -> Lyra Cloudblade Kunoichi Armor
      10. `nami_elbaf_valkyrie.glb`      -> Lyra Jotun Storm-Valkyrie
      11. `nami_whole_cake_pink.glb`     -> Lyra Crystal Rose Dress-Armor
      12. `robin_summer_resort.glb`      -> Selene Solaria Resort Mage
      13. `robin_wano_geisha.glb`        -> Selene Cloudblade Shrine Priestess
      14. `robin_elbaf_scholar.glb`      -> Selene Jotun Rune-Scholar
      15. `robin_demonio_armor.glb`      -> Selene Abyssal Wing Avatar
      16. `robin_holiday_violet.glb`     -> Selene Prism Royal Violet
      17. `boa_summer_empress.glb`       -> Seraphina Golden Sun-Empress
      18. `boa_amazon_purple.glb`        -> Seraphina Amethyst Sovereign
      19. `boa_stampede_gown.glb`        -> Seraphina Astral Gala Empress
      20. `usopp_egghead_ssg.glb`        -> Zephyr Neo-Aether Sniper Armor

Strict Safety Isolation:
  - Writes ONLY to `public/models/heroes_orig/`, `public/models/outfits_orig/`,
    `/tmp/v6_qa_batch_b/`, and the QA sheet `qa_v6_3d_valkyries_rangers.png`.
  - NEVER touches `dist/`, `public/models/heroes/`, `public/models/outfits/`,
    `public/assets/portraits/`, or `public/assets/portraits_orig/`.
"""

from __future__ import annotations

import math
import os
import sys
import time

import bmesh
import bpy
import numpy as np
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v6_kit as v6  # noqa: E402

WORK_DIR = "/tmp/v6_qa_batch_b"
QA_GRID = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v6_3d_valkyries_rangers.png"

EXTRA_FORBIDDEN_PREFIXES = (
    os.path.abspath(os.path.join(v6.ROOT_DIR, "public/assets/portraits_orig")) + os.sep,
)


def assert_batch_b_safe_out(path: str) -> str:
    ap = v6.assert_safe_out(path)
    if any(ap.startswith(p) for p in EXTRA_FORBIDDEN_PREFIXES):
        raise RuntimeError(f"SAFETY BLOCK: Refusing to touch portraits_orig path {ap}")
    return ap


# =============================================================================
# Surgical Geometry, Rig & Solid-Material Helpers for Batch B Edge Cases
# =============================================================================

def delete_faces_by_material_names(obj: bpy.types.Object, mat_names: set[str]) -> int:
    if obj is None or obj.type != "MESH":
        return 0
    low_targets = {m.lower() for m in mat_names}
    bad_slots = {i for i, m in enumerate(obj.data.materials) if m and m.name.lower() in low_targets}
    if not bad_slots:
        return 0
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.faces.ensure_lookup_table()
    del_f = [f for f in bm.faces if f.material_index in bad_slots]
    n_del = len(del_f)
    if del_f and n_del < len(bm.faces):
        bmesh.ops.delete(bm, geom=del_f, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose and len(loose) < len(bm.verts):
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return n_del


def delete_verts_by_bone_names(obj: bpy.types.Object, bone_names: set[str], thresh: float = 0.36) -> int:
    if obj is None or obj.type != "MESH":
        return 0
    vgs = [g.name for g in obj.vertex_groups]
    target_gis = {i for i, nm in enumerate(vgs) if nm in bone_names}
    if not target_gis:
        return 0
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    dlay = bm.verts.layers.deform.active
    if dlay is None:
        bm.free()
        return 0
    del_v = []
    for v in bm.verts:
        dv = v[dlay]
        w = sum(wt for gi, wt in dv.items() if gi in target_gis)
        if w >= thresh:
            del_v.append(v)
    n_del = len(del_v)
    if del_v and n_del < len(bm.verts):
        bmesh.ops.delete(bm, geom=del_v, context="VERTS")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose and len(loose) < len(bm.verts):
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return n_del


def trim_tripo_cranium_box(
    obj: bpy.types.Object,
    x_min: float,
    x_max: float,
    y_min: float,
    y_max: float,
    z_min: float,
    protect_arm_bones: bool = True,
) -> int:
    """Surgically remove lower chin/jaw/earring/topknot vertices on 16-bone Tripo meshes where `head` weight < 0.12."""
    if obj is None or obj.type != "MESH":
        return 0
    vgs = [g.name.lower() for g in obj.vertex_groups]
    arm_gis = {
        i for i, nm in enumerate(vgs)
        if protect_arm_bones and any(k in nm for k in ("arm", "fore", "hand"))
    }
    mw = obj.matrix_world
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    bm.verts.ensure_lookup_table()
    dlay = bm.verts.layers.deform.active
    del_v = []
    for v in bm.verts:
        wp = mw @ v.co
        if x_min <= wp.x <= x_max and y_min <= wp.y <= y_max and wp.z >= z_min:
            pw = 0.0
            if dlay is not None and arm_gis:
                dv = v[dlay]
                pw = sum(wt for gi, wt in dv.items() if gi in arm_gis)
            if pw < 0.25:
                del_v.append(v)
    n_del = len(del_v)
    if del_v and n_del < len(bm.verts):
        bmesh.ops.delete(bm, geom=del_v, context="VERTS")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose and len(loose) < len(bm.verts):
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return n_del


def realign_boa_amazon_purple_to_minus_y(arm: bpy.types.Object) -> None:
    """Rotate `boa_amazon_purple` Tripo mesh -90 deg CW around Z (`+X` front -> `-Y` front)
    and rebind smooth body/limb weights while restricting `head` weight strictly to the central
    cranium so the coiled guardian serpent arch stays 100% intact!
    """
    bpy.context.view_layer.update()
    tripo_obj = next((o for o in bpy.data.objects if o.type == "MESH" and "tripo" in o.name.lower()), None)
    if tripo_obj is None:
        return

    mw = tripo_obj.matrix_world
    inv_mw = mw.inverted()
    bm = bmesh.new()
    bm.from_mesh(tripo_obj.data)
    for v in bm.verts:
        w = mw @ v.co
        # -90 deg CW around Z: (+X front -> -Y front, +Y left -> +X left)
        v.co = inv_mw @ Vector((w.y, -w.x, w.z))
    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    bm.to_mesh(tripo_obj.data)
    bm.free()
    tripo_obj.data.update()
    v6.set_smooth(tripo_obj)

    # Recompute clean inverse-distance weights to the 16-bone `-Y` armature, isolating `head` strictly to skull box
    # Also taper the `-X` canon Salome skull-head protrusion (`x < -0.26, z >= 1.00`) into a sleek crystal dragon spire!
    mw = tripo_obj.matrix_world
    inv_mw = mw.inverted()
    bm2 = bmesh.new()
    bm2.from_mesh(tripo_obj.data)
    for v in bm2.verts:
        wp = mw @ v.co
        if wp.x < -0.26 and wp.z >= 0.98:
            t_sp = min(1.0, (wp.z - 0.98) / 0.68)
            shrink = max(0.08, 1.0 - 0.88 * (t_sp ** 1.15))
            cx_s, cy_s = -0.44, 0.14
            wp_new = Vector((cx_s + (wp.x - cx_s) * shrink, cy_s + (wp.y - cy_s) * shrink, wp.z))
            v.co = inv_mw @ wp_new
    bmesh.ops.recalc_face_normals(bm2, faces=list(bm2.faces))
    bm2.to_mesh(tripo_obj.data)
    bm2.free()
    tripo_obj.data.update()

    amw = arm.matrix_world
    body_Segs: list[tuple[str, Vector, Vector]] = []
    for b in arm.data.bones:
        if b.name.lower() == "head":
            continue
        p0 = amw @ b.head_local
        p1 = amw @ b.tail_local
        body_Segs.append((b.name, p0, p1))

    head_bn = next((b.name for b in arm.data.bones if b.name.lower() == "head"), "head")
    tripo_obj.vertex_groups.clear()
    vg_map: dict[str, bpy.types.VertexGroup] = {}

    def get_vg(nm: str) -> bpy.types.VertexGroup:
        g = vg_map.get(nm)
        if g is None:
            g = tripo_obj.vertex_groups.new(name=nm)
            vg_map[nm] = g
        return g

    def seg_dist(pt: Vector, a: Vector, b: Vector) -> float:
        ab = b - a
        l2 = ab.length_squared
        if l2 < 1e-8:
            return (pt - a).length
        t = max(0.0, min(1.0, (pt - a).dot(ab) / l2))
        return (pt - (a + ab * t)).length

    for v in tripo_obj.data.vertices:
        wp = mw @ v.co
        if abs(wp.x - 0.015) <= 0.21 and -0.28 <= wp.y <= 0.08 and wp.z >= 1.435:
            get_vg(head_bn).add([v.index], 1.0, "REPLACE")
            continue
        dists = []
        for bnm, s0, s1 in body_Segs:
            d = seg_dist(wp, s0, s1)
            dists.append((bnm, 1.0 / (max(d, 0.025) ** 2.6)))
        dists.sort(key=lambda kv: -kv[1])
        top = dists[:3]
        tot = sum(w for _, w in top) or 1.0
        for bnm, w in top:
            get_vg(bnm).add([v.index], w / tot, "REPLACE")

    bpy.context.view_layer.update()


def seamless_heal_uv_boxes(work_dir: str, prefix: str, boxes: list[tuple[float, float, float, float]]) -> None:
    """Seamlessly heal canon tattoos / SSG text boxes using local neighbor-ring median before palette restyling."""
    if not boxes:
        return
    import json as _json
    os.makedirs(work_dir, exist_ok=True)
    bjson = _json.dumps(boxes)
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4 or "orig_" in img.name.lower():
            continue
        src_p = os.path.join(work_dir, f"{prefix}_heal_src_{idx}.png")
        dst_p = os.path.join(work_dir, f"{prefix}_heal_dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue
        v6.run_pil(f"""
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

im = Image.open({src_p!r}).convert("RGBA")
W, H = im.size
arr = np.array(im, dtype=np.float32)
for x0, y0, x1, y1 in json.loads({bjson!r}):
    ix0, iy0 = max(0, int(x0 * W)), max(0, int(y0 * H))
    ix1, iy1 = min(W, int(x1 * W)), min(H, int(y1 * H))
    pad = max(6, int(0.014 * max(W, H)))
    ox0, oy0 = max(0, ix0 - pad), max(0, iy0 - pad)
    ox1, oy1 = min(W, ix1 + pad), min(H, iy1 + pad)
    rm = np.ones((oy1 - oy0, ox1 - ox0), dtype=bool)
    rm[(iy0 - oy0):(iy1 - oy0), (ix0 - ox0):(ix1 - ox0)] = False
    rpx = arr[oy0:oy1, ox0:ox1][rm]
    if len(rpx) > 0:
        med = np.median(rpx[:, :3], axis=0)
        fc = (int(med[0]), int(med[1]), int(med[2]), 255)
        pm = Image.new("L", (W, H), 0)
        ImageDraw.Draw(pm).rectangle([(ix0, iy0), (ix1, iy1)], fill=255)
        pm = pm.filter(ImageFilter.GaussianBlur(max(4, pad // 2)))
        im.paste(Image.new("RGBA", (W, H), fc), (0, 0), pm)
im.save({dst_p!r})
""")
        healed = v6.load_packed_image(dst_p, f"{img.name}_healed")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = healed
        if img.users == 0:
            bpy.data.images.remove(img)


def recolor_solid_materials(color_map: dict[str, tuple[str, float, float]]) -> None:
    """Harmonize non-textured solid garment/prop materials (works both before and after `Orig_{prefix}_Mat_` rename)."""
    if not color_map:
        return
    for mat in bpy.data.materials:
        if not mat.use_nodes:
            continue
        has_tex = any(n.type == "TEX_IMAGE" and n.image is not None for n in mat.node_tree.nodes)
        if has_tex:
            continue
        ml = mat.name.lower()
        for key, (hex_col, rough, metal) in color_map.items():
            if key.lower() in ml:
                lin = v6.hex_lin(hex_col)
                for n in mat.node_tree.nodes:
                    if n.type == "BSDF_PRINCIPLED":
                        n.inputs["Base Color"].default_value = lin
                        n.inputs["Roughness"].default_value = rough
                        n.inputs["Metallic"].default_value = metal
                    elif n.type == "EMISSION":
                        n.inputs["Color"].default_value = lin
                break


def slim_and_armor_usopp_dome_shoes(prefix: str, boot_hex: str) -> None:
    """Taper oversized canon Egghead dome-clogs (`Object_23`, `Object_29`) into sleek tactical ranger boots!"""
    boot_mat = v6.make_solid_mat(f"Orig_{prefix}_TacticalBootShell", boot_hex, roughness=0.52, metallic=0.22)
    for nm in ("Object_23", "Object_29"):
        o = bpy.data.objects.get(nm)
        if o is None or o.type != "MESH" or len(o.data.vertices) == 0:
            continue
        mw = o.matrix_world
        inv = mw.inverted()
        pts = [mw @ v.co for v in o.data.vertices]
        cx = 0.5 * (min(p.x for p in pts) + max(p.x for p in pts))
        cy = 0.5 * (min(p.y for p in pts) + max(p.y for p in pts))
        for v in o.data.vertices:
            wp = mw @ v.co
            wp.x = cx + (wp.x - cx) * 0.62
            wp.y = cy + (wp.y - cy) * 0.66
            v.co = inv @ wp
        o.data.update()
        o.data.materials.clear()
        o.data.materials.append(boot_mat)


def polish_female_face_contrast(work_dir: str, prefix: str) -> None:
    """Prevent pale porcelain female face cheeks from blowing out to pure white under Cycles key lighting."""
    face_png = os.path.join(work_dir, f"{prefix}_v6_face.png")
    if not os.path.exists(face_png):
        return
    v6.run_pil(f"""
import numpy as np
from PIL import Image

im = Image.open({face_png!r}).convert("RGB")
arr = np.asarray(im, dtype=np.float32)
lum = 0.299 * arr[..., 0] + 0.587 * arr[..., 1] + 0.114 * arr[..., 2]
# Warm-tone ultra-bright skin pixels (lum > 185 & warm R>=B) while keeping eye whites (top-left box) & dark ink untouched!
H, W = lum.shape
yy, xx = np.mgrid[0:H, 0:W]
in_eye_white = (xx < int(W * 0.34)) & (yy < int(H * 0.62)) & (arr[..., 2] >= arr[..., 0] - 8.0)
bright_skin = (~in_eye_white) & (lum > 175.0) & (arr[..., 0] > arr[..., 2] + 6.0)
if np.any(bright_skin):
    t = np.clip((lum[bright_skin] - 175.0) / 80.0, 0.0, 1.0)[:, None]
    target = arr[bright_skin] * np.array([0.92, 0.85, 0.80], dtype=np.float32)[None, :]
    arr[bright_skin] = arr[bright_skin] * (1.0 - 0.78 * t) + target * (0.78 * t)
Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGB").save({face_png!r})
""")
    mat = bpy.data.materials.get(f"Orig_{prefix}_FaceMat")
    if mat and mat.use_nodes:
        reloaded = v6.load_packed_image(face_png, f"orig_{prefix}_face_tex_polished")
        for nd in mat.node_tree.nodes:
            if nd.type == "TEX_IMAGE":
                nd.image = reloaded


def attach_slim_tripo_valkyrie_bodice_and_skirt(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    cuirass_hex: str,
    skirt_hex: str,
    belt_hex: str,
    trim_hex: str,
    glow_hex: str,
    torso_cx: float,
    torso_cy: float,
    add_pauldrons: bool = True,
    skirt_len_ratio: float = 0.25,
) -> list[bpy.types.Object]:
    """Build an hourglass-contoured 3D Valkyrie/Empress bodice + storm collar + pleated split battle skirt
    for single-mesh Tripo heroines whose fused capes/serpents/bows would otherwise inflate `_measure_torso_slices`.
    """
    H = lm["height"]
    fwd_y = lm["fwd_y"]
    z_low = lm["pelvis_pos"].z + H * 0.015
    z_high = lm["neck_pos"].z - H * 0.022
    if z_high <= z_low + H * 0.08:
        z_low = lm["bbox_min"].z + H * 0.50
        z_high = lm["bbox_min"].z + H * 0.77

    src_meshes = [o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()]
    torso_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("spine", "chest", "hips", "pelvis"))
    } or None
    lower_allowed = {
        b.name for b in arm.data.bones
        if any(k in b.name.lower() for k in ("hips", "pelvis", "thigh", "spine"))
    } or None

    armor_mat = v6.make_solid_mat(f"Orig_{prefix}_CuirassMat", cuirass_hex, roughness=0.52, metallic=0.20)
    trim_mat = v6.make_solid_mat(f"Orig_{prefix}_TrimMat", trim_hex, roughness=0.36, metallic=0.58)
    glow_mat = v6.make_solid_mat(f"Orig_{prefix}_CoreGlowMat", glow_hex, roughness=0.22, emission_hex=glow_hex, emission_strength=1.55)
    belt_mat = v6.make_solid_mat(f"Orig_{prefix}_BeltMat", belt_hex, roughness=0.54)
    skirt_mat = v6.make_solid_mat(f"Orig_{prefix}_SkirtMat", skirt_hex, roughness=0.70, double_sided=True)

    # Hourglass anatomical Valkyrie profile: slim waist -> full bust coverage -> tapered collarbone
    profile = [
        (0.00, 0.086, 0.074),
        (0.18, 0.076, 0.066),
        (0.38, 0.080, 0.072),
        (0.60, 0.100, 0.092),
        (0.78, 0.103, 0.094),
        (1.00, 0.086, 0.072),
    ]
    n_sl = len(profile)
    n_ang = 24
    bm_c = bmesh.new()
    bm_t = bmesh.new()
    bm_g = bmesh.new()

    rings: list[list[bmesh.types.BMVert]] = []
    slices: list[tuple[float, float, float, float]] = []
    for t, rx_m, ry_m in profile:
        rx = H * rx_m
        ry = H * ry_m
        zc = z_low + (z_high - z_low) * t
        slices.append((torso_cx, torso_cy, rx, ry))
        ring = []
        for k in range(n_ang):
            ang = 2.0 * math.pi * k / n_ang
            front_fac = max(0.0, math.cos(ang))
            bust_sculpt = H * 0.011 * math.sin(t * math.pi) * (front_fac ** 2) * (0.65 + 0.35 * abs(math.sin(ang * 2.0)))
            px = torso_cx + (rx + bust_sculpt * 0.35) * math.sin(ang)
            py = torso_cy + fwd_y * ((ry + bust_sculpt) * math.cos(ang))
            ring.append(bm_c.verts.new(Vector((px, py, zc))))
        rings.append(ring)

    for i in range(n_sl - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(n_ang):
            kn = (k + 1) % n_ang
            bm_c.faces.new((r0[k], r0[kn], r1[kn], r1[k]))
    bmesh.ops.recalc_face_normals(bm_c, faces=list(bm_c.faces))

    for r_idx in (0, n_sl - 1):
        r_pts = [v.co.copy() for v in rings[r_idx]]
        v6.add_tube(bm_t, r_pts, [H * 0.0055] * len(r_pts), n_sides=8, closed=True)

    mid_sl = slices[4]
    core_p = Vector((mid_sl[0], mid_sl[1] + fwd_y * (mid_sl[3] + H * 0.014), z_low + (z_high - z_low) * 0.74))
    v6.add_ellipsoid(bm_t, core_p, Vector((H * 0.026, H * 0.011, H * 0.026)), u_seg=16, v_seg=10)
    v6.add_ellipsoid(bm_g, core_p + Vector((0, fwd_y * H * 0.005, 0)), Vector((H * 0.017, H * 0.009, H * 0.017)), u_seg=14, v_seg=10)

    top_sl = slices[-1]
    bot_sl = slices[1]
    for s in (-1, 1):
        sh_p = Vector((top_sl[0] + s * top_sl[2] * 0.78, top_sl[1] + fwd_y * top_sl[3] * 0.62, z_high - H * 0.004))
        hip_p = Vector((bot_sl[0] + s * bot_sl[2] * 0.44, bot_sl[1] + fwd_y * bot_sl[3] * 0.88, z_low + H * 0.014))
        v6.add_tube(bm_t, [sh_p, core_p, hip_p], [H * 0.006, H * 0.007, H * 0.005], n_sides=8, cap_ends=True)

    # Upturned Imperial Back-Collar
    col_r = []
    top_col_pts = []
    rx_c, ry_c = H * 0.056, H * 0.054
    for iz in range(4):
        tz = iz / 3.0
        row = []
        for ia in range(17):
            a = math.radians(-110 + 220 * (ia / 16.0))
            fl = H * 0.018 * (tz ** 1.25)
            x = torso_cx + (rx_c + fl) * math.sin(a)
            y = torso_cy - fwd_y * (ry_c + fl) * math.cos(a)
            z = z_high - H * 0.006 + H * 0.060 * (0.72 + 0.32 * max(0.0, math.cos(a))) * tz
            row.append(bm_c.verts.new(Vector((x, y, z))))
            if iz == 3:
                top_col_pts.append(Vector((x, y, z)))
        col_r.append(row)
    for iz in range(3):
        for ia in range(16):
            bm_c.faces.new((col_r[iz][ia], col_r[iz][ia + 1], col_r[iz + 1][ia + 1], col_r[iz + 1][ia]))
    bmesh.ops.recalc_face_normals(bm_c, faces=list(bm_c.faces))
    v6.add_tube(bm_t, top_col_pts, [H * 0.0048] * len(top_col_pts), n_sides=8, cap_ends=True)

    created: list[bpy.types.Object] = []
    if add_pauldrons:
        for s_lbl, sx_dir in (("L", 1.0), ("R", -1.0)):
            bm_p = bmesh.new()
            bm_pt = bmesh.new()
            base_px = torso_cx + sx_dir * (top_sl[2] * 1.02)
            base_py = torso_cy
            base_pz = z_high - H * 0.008
            rad_x, rad_y = H * 0.055, H * 0.054
            grid_p, rim_pts = [], []
            for iu in range(9):
                au = math.radians(-82 + 164 * (iu / 8.0))
                col_v = []
                for iv in range(5):
                    tv = iv / 4.0
                    x = base_px + sx_dir * rad_x * tv
                    y = base_py + rad_y * math.sin(au) * (0.82 + 0.24 * tv)
                    z = base_pz + H * 0.024 * math.cos(au) * (1.0 - 0.45 * tv) - H * 0.016 * (tv ** 1.4)
                    col_v.append(bm_p.verts.new(Vector((x, y, z))))
                    if iv == 4:
                        rim_pts.append(Vector((x, y, z)))
                grid_p.append(col_v)
            for iu in range(8):
                for iv in range(4):
                    bm_p.faces.new((grid_p[iu][iv], grid_p[iu + 1][iv], grid_p[iu + 1][iv + 1], grid_p[iu][iv + 1]))
            bmesh.ops.recalc_face_normals(bm_p, faces=list(bm_p.faces))
            v6.add_tube(bm_pt, rim_pts, [H * 0.0045] * len(rim_pts), n_sides=8, cap_ends=True)
            po = v6.create_mesh_in_armature(f"Orig_{prefix}_Pauldron_{s_lbl}", bm_p, arm, armor_mat, smooth=True)
            pto = v6.create_mesh_in_armature(f"Orig_{prefix}_PauldronTrim_{s_lbl}", bm_pt, arm, trim_mat, smooth=True)
            for o in (po, pto):
                v6.assign_single_bone_weight(o, lm["chest_bone"])
                created.append(o)

    for nm_s, bm_s, mat_s in (
        (f"Orig_{prefix}_Cuirass", bm_c, armor_mat),
        (f"Orig_{prefix}_CuirassTrim", bm_t, trim_mat),
        (f"Orig_{prefix}_CuirassGlow", bm_g, glow_mat),
    ):
        o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
        v6.transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=torso_allowed, fallback_bone=lm["chest_bone"])
        created.append(o)

    # Waist Runic Belt + Pleated Split Battle Skirt
    z_waist = z_low + H * 0.008
    rx_w, ry_w = H * 0.088, H * 0.073
    bm_belt = bmesh.new()
    bm_skirt = bmesh.new()
    bm_strim = bmesh.new()
    bm_bglow = bmesh.new()

    for dz, r_t in ((H * 0.012, H * 0.0095), (-H * 0.007, H * 0.0095)):
        b_pts = [Vector((torso_cx + rx_w * math.sin(2*math.pi*k/28), torso_cy + fwd_y * ry_w * math.cos(2*math.pi*k/28), z_waist + dz)) for k in range(28)]
        v6.add_tube(bm_belt, b_pts, [r_t] * 28, n_sides=10, closed=True)
    bk_p = Vector((torso_cx, torso_cy + fwd_y * (ry_w + H * 0.013), z_waist + H * 0.002))
    v6.add_bevel_box_bm(bm_strim, bk_p, (H * 0.042, H * 0.014, H * 0.030), bevel=H * 0.0035)
    v6.add_ellipsoid(bm_bglow, bk_p + Vector((0, fwd_y * H * 0.005, 0)), Vector((H * 0.013, H * 0.007, H * 0.013)), u_seg=12, v_seg=8)

    n_u, n_v = 26, 6
    drop_h = H * skirt_len_ratio
    g_sk, hem_pts = [], []
    for iv in range(n_v):
        tv = iv / float(n_v - 1)
        flare = 1.0 + 0.36 * (tv ** 1.15)
        row = []
        for iu in range(n_u):
            a = math.radians(-140 + 280 * (iu / float(n_u - 1)))
            pleat = 1.0 + 0.045 * tv * math.sin(a * 7.0)
            px = torso_cx + rx_w * flare * pleat * math.sin(a)
            py = torso_cy - fwd_y * ry_w * flare * pleat * math.cos(a)
            pz = z_waist - H * 0.008 - drop_h * tv
            row.append(bm_skirt.verts.new(Vector((px, py, pz))))
            if iv == n_v - 1:
                hem_pts.append(Vector((px, py, pz)))
        g_sk.append(row)
    for iv in range(n_v - 1):
        for iu in range(n_u - 1):
            bm_skirt.faces.new((g_sk[iv][iu], g_sk[iv][iu + 1], g_sk[iv + 1][iu + 1], g_sk[iv + 1][iu]))
    bmesh.ops.recalc_face_normals(bm_skirt, faces=list(bm_skirt.faces))
    v6.add_tube(bm_strim, hem_pts, [H * 0.005] * len(hem_pts), n_sides=8, cap_ends=True)

    for nm_s, bm_s, mat_s, w_mode in (
        (f"Orig_{prefix}_Belt", bm_belt, belt_mat, "pelvis"),
        (f"Orig_{prefix}_BeltGlow", bm_bglow, glow_mat, "pelvis"),
        (f"Orig_{prefix}_BattleSkirt", bm_skirt, skirt_mat, "kdtree"),
        (f"Orig_{prefix}_SkirtTrim", bm_strim, trim_mat, "kdtree"),
    ):
        o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
        if w_mode == "pelvis":
            v6.assign_single_bone_weight(o, lm["pelvis_bone"])
        else:
            v6.transfer_weights_scale_safe(o, src_meshes, H, allowed_bones=lower_allowed, fallback_bone=lm["pelvis_bone"])
        created.append(o)

    return created


def attach_mesh_fitted_tripo_boots(
    arm: bpy.types.Object,
    lm: dict,
    prefix: str,
    armor_hex: str,
    accent_hex: str,
    trim_hex: str,
) -> list[bpy.types.Object]:
    """Attach contour-fitted 3D shin greave cuffs & armored boot caps directly onto actual posed Tripo leg/foot clusters!"""
    H = lm["height"]
    z_min = lm["bbox_min"].z
    tripo_obj = next((o for o in bpy.data.objects if o.type == "MESH" and not o.name.startswith("Orig_") and "outline" not in o.name.lower()), None)
    if tripo_obj is None:
        return []

    vgs = [g.name for g in tripo_obj.vertex_groups]
    mw = tripo_obj.matrix_world
    armor_mat = v6.make_solid_mat(f"Orig_{prefix}_TripoBootArmor", armor_hex, roughness=0.50, metallic=0.24)
    acc_mat = v6.make_solid_mat(f"Orig_{prefix}_TripoBootAccent", accent_hex, roughness=0.56)
    trim_mat = v6.make_solid_mat(f"Orig_{prefix}_TripoBootTrim", trim_hex, roughness=0.36, metallic=0.56)

    created: list[bpy.types.Object] = []
    for side, shin_bn, foot_bn in (
        ("L", lm.get("l_calf_bone") or "shin.L", lm.get("l_foot_bone") or "foot.L"),
        ("R", lm.get("r_calf_bone") or "shin.R", lm.get("r_foot_bone") or "foot.R"),
    ):
        leg_gis = {i for i, nm in enumerate(vgs) if nm in (shin_bn, foot_bn)}
        leg_pts = []
        for v in tripo_obj.data.vertices:
            w = sum(g.weight for g in v.groups if g.group in leg_gis)
            if w >= 0.45:
                wp = mw @ v.co
                if wp.z <= z_min + H * 0.34 and abs(wp.x - lm["cx"]) <= H * 0.34 and abs(wp.y) <= H * 0.30:
                    leg_pts.append(wp)
        if len(leg_pts) < 20:
            continue

        hi_pts = [p for p in leg_pts if z_min + H * 0.17 <= p.z <= z_min + H * 0.28]
        lo_pts = [p for p in leg_pts if z_min + H * 0.04 <= p.z <= z_min + H * 0.13]
        ft_pts = [p for p in leg_pts if p.z <= z_min + H * 0.085]
        if len(hi_pts) < 6 or len(lo_pts) < 6:
            continue

        p_top = Vector((
            float(np.median([p.x for p in hi_pts])),
            float(np.median([p.y for p in hi_pts])),
            float(np.median([p.z for p in hi_pts])),
        ))
        p_bot = Vector((
            float(np.median([p.x for p in lo_pts])),
            float(np.median([p.y for p in lo_pts])),
            float(np.median([p.z for p in lo_pts])),
        ))
        if (p_top - p_bot).length < H * 0.04:
            continue

        pm = 0.5 * (p_top + p_bot)
        bm_a = bmesh.new()
        bm_ac = bmesh.new()
        bm_tr = bmesh.new()
        r0, r1 = H * 0.040, H * 0.034
        v6.add_tube(bm_a, [p_top, pm, p_bot], [r0, 0.5 * (r0 + r1) * 1.04, r1], n_sides=14, cap_ends=True)
        out_dir = Vector((0.35 if side == "L" else -0.35, lm["fwd_y"], 0.0)).normalized()
        v6.add_tube(bm_ac, [p_top + out_dir * (r0 * 0.34), p_bot + out_dir * (r1 * 0.34)], [r0 * 0.72, r1 * 0.70], n_sides=10, cap_ends=True)

        axis = (p_bot - p_top).normalized()
        u_ax = axis.cross(Vector((0, 1, 0)))
        if u_ax.length < 1e-4:
            u_ax = axis.cross(Vector((1, 0, 0)))
        u_ax.normalize()
        v_ax = axis.cross(u_ax).normalized()
        for cp, cr in ((p_top, r0 * 1.05), (p_bot, r1 * 1.05)):
            ring = [cp + u_ax * (cr * math.cos(2*math.pi*k/16)) + v_ax * (cr * math.sin(2*math.pi*k/16)) for k in range(16)]
            v6.add_tube(bm_tr, ring, [H * 0.0045] * 16, n_sides=8, closed=True)

        if len(ft_pts) >= 6:
            fc = Vector((
                float(np.median([p.x for p in ft_pts])),
                float(np.percentile([p.y for p in ft_pts], 28 if lm["fwd_y"] < 0 else 72)),
                z_min + H * 0.030,
            ))
            v6.add_ellipsoid(bm_a, fc, Vector((H * 0.035, H * 0.062, H * 0.028)), u_seg=14, v_seg=10)
            v6.add_ellipsoid(bm_ac, fc + Vector((0, lm["fwd_y"] * H * 0.024, -H * 0.004)), Vector((H * 0.031, H * 0.038, H * 0.020)), u_seg=12, v_seg=8)

        allowed_leg = {b for b in (shin_bn, foot_bn) if b in arm.data.bones} or None
        fb_leg = shin_bn if shin_bn in arm.data.bones else lm["pelvis_bone"]
        for nm_s, bm_s, mat_s in (
            (f"Orig_{prefix}_Greave{side}_Base", bm_a, armor_mat),
            (f"Orig_{prefix}_Greave{side}_Plate", bm_ac, acc_mat),
            (f"Orig_{prefix}_Greave{side}_Trim", bm_tr, trim_mat),
        ):
            o = v6.create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            v6.transfer_weights_scale_safe(o, [tripo_obj], H, allowed_bones=allowed_leg, fallback_bone=fb_leg)
            created.append(o)

    return created


# =============================================================================
# Core Per-Character Studio v6 Builder
# =============================================================================

def build_one(cfg: dict) -> tuple[str, str]:
    t0 = time.time()
    os.makedirs(WORK_DIR, exist_ok=True)
    sid = cfg["id"]
    prefix = cfg["prefix"]
    is_outfit = cfg["is_outfit"]
    out_rel = f"public/models/{'outfits_orig' if is_outfit else 'heroes_orig'}/{sid}.glb"
    src_path = v6.resolve_source_glb(f"{sid}.glb", is_outfit=is_outfit)
    out_glb = assert_batch_b_safe_out(os.path.join(v6.ROOT_DIR, out_rel))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v6.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    bpy.context.view_layer.update()

    # Special pre-landmark geometry realignments & material-face cleanups
    if sid == "boa_amazon_purple":
        realign_boa_amazon_purple_to_minus_y(arm)
    elif sid == "usopp_sogeking":
        # Fix zero-weight dummy UpperArm rest X coords (+/-0.0018) so `discover_v6_landmarks` always detects `fwd_y = -1.0`!
        bpy.context.view_layer.objects.active = arm
        bpy.ops.object.mode_set(mode="EDIT")
        eb_l = arm.data.edit_bones.get("Bip001 L UpperArm_024")
        eb_r = arm.data.edit_bones.get("Bip001 R UpperArm_054")
        if eb_l is not None and eb_r is not None:
            eb_l.head.x = 0.0018
            eb_l.tail.x = 0.0025
            eb_r.head.x = -0.0018
            eb_r.tail.x = -0.0025
        bpy.ops.object.mode_set(mode="OBJECT")
        bpy.context.view_layer.update()

    if cfg.get("delete_mat_faces"):
        for mo in list(bpy.data.objects):
            if mo.type == "MESH":
                delete_faces_by_material_names(mo, set(cfg["delete_mat_faces"]))

    if cfg.get("delete_bone_verts"):
        for mo in list(bpy.data.objects):
            if mo.type == "MESH":
                delete_verts_by_bone_names(mo, set(cfg["delete_bone_verts"]))

    lm = v6.discover_v6_landmarks(arm)

    # Apply explicit limb bone overrides for 3dsMax Twist / 7-segment Hana rigs
    if cfg.get("limb_overrides"):
        for k, v in cfg["limb_overrides"].items():
            if v in arm.data.bones:
                lm[k] = v

    # 1. Strip canon One Piece head, face, hair, hats, masks, glasses, headsets!
    v6.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=cfg.get("extra_remove", ()),
    )

    # Extra Tripo 16-bone chin/earring/topknot box trim where `head` weight < 0.12
    if cfg.get("tripo_cranium_trim"):
        x0, x1, y0, y1, z0 = cfg["tripo_cranium_trim"]
        for mo in list(bpy.data.objects):
            if mo.type == "MESH" and not mo.name.startswith("Orig_"):
                trim_tripo_cranium_box(mo, x0, x1, y0, y1, z0)

    # Apply exact skull/neck landmarks on posed Tripo single-mesh rigs
    if cfg.get("landmark_overrides"):
        for k, val in cfg["landmark_overrides"].items():
            lm[k] = Vector(val) if isinstance(val, tuple) else val

    # 2. Repaint remaining body/garment textures + harmonize solid garment materials
    recolor_solid_materials(cfg.get("solid_mats", {}))
    if sid in ("usopp_fishman", "usopp_egghead_ssg"):
        slim_and_armor_usopp_dome_shoes(prefix, cfg.get("boot_hex", "#0f172a"))

    if cfg.get("erase_boxes_uv"):
        seamless_heal_uv_boxes(os.path.join(WORK_DIR, sid), prefix, cfg["erase_boxes_uv"])

    if cfg.get("wipe_patterns"):
        v6.wipe_canon_body_patterns(
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            preserve_skin=cfg.get("preserve_skin", True),
        )
    else:
        v6.restyle_scene_textures(
            os.path.join(WORK_DIR, sid),
            prefix,
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            skin_tint_hex=cfg.get("skin_tint_hex"),
            preserve_skin=cfg.get("preserve_skin", True),
        )
    recolor_solid_materials(cfg.get("solid_mats", {}))

    # 3. Graft Original-IP 3D Sculpted Anime Head + Distinct Hairstyle + Purposeful Headgear
    v6.graft_original_anime_head(
        arm,
        lm,
        WORK_DIR,
        prefix,
        archetype=cfg["archetype"],
        jaw_width=cfg.get("jaw_width", 1.0),
        eye_hex=cfg.get("eye_hex", "#38bdf8"),
        brow_hex=cfg.get("brow_hex", "#111827"),
        lip_hex=cfg.get("lip_hex", "#fb7185"),
        skin_mode=cfg.get("skin_mode", "porcelain_rose"),
        skin_hex_fallback=cfg.get("skin_hex_fallback", "#f4c8b0"),
        pupil_style=cfg.get("pupil_style", "shonen"),
        expression=cfg.get("expression", "smirk"),
        mark_kind=cfg.get("mark_kind", "none"),
        mark_hex=cfg.get("mark_hex", cfg["accent_hex"]),
        hair_style=cfg.get("hair_style", "heroine_long_flowing"),
        hair_root_hex=cfg.get("hair_root_hex", "#7c3aed"),
        hair_tip_hex=cfg.get("hair_tip_hex", "#c4b5fd"),
        headgear=cfg.get("headgear", "none"),
        gold_hex=cfg.get("head_gold_hex", cfg["accent_hex"]),
        glow_hex=cfg["glow_hex"],
        dark_hex=cfg.get("head_dark_hex", cfg["secondary_hex"]),
    )
    if cfg["archetype"] == "female":
        polish_female_face_contrast(WORK_DIR, prefix)
    elif cfg["archetype"] == "cyber_knight":
        # Sculpt a bold, unmistakable glowing V-chevron Falcon-Knight visor & golden brow ridge on front of helmet!
        h_mn_v, h_mx_v = lm["head_min"], lm["head_max"]
        hcx_v = 0.5 * (h_mn_v.x + h_mx_v.x)
        hcy_v = 0.5 * (h_mn_v.y + h_mx_v.y)
        hw_v = 0.5 * (h_mx_v.x - h_mn_v.x)
        hd_v = 0.5 * (h_mx_v.y - h_mn_v.y)
        hh_v = h_mx_v.z - h_mn_v.z
        fy_v = lm["fwd_y"]
        bm_fv = bmesh.new()
        bm_fb = bmesh.new()
        v_arc = [
            Vector((
                hcx_v + hw_v * 1.12 * math.sin(a),
                hcy_v + fy_v * hd_v * 1.16 * math.cos(a),
                h_mn_v.z + hh_v * (0.52 + 0.14 * abs(math.sin(a))),
            ))
            for a in (math.radians(d) for d in range(-66, 67, 11))
        ]
        b_arc = [p + Vector((0.0, fy_v * hd_v * 0.03, hh_v * 0.09)) for p in v_arc]
        v6.add_tube(bm_fv, v_arc, [hw_v * (0.20 - 0.06 * abs(i - len(v_arc)//2) / max(1, len(v_arc)//2)) for i in range(len(v_arc))], n_sides=12, cap_ends=True)
        v6.add_tube(bm_fb, b_arc, [hw_v * 0.075] * len(b_arc), n_sides=10, cap_ends=True)
        fv_mat = bpy.data.materials.get(f"Orig_{prefix}_HeadGlow") or v6.make_solid_mat(
            f"Orig_{prefix}_FalconVisorGlow", cfg["glow_hex"], roughness=0.18, emission_hex=cfg["glow_hex"], emission_strength=2.2
        )
        fb_mat = bpy.data.materials.get(f"Orig_{prefix}_HeadGold") or v6.make_solid_mat(
            f"Orig_{prefix}_FalconBrowGold", cfg.get("head_gold_hex", cfg["accent_hex"]), roughness=0.34, metallic=0.65
        )
        fvo = v6.create_mesh_in_armature(f"Orig_{prefix}_FalconVisorFront", bm_fv, arm, fv_mat, smooth=True)
        fbo = v6.create_mesh_in_armature(f"Orig_{prefix}_FalconBrowCrest", bm_fb, arm, fb_mat, smooth=True)
        v6.assign_single_bone_weight(fvo, lm["head_bone"])
        v6.assign_single_bone_weight(fbo, lm["head_bone"])

    # 4. Attach 3D Sculpted Torso Cuirass, Pauldrons, Runic Belt, Battle Skirt & Boots
    if cfg.get("is_tripo_single"):
        tcx, tcy = cfg.get("tripo_torso_xy", (lm["cx"], -0.095))
        attach_slim_tripo_valkyrie_bodice_and_skirt(
            arm,
            lm,
            prefix,
            cuirass_hex=cfg["cuirass_hex"],
            skirt_hex=cfg["primary_hex"],
            belt_hex=cfg.get("belt_hex", cfg["secondary_hex"]),
            trim_hex=cfg["accent_hex"],
            glow_hex=cfg["glow_hex"],
            torso_cx=tcx,
            torso_cy=tcy,
            add_pauldrons=cfg.get("add_pauldrons", True),
            skirt_len_ratio=cfg.get("skirt_len_ratio", 0.25),
        )
        attach_mesh_fitted_tripo_boots(
            arm,
            lm,
            prefix,
            armor_hex=cfg.get("boot_hex", cfg["secondary_hex"]),
            accent_hex=cfg["primary_hex"],
            trim_hex=cfg["accent_hex"],
        )
    else:
        # Temporarily hide outer capes/fur/coats/bags/dome-clogs from `_measure_torso_slices` so cuirass & belt hug inner body cleanly!
        outer_kws = (
            "furmantle", "furcollar", "leatherskirt", "elbaf_skirt", "kimonoskirt", "obisash",
            "splitskirt", "hanahalo", "cape", "coat_pl_", "object_12", "bag_pl_", "object_9",
            "domshoes", "object_23", "object_29",
        )
        saved_names: list[tuple[bpy.types.Object, str]] = []
        for mo in list(bpy.data.objects):
            if mo.type == "MESH" and not mo.name.startswith("Orig_"):
                ml = (mo.name + " " + mo.data.name).lower()
                if any(k in ml for k in outer_kws):
                    saved_names.append((mo, mo.name))
                    mo.name = f"OrigTmp_{mo.name}"

        v6.attach_3d_torso_cuirass_and_pauldrons(
            arm,
            lm,
            prefix,
            armor_hex=cfg["cuirass_hex"],
            trim_hex=cfg["accent_hex"],
            glow_hex=cfg["glow_hex"],
            style=cfg.get("cuirass_style", "valkyrie_bodice"),
            add_pauldrons=cfg.get("add_pauldrons", True),
            add_storm_collar=True,
        )
        v6.attach_3d_waist_tassets_and_battle_skirt(
            arm,
            lm,
            prefix,
            skirt_hex=cfg["primary_hex"],
            belt_hex=cfg.get("belt_hex", cfg["secondary_hex"]),
            trim_hex=cfg["accent_hex"],
            glow_hex=cfg["glow_hex"],
            skirt_len_ratio=cfg.get("skirt_len_ratio", 0.24),
        )
        for mo, orig_nm in saved_names:
            mo.name = orig_nm

        if sid in ("usopp_fishman", "usopp_egghead_ssg"):
            for b_nm in (f"Orig_{prefix}_Belt", f"Orig_{prefix}_SkirtTrim", f"Orig_{prefix}_BattleSkirt"):
                bo = bpy.data.objects.get(b_nm)
                if bo is not None and bo.type == "MESH":
                    mw_b = bo.matrix_world
                    inv_b = mw_b.inverted()
                    cy_b = lm["pelvis_pos"].y
                    for bv in bo.data.vertices:
                        wp = mw_b @ bv.co
                        wp.x = lm["cx"] + (wp.x - lm["cx"]) * 0.72
                        wp.y = cy_b + (wp.y - cy_b) * 0.78
                        bv.co = inv_b @ wp
                    bo.data.update()
            bg_o = bpy.data.objects.get(f"Orig_{prefix}_BeltGlow")
            if bg_o is not None and bg_o.type == "MESH":
                mw_b = bg_o.matrix_world
                inv_b = mw_b.inverted()
                cy_b = lm["pelvis_pos"].y
                for bv in bg_o.data.vertices:
                    wp = mw_b @ bv.co
                    wp.y = cy_b + (wp.y - cy_b) * 0.78
                    bv.co = inv_b @ wp
                bg_o.data.update()

        v6.attach_3d_armored_bracers_and_greaves(
            arm,
            lm,
            prefix,
            armor_hex=cfg.get("boot_hex", cfg["secondary_hex"]),
            accent_hex=cfg["primary_hex"],
            trim_hex=cfg["accent_hex"],
            add_bracers=True,
            add_greaves=True,
            bladed_fins=cfg.get("bladed_fins", False),
        )

    # 5. Optional Astral Weapon Reshape (Lyra Astral Storm Staff!)
    if cfg.get("weapon_kind"):
        v6.reshape_canon_weapon_into_astral_arm(
            arm,
            lm,
            prefix,
            blade_hex=cfg["glow_hex"],
            gold_hex=cfg["accent_hex"],
            dark_hex=cfg.get("belt_hex", cfg["secondary_hex"]),
            kind=cfg["weapon_kind"],
            delete_old_weapon_mesh=cfg.get("delete_old_weapon", False),
        )

    # 6. Crisp `#141020` Inverted-Hull Manga Outlines (skip self-emissive Glow/Visor meshes so they shine brightly!)
    out_mat = v6.make_solid_mat(f"Orig_{prefix}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    for mo in [
        o for o in list(bpy.data.objects)
        if o.type == "MESH"
        and "outline" not in o.name.lower()
        and not any(k in o.name.lower() for k in ("glow", "visor"))
    ]:
        v6.add_v6_outline(mo, out_mat, arm, lm["height"])

    sz = v6.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(WORK_DIR, f"qa_{sid}.png")
    v6.render_3d_qa_preview(out_glb, qa_png, samples=12)
    print(f"[Studio v6 Batch B] {out_rel} ({sz / 1024:.0f} KB, {time.time() - t0:.1f}s) -> {qa_png}")
    return (sid, qa_png)


# =============================================================================
# All 20 Batch B Specifications (7 Heroes + 13 Outfits)
# =============================================================================

JOBS: list[dict] = [
    # -------------------------------------------------------------------------
    # HEROES (7 GLBs -> `public/models/heroes_orig/`)
    # -------------------------------------------------------------------------
    # 1. nami_pre_ts.glb -> Lyra (Sky-Current Navigator)
    {
        "id": "nami_pre_ts",
        "prefix": "Lyra_SkyNavigator",
        "is_outfit": False,
        "archetype": "female",
        "eye_hex": "#38bdf8",
        "lip_hex": "#fb7185",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#7c3aed",
        "hair_tip_hex": "#c4b5fd",
        "headgear": "none",
        "primary_hex": "#1d4ed8",
        "secondary_hex": "#f8fafc",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#1d4ed8",
        "belt_hex": "#1e3a8a",
        "boot_hex": "#1e3a8a",
        "glow_hex": "#38bdf8",
        "cuirass_style": "valkyrie_bodice",
        "erase_boxes_uv": [(0.638, 0.858, 0.732, 0.962)],
        "weapon_kind": "astral_staff",
    },
    # 2. nami_storm.glb -> Lyra (Tempest Valkyrie)
    {
        "id": "nami_storm",
        "prefix": "Lyra_TempestValkyrie",
        "is_outfit": False,
        "archetype": "female",
        "eye_hex": "#38bdf8",
        "lip_hex": "#fb7185",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#6d28d9",
        "hair_tip_hex": "#38bdf8",
        "headgear": "star_diadem",
        "primary_hex": "#0284c7",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#0369a1",
        "belt_hex": "#0f172a",
        "boot_hex": "#0f172a",
        "glow_hex": "#38bdf8",
        "cuirass_style": "valkyrie_bodice",
        "erase_boxes_uv": [(0.898, 0.082, 0.994, 0.215)],
        "weapon_kind": "astral_staff",
    },
    # 3. robin_pre_ts.glb -> Selene (Astral Archivist)
    {
        "id": "robin_pre_ts",
        "prefix": "Selene_AstralArchivist",
        "is_outfit": False,
        "archetype": "female",
        "eye_hex": "#a855f7",
        "lip_hex": "#e11d48",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#1e1b4b",
        "hair_tip_hex": "#7c3aed",
        "headgear": "none",
        "primary_hex": "#6d28d9",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#2e1065",
        "glow_hex": "#c084fc",
        "cuirass_style": "valkyrie_bodice",
        "skirt_len_ratio": 0.26,
        "delete_bone_verts": ("Bone040_065", "Bone038_0109", "Bone042_0110"),
        "limb_overrides": {
            "l_fore_bone": "BN_Arm_L04_044",
            "l_hand_bone": "BN_Arm_L07_047",
            "r_fore_bone": "BN_Arm_R04_088",
            "r_hand_bone": "BN_Arm_R07_091",
            "l_calf_bone": "BN_Cal_L05_0137",
            "l_foot_bone": "BN_Cal_L07_0139",
            "r_calf_bone": "BN_Cal_R05_0143",
            "r_foot_bone": "BN_Cal_R07_0145",
        },
    },
    # 4. robin_fishman.glb -> Selene (Night-Lotus Sorceress)
    {
        "id": "robin_fishman",
        "prefix": "Selene_NightLotus",
        "is_outfit": False,
        "extra_remove": ("sunglass",),
        "archetype": "female",
        "eye_hex": "#a855f7",
        "lip_hex": "#e11d48",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#3b0764",
        "hair_tip_hex": "#c084fc",
        "headgear": "star_diadem",
        "primary_hex": "#7e22ce",
        "secondary_hex": "#1e1b4b",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#3b0764",
        "glow_hex": "#e879f9",
        "cuirass_style": "valkyrie_bodice",
        "skirt_len_ratio": 0.28,
        "solid_mats": {
            "Robin_SkyBlueVest": ("#3b0764", 0.64, 0.12),
            "Robin_PinkSarong": ("#581c87", 0.68, 0.08),
            "Robin_SarongWrap": ("#7e22ce", 0.68, 0.08),
            "Robin_SarongKnot": ("#f59e0b", 0.36, 0.72),
        },
    },
    # 5. boa_empress.glb -> Seraphina (Serpent-Star Empress)
    {
        "id": "boa_empress",
        "prefix": "Seraphina_SerpentEmpress",
        "is_outfit": False,
        "is_tripo_single": True,
        "tripo_cranium_trim": (-0.22, 0.25, -0.27, 0.06, 1.495),
        "landmark_overrides": {
            "head_min": (-0.080, -0.225, 1.490),
            "head_max": (0.106, -0.025, 1.735),
            "neck_pos": (0.013, -0.115, 1.455),
            "cx": 0.013,
        },
        "tripo_torso_xy": (0.014, -0.112),
        "archetype": "female",
        "eye_hex": "#f43f5e",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#f8d9c8",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#f43f5e",
        "headgear": "paladin_wings",
        "primary_hex": "#be123c",
        "secondary_hex": "#581c87",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#4c0519",
        "glow_hex": "#f43f5e",
        "skirt_len_ratio": 0.27,
    },
    # 6. usopp_sogeking.glb -> Zephyr (Hawk-Star Marksman)
    {
        "id": "usopp_sogeking",
        "prefix": "Zephyr_HawkMarksman",
        "is_outfit": False,
        "extra_remove": ("sogeking_mask", "sogeking_goggles"),
        "archetype": "cyber_knight",
        "head_dark_hex": "#7f1d1d",
        "head_gold_hex": "#f59e0b",
        "skin_hex_fallback": "#c99268",
        "primary_hex": "#047857",
        "secondary_hex": "#7f1d1d",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#064e3b",
        "belt_hex": "#111827",
        "boot_hex": "#111827",
        "glow_hex": "#10b981",
        "cuirass_style": "astral_plate",
        "erase_boxes_uv": [(0.360, 0.260, 0.560, 0.470)],
        "solid_mats": {
            "Sogeking_Crimson_Cape": ("#991b1b", 0.72, 0.06),
            "Sogeking_Kabuto_Green": ("#065f46", 0.46, 0.45),
        },
        "limb_overrides": {
            "l_fore_bone": "Bip001 L ForeTwist_042",
            "l_hand_bone": "Bip001 L Hand_026",
            "r_fore_bone": "Bip001 R ForeTwist_072",
            "r_hand_bone": "Bip001 R Hand_056",
            "l_calf_bone": "Bip001 LCalfTwist_08",
            "l_foot_bone": "Bip001 L Foot_06",
            "r_calf_bone": "Bip001 RCalfTwist_014",
            "r_foot_bone": "Bip001 R Foot_012",
        },
    },
    # 7. usopp_fishman.glb -> Zephyr (Sylvan Deadeye)
    {
        "id": "usopp_fishman",
        "prefix": "Zephyr_SylvanDeadeye",
        "is_outfit": False,
        "wipe_patterns": True,
        "preserve_skin": True,
        "delete_mat_faces": ("Usopp_SafariHatWhite", "Usopp_HatBandBrown"),
        "extra_remove": ("object_15", "object_18", "object_19", "object_20", "object_21", "hat", "glass", "hair", "headset"),
        "archetype": "male",
        "jaw_width": 0.98,
        "skin_mode": "sun_bronze",
        "skin_hex_fallback": "#d69e72",
        "eye_hex": "#10b981",
        "brow_hex": "#064e3b",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#10b981",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#064e3b",
        "hair_tip_hex": "#34d399",
        "headgear": "aero_goggles",
        "primary_hex": "#059669",
        "secondary_hex": "#0f172a",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#064e3b",
        "glow_hex": "#34d399",
        "cuirass_style": "sleek_vest",
        "solid_mats": {
            "Usopp_MustardOveralls": ("#065f46", 0.72, 0.08),
            "Usopp_BrownBoots": ("#0f172a", 0.56, 0.22),
            "Usopp_BluePouch": ("#064e3b", 0.68, 0.10),
            "Usopp_WhiteStraps": ("#1e293b", 0.66, 0.16),
            "Usopp_GoldBuckle": ("#f59e0b", 0.34, 0.78),
            "Usopp_BlackWristband": ("#0f172a", 0.58, 0.20),
        },
    },

    # -------------------------------------------------------------------------
    # OUTFITS (13 GLBs -> `public/models/outfits_orig/`)
    # -------------------------------------------------------------------------
    # 8. nami_bikini_summer.glb (Lyra Coral Valkyrie Tunic)
    {
        "id": "nami_bikini_summer",
        "prefix": "Lyra_CoralValkyrie",
        "is_outfit": True,
        "archetype": "female",
        "eye_hex": "#38bdf8",
        "lip_hex": "#fb7185",
        "hair_style": "twin_valkyrie_tails",
        "hair_root_hex": "#7c3aed",
        "hair_tip_hex": "#c4b5fd",
        "headgear": "none",
        "primary_hex": "#0284c7",
        "secondary_hex": "#f8fafc",
        "accent_hex": "#fbbf24",
        "cuirass_hex": "#0284c7",
        "belt_hex": "#0369a1",
        "boot_hex": "#0369a1",
        "glow_hex": "#38bdf8",
        "cuirass_style": "valkyrie_bodice",
        "erase_boxes_uv": [(0.898, 0.082, 0.994, 0.215)],
        "solid_mats": {
            "Nami_AquaTie": ("#0284c7", 0.64, 0.08),
            "Nami_WhiteTrim": ("#fbbf24", 0.36, 0.72),
        },
        "weapon_kind": "astral_staff",
    },
    # 9. nami_onigashima_kunoichi.glb (Lyra Cloudblade Kunoichi Armor)
    {
        "id": "nami_onigashima_kunoichi",
        "prefix": "Lyra_CloudbladeKunoichi",
        "is_outfit": True,
        "is_tripo_single": True,
        "tripo_cranium_trim": (-0.27, 0.08, -0.32, 0.09, 1.425),
        "landmark_overrides": {
            "head_min": (-0.205, -0.185, 1.425),
            "head_max": (-0.025, 0.005, 1.655),
            "neck_pos": (-0.105, -0.085, 1.405),
            "cx": -0.085,
        },
        "tripo_torso_xy": (-0.075, -0.085),
        "add_pauldrons": False,
        "archetype": "female",
        "eye_hex": "#38bdf8",
        "lip_hex": "#fb7185",
        "hair_style": "twin_valkyrie_tails",
        "hair_root_hex": "#7c3aed",
        "hair_tip_hex": "#38bdf8",
        "headgear": "none",
        "primary_hex": "#7c3aed",
        "secondary_hex": "#0f172a",
        "accent_hex": "#38bdf8",
        "cuirass_hex": "#4c1d95",
        "glow_hex": "#38bdf8",
        "skirt_len_ratio": 0.24,
    },
    # 10. nami_elbaf_valkyrie.glb (Lyra Jotun Storm-Valkyrie)
    {
        "id": "nami_elbaf_valkyrie",
        "prefix": "Lyra_JotunValkyrie",
        "is_outfit": True,
        "archetype": "female",
        "eye_hex": "#38bdf8",
        "lip_hex": "#fb7185",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#6d28d9",
        "hair_tip_hex": "#c4b5fd",
        "headgear": "paladin_wings",
        "primary_hex": "#1e3a8a",
        "secondary_hex": "#e2e8f0",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#1e3a8a",
        "belt_hex": "#172554",
        "boot_hex": "#172554",
        "glow_hex": "#38bdf8",
        "cuirass_style": "valkyrie_bodice",
        "erase_boxes_uv": [(0.898, 0.082, 0.994, 0.215)],
        "solid_mats": {
            "Nami_ElbafLeather": ("#1e3a8a", 0.62, 0.16),
            "Nami_ElbafGold": ("#f59e0b", 0.34, 0.80),
            "Nami_ElbafFurA": ("#f1f5f9", 0.86, 0.0),
            "Nami_ElbafFurB": ("#cbd5e1", 0.88, 0.0),
        },
        "weapon_kind": "astral_staff",
    },
    # 11. nami_whole_cake_pink.glb (Lyra Crystal Rose Dress-Armor)
    {
        "id": "nami_whole_cake_pink",
        "prefix": "Lyra_CrystalRose",
        "is_outfit": True,
        "archetype": "female",
        "eye_hex": "#38bdf8",
        "lip_hex": "#fb7185",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#7c3aed",
        "hair_tip_hex": "#f9a8d4",
        "headgear": "star_diadem",
        "primary_hex": "#db2777",
        "secondary_hex": "#4c1d95",
        "accent_hex": "#fbbf24",
        "cuirass_hex": "#9d174d",
        "glow_hex": "#f472b6",
        "cuirass_style": "valkyrie_bodice",
        "skirt_len_ratio": 0.28,
        "erase_boxes_uv": [(0.898, 0.082, 0.994, 0.215)],
        "solid_mats": {
            "Nami_WCIDressMat": ("#db2777", 0.66, 0.08),
            "Nami_WCIGoldTrim": ("#fbbf24", 0.34, 0.80),
        },
        "weapon_kind": "astral_staff",
    },
    # 12. robin_summer_resort.glb (Selene Solaria Resort Mage)
    {
        "id": "robin_summer_resort",
        "prefix": "Selene_SolariaResort",
        "is_outfit": True,
        "extra_remove": ("sunglass",),
        "archetype": "female",
        "eye_hex": "#a855f7",
        "lip_hex": "#e11d48",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#1e1b4b",
        "hair_tip_hex": "#a855f7",
        "headgear": "none",
        "primary_hex": "#6d28d9",
        "secondary_hex": "#f8fafc",
        "accent_hex": "#fbbf24",
        "cuirass_hex": "#5b21b6",
        "belt_hex": "#3b0764",
        "boot_hex": "#3b0764",
        "glow_hex": "#c084fc",
        "cuirass_style": "valkyrie_bodice",
        "solid_mats": {
            "Robin_VioletTie": ("#6d28d9", 0.66, 0.08),
        },
    },
    # 13. robin_wano_geisha.glb (Selene Cloudblade Shrine Priestess)
    {
        "id": "robin_wano_geisha",
        "prefix": "Selene_ShrinePriestess",
        "is_outfit": True,
        "extra_remove": ("sunglass", "kanzashi"),
        "archetype": "female",
        "eye_hex": "#a855f7",
        "lip_hex": "#e11d48",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#1e1b4b",
        "hair_tip_hex": "#c084fc",
        "headgear": "star_diadem",
        "primary_hex": "#581c87",
        "secondary_hex": "#be123c",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#581c87",
        "belt_hex": "#881337",
        "boot_hex": "#3b0764",
        "glow_hex": "#f43f5e",
        "cuirass_style": "valkyrie_bodice",
        "skirt_len_ratio": 0.28,
        "solid_mats": {
            "ORobi_CrimsonSkirt": ("#be123c", 0.68, 0.06),
            "ORobi_EmeraldObi": ("#581c87", 0.58, 0.16),
            "ORobi_Gold": ("#f59e0b", 0.32, 0.84),
        },
    },
    # 14. robin_elbaf_scholar.glb (Selene Jotun Rune-Scholar)
    {
        "id": "robin_elbaf_scholar",
        "prefix": "Selene_JotunScholar",
        "is_outfit": True,
        "extra_remove": ("sunglass",),
        "archetype": "female",
        "eye_hex": "#a855f7",
        "lip_hex": "#e11d48",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#1e1b4b",
        "hair_tip_hex": "#818cf8",
        "headgear": "none",
        "primary_hex": "#312e81",
        "secondary_hex": "#0f172a",
        "accent_hex": "#38bdf8",
        "cuirass_hex": "#1e1b4b",
        "glow_hex": "#38bdf8",
        "cuirass_style": "valkyrie_bodice",
        "skirt_len_ratio": 0.26,
        "solid_mats": {
            "RobinElbaf_CreamFur": ("#e2e8f0", 0.86, 0.0),
            "RobinElbaf_StripedSkirt": ("#312e81", 0.70, 0.08),
        },
    },
    # 15. robin_demonio_armor.glb (Selene Abyssal Wing Avatar)
    {
        "id": "robin_demonio_armor",
        "prefix": "Selene_AbyssalAvatar",
        "is_outfit": True,
        "extra_remove": ("sunglass",),
        "wipe_patterns": True,
        "preserve_skin": True,
        "archetype": "female",
        "eye_hex": "#f43f5e",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#f5d7c6",
        "mark_kind": "forehead_diamond",
        "hair_style": "phantom_aristocrat_long",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#e11d48",
        "headgear": "dragon_horns",
        "primary_hex": "#4c0519",
        "secondary_hex": "#0f172a",
        "accent_hex": "#e11d48",
        "cuirass_hex": "#0f172a",
        "glow_hex": "#e11d48",
        "cuirass_style": "dragon_warlord",
        "bladed_fins": True,
        "skirt_len_ratio": 0.28,
        "solid_mats": {
            "Robin_DemonioCrimson": ("#4c0519", 0.62, 0.16),
            "Robin_ObsidianSteel": ("#0f172a", 0.44, 0.62),
            "Robin_DemonioVioletGlow": ("#e11d48", 0.34, 0.24),
        },
    },
    # 16. robin_holiday_violet.glb (Selene Prism Royal Violet)
    {
        "id": "robin_holiday_violet",
        "prefix": "Selene_PrismViolet",
        "is_outfit": True,
        "extra_remove": ("sunglass",),
        "archetype": "female",
        "eye_hex": "#a855f7",
        "lip_hex": "#e11d48",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#1e1b4b",
        "hair_tip_hex": "#c084fc",
        "headgear": "star_diadem",
        "primary_hex": "#7e22ce",
        "secondary_hex": "#1e1b4b",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#4c1d95",
        "glow_hex": "#c084fc",
        "cuirass_style": "valkyrie_bodice",
        "skirt_len_ratio": 0.26,
    },
    # 17. boa_summer_empress.glb (Seraphina Golden Sun-Empress)
    {
        "id": "boa_summer_empress",
        "prefix": "Seraphina_GoldenSun",
        "is_outfit": True,
        "is_tripo_single": True,
        "delete_mat_faces": ("Boa_JetBlackHair",),
        "tripo_cranium_trim": (-0.22, 0.25, -0.27, 0.06, 1.495),
        "landmark_overrides": {
            "head_min": (-0.080, -0.225, 1.490),
            "head_max": (0.106, -0.025, 1.735),
            "neck_pos": (0.013, -0.115, 1.455),
            "cx": 0.013,
        },
        "tripo_torso_xy": (0.014, -0.112),
        "archetype": "female",
        "eye_hex": "#f43f5e",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#f8d9c8",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#f43f5e",
        "headgear": "paladin_wings",
        "primary_hex": "#e11d48",
        "secondary_hex": "#fef3c7",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#be123c",
        "belt_hex": "#881337",
        "boot_hex": "#881337",
        "glow_hex": "#fbbf24",
        "skirt_len_ratio": 0.27,
        "solid_mats": {
            "Boa_GoldBikini": ("#f59e0b", 0.34, 0.82),
            "Boa_AquaSarong": ("#e11d48", 0.64, 0.10),
            "Boa_IvoryWrap": ("#fef3c7", 0.74, 0.05),
            "Boa_GoldCoralHeels": ("#f59e0b", 0.36, 0.76),
        },
    },
    # 18. boa_amazon_purple.glb (Seraphina Amethyst Sovereign)
    {
        "id": "boa_amazon_purple",
        "prefix": "Seraphina_AmethystSovereign",
        "is_outfit": True,
        "is_tripo_single": True,
        "tripo_cranium_trim": (-0.21, 0.22, -0.28, 0.08, 1.435),
        "landmark_overrides": {
            "head_min": (-0.072, -0.230, 1.455),
            "head_max": (0.112, -0.030, 1.710),
            "neck_pos": (0.020, -0.120, 1.425),
            "cx": 0.015,
        },
        "tripo_torso_xy": (0.005, -0.155),
        "add_pauldrons": False,
        "archetype": "female",
        "eye_hex": "#f43f5e",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#f8d9c8",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#c084fc",
        "headgear": "paladin_wings",
        "primary_hex": "#6b21a8",
        "secondary_hex": "#be123c",
        "accent_hex": "#fbbf24",
        "cuirass_hex": "#6b21a8",
        "belt_hex": "#881337",
        "boot_hex": "#4c0519",
        "glow_hex": "#e879f9",
        "skirt_len_ratio": 0.27,
    },
    # 19. boa_stampede_gown.glb (Seraphina Astral Gala Empress)
    {
        "id": "boa_stampede_gown",
        "prefix": "Seraphina_AstralGala",
        "is_outfit": True,
        "is_tripo_single": True,
        "delete_mat_faces": ("Boa_JetBlackHair",),
        "tripo_cranium_trim": (-0.22, 0.25, -0.27, 0.06, 1.495),
        "landmark_overrides": {
            "head_min": (-0.080, -0.225, 1.490),
            "head_max": (0.106, -0.025, 1.735),
            "neck_pos": (0.013, -0.115, 1.455),
            "cx": 0.013,
        },
        "tripo_torso_xy": (0.014, -0.112),
        "archetype": "female",
        "eye_hex": "#f43f5e",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#f8d9c8",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#e2e8f0",
        "hair_tip_hex": "#f43f5e",
        "headgear": "star_diadem",
        "primary_hex": "#9f1239",
        "secondary_hex": "#1e1b4b",
        "accent_hex": "#fde047",
        "cuirass_hex": "#881337",
        "belt_hex": "#1e1b4b",
        "boot_hex": "#1e1b4b",
        "glow_hex": "#f43f5e",
        "skirt_len_ratio": 0.28,
        "solid_mats": {
            "Boa_StampedeCrimson": ("#9f1239", 0.62, 0.12),
            "Boa_PinkSilkSash": ("#fde047", 0.34, 0.80),
            "Boa_WhiteCape": ("#1e1b4b", 0.74, 0.06),
            "Boa_RoseCapeInner": ("#9f1239", 0.70, 0.08),
            "Boa_EmpressGold": ("#fde047", 0.30, 0.84),
            "Boa_CrimsonHeels": ("#1e1b4b", 0.48, 0.22),
        },
    },
    # 20. usopp_egghead_ssg.glb (Zephyr Neo-Aether Sniper Armor)
    {
        "id": "usopp_egghead_ssg",
        "prefix": "Zephyr_NeoAetherSniper",
        "is_outfit": True,
        "extra_remove": ("object_15", "object_18", "object_19", "object_20", "object_21", "object_22", "headset", "hat", "glass", "hair"),
        "archetype": "male",
        "jaw_width": 0.98,
        "skin_mode": "sun_bronze",
        "skin_hex_fallback": "#d69e72",
        "eye_hex": "#10b981",
        "brow_hex": "#064e3b",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#38bdf8",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#064e3b",
        "hair_tip_hex": "#34d399",
        "headgear": "cyber_visor",
        "primary_hex": "#059669",
        "secondary_hex": "#f8fafc",
        "accent_hex": "#38bdf8",
        "cuirass_hex": "#065f46",
        "belt_hex": "#0f172a",
        "boot_hex": "#0f172a",
        "glow_hex": "#38bdf8",
        "cuirass_style": "sleek_vest",
        "erase_boxes_uv": [
            (0.662, 0.762, 0.804, 0.880),
            (0.500, 0.900, 0.642, 0.990),
        ],
    },
]


def main() -> None:
    os.makedirs(WORK_DIR, exist_ok=True)
    only_ids: set[str] | None = None
    if "--" in sys.argv:
        extra = sys.argv[sys.argv.index("--") + 1 :]
        for i, tok in enumerate(extra):
            if tok == "--only" and i + 1 < len(extra):
                only_ids = {s.strip() for s in extra[i + 1].split(",") if s.strip()}

    t_start = time.time()
    for idx, job in enumerate(JOBS, 1):
        if only_ids is not None and job["id"] not in only_ids:
            continue
        print(f"\n=== [{idx}/{len(JOBS)}] Building Studio v6: {job['id']} ({job['prefix']}) ===", flush=True)
        build_one(job)

    previews = [(j["id"], os.path.join(WORK_DIR, f"qa_{j['id']}.png")) for j in JOBS]
    v6.compose_portrait_qa_grid(previews, QA_GRID, cols=5)
    print(f"\n[Studio v6 Batch B COMPLETE] 20 GLBs & QA sheet built in {time.time() - t_start:.1f}s -> {QA_GRID}", flush=True)


if __name__ == "__main__":
    main()
