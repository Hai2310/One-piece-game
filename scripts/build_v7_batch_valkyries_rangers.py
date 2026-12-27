#!/usr/bin/env python3
"""Studio v7 Batch B — Valkyries, Sorceresses, Empresses & Rangers (20 Rigged 3D GLBs).

Upgrades all 20 3D rigged `.glb` models for **Lyra**, **Selene**, **Seraphina**, and **Zephyr**
to the full Studio v7 Original-IP 3D Anime standard (`orig_studio_v7_kit as v7`):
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

Key Studio v7 Artistic Upgrades:
  1. Graceful Valkyrie & Empress Silhouettes (`style="valkyrie_corset_mantle"` — ZERO tummy barrels!):
     - Delicate sweetheart-neckline Valkyrie collar-mantle + winged gem brooch preserving slender anime
       figures & sculpted dresses, paired with 36-44 strand silky crown hair (`heroine_long_flowing` /
       `twin_valkyrie_tails`), painted 2K->1K cel-shaded brocade silk atlases, and sleek Valkyrie boots.
     - Long-gown `Seraphina` models (`boa_*`) keep `add_greaves=False` and `skirt_len_ratio=0.0`
       (royal waist belt + collar brooch only) so flowing gowns & coiled serpent throne stay unoccluded.
  2. `usopp_sogeking.glb` (`Zephyr Hawk-Star Marksman`) upgraded from egg-helmet `cyber_knight` to
     sculpted `archetype="male"` anime sharpshooter face (`eye_hex="#f59e0b"`, `shonen_wolf_spikes`
     emerald hair, `cyber_visor`, `style="vanguard_open_coat"`).
  3. Dynamic `Idle`-Pose + Face/Bust Closeup 3D Cycles QA Contact Sheet (`qa_v7_3d_valkyries_rangers.png`).

Strict Safety Isolation:
  - Writes ONLY to `public/models/heroes_orig/`, `public/models/outfits_orig/`,
    `/tmp/v7_qa_batch_b/`, and `qa_v7_3d_valkyries_rangers.png`.
  - NEVER touches `dist/`, `public/models/heroes/`, `public/models/outfits/`,
    `public/assets/portraits/`, `public/assets/portraits_orig/`, or `luffy_post_ts.glb`.
"""

from __future__ import annotations

import os
import sys
import time

import bmesh
import bpy
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_studio_v7_kit as v7  # noqa: E402

WORK_DIR = "/tmp/v7_qa_batch_b"
QA_GRID = "/home/mhai/.gemini/antigravity/brain/e36cd185-1a3d-4dd2-a79f-eb24000af853/qa_v7_3d_valkyries_rangers.png"

EXTRA_FORBIDDEN_PREFIXES = (
    os.path.abspath(os.path.join(v7.ROOT_DIR, "public/assets/portraits_orig")) + os.sep,
)


def assert_batch_b_safe_out(path: str) -> str:
    ap = v7.assert_safe_out(path)
    if any(ap.startswith(p) for p in EXTRA_FORBIDDEN_PREFIXES):
        raise RuntimeError(f"SAFETY BLOCK: Refusing to touch portraits_orig path {ap}")
    return ap


# =============================================================================
# Surgical Geometry, Rig & Material Cleanup Helpers for Batch B Edge Cases
# =============================================================================

def remove_objects_by_substrings(substrings: tuple[str, ...]) -> int:
    """Remove wide head/leg prop meshes before landmark measurement so masks/kanzashi never inflate `head_min..head_max`."""
    if not substrings:
        return 0
    lows = tuple(s.lower() for s in substrings)
    removed = 0
    for o in list(bpy.data.objects):
        if o.type == "MESH":
            nl = (o.name + " " + o.data.name).lower()
            if any(k in nl for k in lows):
                bpy.data.objects.remove(o, do_unlink=True)
                removed += 1
    return removed


def remove_floating_calf_debris(obj: bpy.types.Object) -> int:
    """Remove tiny disconnected stray polygon debris floating outside calf/skirt bounds (e.g. 2-face white triangle on `nami_pre_ts`)."""
    if obj is None or obj.type != "MESH":
        return 0
    mw = obj.matrix_world
    bm = bmesh.new()
    bm.from_mesh(obj.data)
    visited: set[bmesh.types.BMFace] = set()
    del_faces: list[bmesh.types.BMFace] = []
    for f in bm.faces:
        if f in visited:
            continue
        comp = [f]
        visited.add(f)
        q = [f]
        while q:
            cf = q.pop()
            for e in cf.edges:
                for nf in e.link_faces:
                    if nf not in visited:
                        visited.add(nf)
                        comp.append(nf)
                        q.append(nf)
        if len(comp) <= 4:
            pts = [mw @ v.co for cf in comp for v in cf.verts]
            if min(p.z for p in pts) > 0.30 and max(p.z for p in pts) < 0.85 and max(abs(p.x) for p in pts) > 0.50:
                del_faces.extend(comp)
    n_del = len(del_faces)
    if del_faces and n_del < len(bm.faces):
        bmesh.ops.delete(bm, geom=del_faces, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.to_mesh(obj.data)
        obj.data.update()
    bm.free()
    return n_del


def stabilize_posed_tripo_arm_weights_and_idle(arm: bpy.types.Object, z_arm_min: float = 1.16, y_back_cut: float = -0.02) -> None:
    """Prevent T-pose dummy `upper_arm`/`forearm` bones on posed Tripo single-mesh rigs from tearing back-capes/gowns in `Idle`."""
    arm_kws = ("upper_arm", "forearm", "hand")
    chest_bn = next((b.name for b in arm.data.bones if b.name.lower() in ("chest", "spine")), None)
    hips_bn = next((b.name for b in arm.data.bones if b.name.lower() in ("hips", "pelvis")), chest_bn)
    if chest_bn:
        for mo in bpy.data.objects:
            if mo.type != "MESH" or mo.name.startswith("Orig_"):
                continue
            vg_names = [g.name for g in mo.vertex_groups]
            arm_gis = {i for i, nm in enumerate(vg_names) if any(k in nm.lower() for k in arm_kws)}
            if not arm_gis:
                continue
            g_chest = mo.vertex_groups.get(chest_bn) or mo.vertex_groups.new(name=chest_bn)
            g_hips = (mo.vertex_groups.get(hips_bn) or mo.vertex_groups.new(name=hips_bn)) if hips_bn else g_chest
            mw = mo.matrix_world
            for v in mo.data.vertices:
                wp = mw @ v.co
                if wp.z < z_arm_min or wp.y > y_back_cut:
                    w_arm = sum(g.weight for g in v.groups if g.group in arm_gis)
                    if w_arm > 1e-4:
                        for gi in arm_gis:
                            mo.vertex_groups[gi].remove([v.index])
                        tgt_g = g_hips if wp.z < 1.02 else g_chest
                        cur = next((g.weight for g in v.groups if g.group == tgt_g.index), 0.0)
                        tgt_g.add([v.index], min(1.0, cur + w_arm), "REPLACE")

    # Scale down the generic -49 deg T-pose arm drop in `idle_AnimeArmature` to a gentle 10% breathing sway on already-posed arms!
    for act in bpy.data.actions:
        if "idle" not in act.name.lower():
            continue
        q_curves: dict[str, dict[int, bpy.types.FCurve]] = {}
        for fc in act.fcurves:
            dp = fc.data_path
            if "rotation_quaternion" in dp and any(k in dp.lower() for k in ("upper_arm", "forearm")):
                q_curves.setdefault(dp, {})[fc.array_index] = fc
        for dp, idx_map in q_curves.items():
            if len(idx_map) == 4:
                n_kp = len(idx_map[0].keyframe_points)
                for ki in range(n_kp):
                    qw = idx_map[0].keyframe_points[ki].co[1]
                    qx = idx_map[1].keyframe_points[ki].co[1]
                    qy = idx_map[2].keyframe_points[ki].co[1]
                    qz = idx_map[3].keyframe_points[ki].co[1]
                    if qw < 0.0:
                        qw, qx, qy, qz = -qw, -qx, -qy, -qz
                    # Blend 88% toward identity (1,0,0,0) -> smooth 12% subtle idle breathing without 49-deg arm twist!
                    nw = 0.88 + 0.12 * qw
                    nx, ny, nz = 0.12 * qx, 0.12 * qy, 0.12 * qz
                    ln = max(1e-8, (nw*nw + nx*nx + ny*ny + nz*nz) ** 0.5)
                    for ai, nv in ((0, nw/ln), (1, nx/ln), (2, ny/ln), (3, nz/ln)):
                        kp = idx_map[ai].keyframe_points[ki]
                        kp.co[1] = nv
                        kp.handle_left[1] = nv
                        kp.handle_right[1] = nv
                for fc in idx_map.values():
                    fc.update()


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
    v7.set_smooth(tripo_obj)

    # Taper the `-X` canon Salome skull-head protrusion (`x < -0.26, z >= 0.98`) into a sleek crystal dragon spire!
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
    body_segs: list[tuple[str, Vector, Vector]] = []
    for b in arm.data.bones:
        if b.name.lower() == "head":
            continue
        p0 = amw @ b.head_local
        p1 = amw @ b.tail_local
        body_segs.append((b.name, p0, p1))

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
        if -0.21 <= wp.x <= 0.225 and -0.38 <= wp.y <= 0.08 and wp.z >= 1.415:
            get_vg(head_bn).add([v.index], 1.0, "REPLACE")
            continue
        dists = []
        for bnm, s0, s1 in body_segs:
            d = seg_dist(wp, s0, s1)
            dists.append((bnm, 1.0 / (max(d, 0.025) ** 2.6)))
        dists.sort(key=lambda kv: -kv[1])
        top = dists[:3]
        tot = sum(w for _, w in top) or 1.0
        for bnm, w in top:
            get_vg(bnm).add([v.index], w / tot, "REPLACE")

    bpy.context.view_layer.update()


def seamless_heal_uv_boxes(work_dir: str, prefix: str, boxes: list[tuple[float, float, float, float]]) -> None:
    """Seamlessly heal canon tattoos / SSG text boxes on albedo textures (protecting Normal/ORM maps!)."""
    if not boxes:
        return
    import json as _json
    os.makedirs(work_dir, exist_ok=True)
    bjson = _json.dumps(boxes)
    skip_imgs = v7.collect_protected_non_albedo_images()
    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4 or img.name in skip_imgs or "orig_" in img.name.lower():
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
        v7.run_pil(f"""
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
        healed = v7.load_packed_image(dst_p, f"{img.name}_healed")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = healed
        if img.users == 0:
            bpy.data.images.remove(img)


def tint_tripo_low_sat_dark_regions(work_dir: str, prefix: str, tint_hex: str) -> None:
    """Harmonize residual near-black canon back-hair regions on single-mesh Tripo Empresses into rich royal silk/hair."""
    os.makedirs(work_dir, exist_ok=True)
    skip_imgs = {
        nm for nm in v7.collect_protected_non_albedo_images()
        if prefix.lower() not in nm.lower()
    }
    for idx, img in enumerate(list(bpy.data.images)):
        nl = img.name.lower()
        if img.size[0] <= 4 or img.name in skip_imgs or "orig_v7_" in nl or "face" in nl or "hair" in nl or "atlas" in nl:
            continue
        src_p = os.path.join(work_dir, f"{prefix}_darktint_src_{idx}.png")
        dst_p = os.path.join(work_dir, f"{prefix}_darktint_dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue
        v7.run_pil(f"""
import numpy as np
from PIL import Image

im = Image.open({src_p!r}).convert("RGBA")
arr = np.asarray(im, dtype=np.float32) / 255.0
rgb = arr[..., :3]
lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
cmax = rgb.max(axis=-1)
sat = np.where(cmax > 1e-4, (cmax - rgb.min(axis=-1)) / np.maximum(cmax, 1e-4), 0.0)

h = {tint_hex!r}.lstrip("#")
tc = np.array([int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0], dtype=np.float32)

m = (lum < 0.20) & (sat < 0.24)
if np.any(m):
    w = np.clip((0.20 - lum[m]) / 0.16, 0.0, 1.0)[:, None] * 0.85
    sh = (0.55 + 2.2 * lum[m])[:, None]
    rgb[m] = np.clip(rgb[m] * (1.0 - w) + (tc[None, :] * sh) * w, 0.0, 1.0)

out = np.concatenate([rgb, arr[..., 3:4]], axis=-1)
Image.fromarray((out * 255.0).astype(np.uint8), "RGBA").save({dst_p!r})
""")
        tinted = v7.load_packed_image(dst_p, f"orig_{prefix}_darktinted_{idx}")
        for mat in bpy.data.materials:
            if mat.use_nodes:
                for nd in mat.node_tree.nodes:
                    if nd.type == "TEX_IMAGE" and nd.image == img:
                        nd.image = tinted


def recolor_solid_materials(color_map: dict[str, tuple[str, float, float]]) -> None:
    """Harmonize non-textured solid garment/prop materials."""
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
                lin = v7.hex_lin(hex_col)
                for n in mat.node_tree.nodes:
                    if n.type == "BSDF_PRINCIPLED":
                        n.inputs["Base Color"].default_value = lin
                        n.inputs["Roughness"].default_value = max(0.42, rough)
                        n.inputs["Metallic"].default_value = min(0.45, metal)
                    elif n.type == "EMISSION":
                        n.inputs["Color"].default_value = lin
                break


def slim_and_armor_usopp_dome_shoes(prefix: str, boot_hex: str) -> None:
    """Taper oversized canon Egghead dome-clogs (`Object_23`, `Object_29`) inside sleek v7 tactical ranger boots!"""
    boot_mat = v7.make_solid_mat(f"Orig_{prefix}_TacticalBootShell", boot_hex, roughness=0.62, metallic=0.22)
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
            wp.x = cx + (wp.x - cx) * 0.54
            wp.y = cy + (wp.y - cy) * 0.56
            v.co = inv @ wp
        o.data.update()
        o.data.materials.clear()
        o.data.materials.append(boot_mat)


# =============================================================================
# Core Per-Character Studio v7 Builder
# =============================================================================

def build_one(cfg: dict) -> tuple[str, str, int]:
    t0 = time.time()
    os.makedirs(WORK_DIR, exist_ok=True)
    sid = cfg["id"]
    prefix = cfg["prefix"]
    is_outfit = cfg["is_outfit"]
    out_rel = f"public/models/{'outfits_orig' if is_outfit else 'heroes_orig'}/{sid}.glb"
    src_path = v7.resolve_source_glb(f"{sid}.glb", is_outfit=is_outfit)
    out_glb = assert_batch_b_safe_out(os.path.join(v7.ROOT_DIR, out_rel))

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    v7.remove_dummy_icospheres_and_old_outlines()

    arm = next(o for o in bpy.data.objects if o.type == "ARMATURE")
    arm.data.pose_position = "REST"
    bpy.context.view_layer.update()

    # Special pre-landmark geometry realignments & wide prop removals (prevents mask/kanzashi from inflating head box!)
    if sid == "boa_amazon_purple":
        realign_boa_amazon_purple_to_minus_y(arm)
    elif sid == "nami_onigashima_kunoichi":
        # Protect diagonal kunoichi staff shaft (`x < -0.204`) from `head` vertex-group stripping!
        for mo in bpy.data.objects:
            if mo.type == "MESH":
                hg = mo.vertex_groups.get("head")
                cg = mo.vertex_groups.get("chest") or mo.vertex_groups.get("spine")
                if hg is not None and cg is not None:
                    mw_k = mo.matrix_world
                    for v in mo.data.vertices:
                        wp_k = mw_k @ v.co
                        if wp_k.x < -0.204 and wp_k.z >= 1.35:
                            hw_k = next((g.weight for g in v.groups if g.group == hg.index), 0.0)
                            if hw_k > 0.0:
                                hg.remove([v.index])
                                cw_k = next((g.weight for g in v.groups if g.group == cg.index), 0.0)
                                cg.add([v.index], min(1.0, cw_k + hw_k), "REPLACE")
    elif sid == "usopp_sogeking":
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

    if cfg.get("pre_landmark_remove"):
        remove_objects_by_substrings(tuple(cfg["pre_landmark_remove"]))

    if sid == "nami_pre_ts":
        for mo in list(bpy.data.objects):
            if mo.type == "MESH":
                remove_floating_calf_debris(mo)

    if cfg.get("tripo_torso_xy"):
        stabilize_posed_tripo_arm_weights_and_idle(arm)

    if cfg.get("delete_mat_faces"):
        for mo in list(bpy.data.objects):
            if mo.type == "MESH":
                delete_faces_by_material_names(mo, set(cfg["delete_mat_faces"]))

    if cfg.get("delete_bone_verts"):
        for mo in list(bpy.data.objects):
            if mo.type == "MESH":
                delete_verts_by_bone_names(mo, set(cfg["delete_bone_verts"]))

    lm = v7.discover_v7_landmarks(arm)

    # Apply explicit limb bone overrides for 3dsMax Twist / 7-segment Hana rigs
    if cfg.get("limb_overrides"):
        for k, v in cfg["limb_overrides"].items():
            if v in arm.data.bones:
                lm[k] = v

    # 1. Strip canon One Piece head, face, hair, hats, masks, glasses, headsets!
    v7.strip_canon_head_and_props(
        arm,
        lm,
        extra_remove_obj_names=cfg.get("extra_remove", ()),
    )

    # Extra Tripo 16-bone chin/earring/topknot box trim where `head` weight < 0.12
    if cfg.get("tripo_cranium_trim"):
        x0, x1, y0, y1, z0 = cfg["tripo_cranium_trim"]
        prot_arms = cfg.get("tripo_trim_protect_arms", True)
        for mo in list(bpy.data.objects):
            if mo.type == "MESH" and not mo.name.startswith("Orig_"):
                trim_tripo_cranium_box(mo, x0, x1, y0, y1, z0, protect_arm_bones=prot_arms)

    # Apply exact skull/neck landmarks & posed torso XY/Z center on Tripo single-mesh rigs
    if cfg.get("landmark_overrides"):
        for k, val in cfg["landmark_overrides"].items():
            lm[k] = Vector(val) if isinstance(val, tuple) else val
    if cfg.get("tripo_torso_xy"):
        tcx, tcy = cfg["tripo_torso_xy"]
        wcx, wcy = cfg.get("tripo_waist_xy", (tcx, tcy))
        lm["cx"] = tcx
        lm["chest_pos"] = Vector((tcx, tcy, cfg.get("tripo_chest_z", lm["chest_pos"].z)))
        lm["pelvis_pos"] = Vector((wcx, wcy, cfg.get("tripo_pelvis_z", lm["pelvis_pos"].z)))

    # 2. Repaint remaining body/garment textures + harmonize solid garment materials
    recolor_solid_materials(cfg.get("solid_mats", {}))
    if sid in ("usopp_fishman", "usopp_egghead_ssg"):
        slim_and_armor_usopp_dome_shoes(prefix, cfg.get("boot_hex", "#0f172a"))

    char_work = os.path.join(WORK_DIR, sid)
    if cfg.get("erase_boxes_uv"):
        seamless_heal_uv_boxes(char_work, prefix, cfg["erase_boxes_uv"])

    if cfg.get("wipe_patterns"):
        v7.wipe_canon_body_patterns(
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            preserve_skin=cfg.get("preserve_skin", True),
        )
    else:
        v7.restyle_scene_textures(
            char_work,
            prefix,
            primary_hex=cfg["primary_hex"],
            secondary_hex=cfg["secondary_hex"],
            accent_hex=cfg["accent_hex"],
            skin_tint_hex=cfg.get("skin_tint_hex"),
            preserve_skin=cfg.get("preserve_skin", True),
        )
    if cfg.get("dark_tint_hex"):
        tint_tripo_low_sat_dark_regions(char_work, prefix, cfg["dark_tint_hex"])
    recolor_solid_materials(cfg.get("solid_mats", {}))

    # 3. Graft Studio v7 3D Sculpted Anime Head + 360-Cranium 36-44 Lock Hair + Sculpted Headgear
    v7.graft_original_anime_head(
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

    # 4. Attach Studio v7 Tailored Upper Garment, Brocade/Plate Waist Belt + Battle Skirt & Sculpted Boots!
    outer_kws = (
        "furmantle", "furcollar", "leatherskirt", "elbaf_skirt", "kimonoskirt", "obisash",
        "splitskirt", "hanahalo", "cape", "coat_pl_", "object_12", "bag_pl_", "object_9",
        "domshoes", "object_23", "object_29", "kabuto", "stampedesash",
    )
    saved_names: list[tuple[bpy.types.Object, str]] = []
    for mo in list(bpy.data.objects):
        if mo.type == "MESH" and not mo.name.startswith("Orig_"):
            ml = (mo.name + " " + mo.data.name).lower()
            if any(k in ml for k in outer_kws):
                saved_names.append((mo, mo.name))
                mo.name = f"OrigTmp_{mo.name}"

    v7.attach_3d_torso_cuirass_and_pauldrons(
        arm,
        lm,
        prefix,
        armor_hex=cfg["cuirass_hex"],
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        style=cfg.get("cuirass_style", "valkyrie_corset_mantle"),
        add_pauldrons=cfg.get("add_pauldrons", True),
        add_storm_collar=cfg.get("add_storm_collar", True),
        work_dir=WORK_DIR,
    )
    if cfg.get("tripo_waist_xy"):
        lm["cx"] = cfg["tripo_waist_xy"][0]
    v7.attach_3d_waist_tassets_and_battle_skirt(
        arm,
        lm,
        prefix,
        skirt_hex=cfg["primary_hex"],
        belt_hex=cfg.get("belt_hex", cfg["secondary_hex"]),
        trim_hex=cfg["accent_hex"],
        glow_hex=cfg["glow_hex"],
        skirt_len_ratio=cfg.get("skirt_len_ratio", 0.20),
        work_dir=WORK_DIR,
    )
    if cfg.get("tripo_torso_xy"):
        lm["cx"] = cfg["tripo_torso_xy"][0]
    for mo, orig_nm in saved_names:
        mo.name = orig_nm

    v7.attach_3d_armored_bracers_and_greaves(
        arm,
        lm,
        prefix,
        armor_hex=cfg.get("boot_hex", cfg["secondary_hex"]),
        accent_hex=cfg["primary_hex"],
        trim_hex=cfg["accent_hex"],
        add_bracers=cfg.get("add_bracers", True),
        add_greaves=cfg.get("add_greaves", True),
        bladed_fins=cfg.get("bladed_fins", False),
        work_dir=WORK_DIR,
    )

    # 5. Optional Astral Weapon Reshape (Lyra Astral Storm Staff!)
    if cfg.get("weapon_kind"):
        v7.reshape_canon_weapon_into_astral_arm(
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
    out_mat = v7.make_solid_mat(f"Orig_{prefix}_OutlineMat", "#141020", roughness=1.0, specular=0.0, backface_culling=True)
    for mo in [
        o for o in list(bpy.data.objects)
        if o.type == "MESH"
        and "outline" not in o.name.lower()
        and not any(k in o.name.lower() for k in ("glow", "visor"))
    ]:
        v7.add_v7_outline(mo, out_mat, arm, lm["height"])

    sz = v7.export_rigged_glb(arm, out_glb)
    qa_png = os.path.join(WORK_DIR, f"qa_{sid}.png")
    v7.render_3d_qa_preview(out_glb, qa_png, samples=16, use_idle_pose=True)
    print(f"[Studio v7 Batch B] {out_rel} ({sz / 1024:.0f} KB, {time.time() - t0:.1f}s) -> {qa_png}", flush=True)
    return (sid, qa_png, sz)


# =============================================================================
# All 20 Studio v7 Batch B Specifications (7 Heroes + 13 Outfits)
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.20,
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
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#6d28d9",
        "hair_tip_hex": "#f472b6",
        "headgear": "star_diadem",
        "primary_hex": "#2563eb",
        "secondary_hex": "#0f172a",
        "accent_hex": "#fbbf24",
        "cuirass_hex": "#1d4ed8",
        "belt_hex": "#0f172a",
        "boot_hex": "#0f172a",
        "glow_hex": "#38bdf8",
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.20,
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.22,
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
        "pre_landmark_remove": ("sunglass",),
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.0,
        "solid_mats": {
            "Robin_SkyBlueVest": ("#3b0764", 0.64, 0.12),
            "Robin_PinkSarong": ("#581c87", 0.68, 0.08),
            "Robin_SarongWrap": ("#7e22ce", 0.68, 0.08),
            "Robin_SarongKnot": ("#f59e0b", 0.42, 0.38),
        },
    },
    # 5. boa_empress.glb -> Seraphina (Serpent-Star Empress)
    {
        "id": "boa_empress",
        "prefix": "Seraphina_SerpentEmpress",
        "is_outfit": False,
        "tripo_cranium_trim": (-0.22, 0.25, -0.27, 0.06, 1.495),
        "landmark_overrides": {
            "head_min": (-0.080, -0.225, 1.490),
            "head_max": (0.106, -0.025, 1.735),
            "neck_pos": (0.013, -0.115, 1.455),
            "cx": 0.013,
        },
        "tripo_torso_xy": (0.014, -0.112),
        "tripo_chest_z": 1.295,
        "tripo_pelvis_z": 1.045,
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
        "dark_tint_hex": "#3f0d24",
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.0,
        "add_bracers": False,
        "add_greaves": False,
    },
    # 6. usopp_sogeking.glb -> Zephyr (Hawk-Star Marksman)
    {
        "id": "usopp_sogeking",
        "prefix": "Zephyr_HawkMarksman",
        "is_outfit": False,
        "pre_landmark_remove": ("sogeking_mask", "sogeking_goggles"),
        "extra_remove": ("sogeking_mask", "sogeking_goggles"),
        "archetype": "male",
        "jaw_width": 0.98,
        "skin_mode": "sun_bronze",
        "skin_hex_fallback": "#d69e72",
        "eye_hex": "#f59e0b",
        "brow_hex": "#064e3b",
        "expression": "smirk",
        "mark_kind": "lightning_cheek",
        "mark_hex": "#f59e0b",
        "hair_style": "shonen_wolf_spikes",
        "hair_root_hex": "#064e3b",
        "hair_tip_hex": "#34d399",
        "headgear": "cyber_visor",
        "head_dark_hex": "#0f172a",
        "head_gold_hex": "#f59e0b",
        "primary_hex": "#047857",
        "secondary_hex": "#7f1d1d",
        "accent_hex": "#f59e0b",
        "cuirass_hex": "#064e3b",
        "belt_hex": "#111827",
        "boot_hex": "#111827",
        "glow_hex": "#34d399",
        "cuirass_style": "vanguard_open_coat",
        "skirt_len_ratio": 0.22,
        "erase_boxes_uv": [(0.360, 0.260, 0.560, 0.470)],
        "solid_mats": {
            "Sogeking_Crimson_Cape": ("#991b1b", 0.72, 0.06),
            "Sogeking_Kabuto_Green": ("#065f46", 0.50, 0.35),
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
        "pre_landmark_remove": ("object_18", "object_19", "object_20", "object_21", "safaribrim"),
        "delete_mat_faces": ("Usopp_SafariHatWhite", "Usopp_HatBandBrown"),
        "extra_remove": ("object_15", "object_18", "object_19", "object_20", "object_21", "hat", "glass", "hair", "headset"),
        "archetype": "male",
        "jaw_width": 1.05,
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
        "cuirass_style": "vanguard_open_coat",
        "skirt_len_ratio": 0.22,
        "solid_mats": {
            "Usopp_MustardOveralls": ("#065f46", 0.72, 0.08),
            "Usopp_BrownBoots": ("#0f172a", 0.56, 0.22),
            "Usopp_BluePouch": ("#064e3b", 0.68, 0.10),
            "Usopp_WhiteStraps": ("#1e293b", 0.66, 0.16),
            "Usopp_GoldBuckle": ("#f59e0b", 0.42, 0.38),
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.20,
        "erase_boxes_uv": [(0.898, 0.082, 0.994, 0.215)],
        "solid_mats": {
            "Nami_AquaTie": ("#0284c7", 0.64, 0.08),
            "Nami_WhiteTrim": ("#fbbf24", 0.42, 0.38),
        },
        "weapon_kind": "astral_staff",
    },
    # 9. nami_onigashima_kunoichi.glb (Lyra Cloudblade Kunoichi Armor)
    {
        "id": "nami_onigashima_kunoichi",
        "prefix": "Lyra_CloudbladeKunoichi",
        "is_outfit": True,
        "tripo_cranium_trim": (-0.202, 0.075, -0.26, 0.08, 1.425),
        "landmark_overrides": {
            "head_min": (-0.205, -0.185, 1.425),
            "head_max": (-0.025, 0.005, 1.655),
            "neck_pos": (-0.105, -0.085, 1.405),
            "cx": -0.085,
        },
        "tripo_torso_xy": (-0.075, -0.085),
        "tripo_chest_z": 1.265,
        "tripo_pelvis_z": 1.095,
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.18,
        "add_bracers": False,
        "add_greaves": False,
    },
    # 10. nami_elbaf_valkyrie.glb (Lyra Jotun Storm-Valkyrie)
    {
        "id": "nami_elbaf_valkyrie",
        "prefix": "Lyra_JotunValkyrie",
        "is_outfit": True,
        "pre_landmark_remove": ("elbaflegfur",),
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.20,
        "erase_boxes_uv": [(0.898, 0.082, 0.994, 0.215)],
        "solid_mats": {
            "Nami_ElbafLeather": ("#1e3a8a", 0.62, 0.16),
            "Nami_ElbafGold": ("#f59e0b", 0.42, 0.38),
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.22,
        "erase_boxes_uv": [(0.898, 0.082, 0.994, 0.215)],
        "solid_mats": {
            "Nami_WCIDressMat": ("#db2777", 0.66, 0.08),
            "Nami_WCIGoldTrim": ("#fbbf24", 0.42, 0.38),
        },
        "weapon_kind": "astral_staff",
    },
    # 12. robin_summer_resort.glb (Selene Solaria Resort Mage)
    {
        "id": "robin_summer_resort",
        "prefix": "Selene_SolariaResort",
        "is_outfit": True,
        "pre_landmark_remove": ("sunglass",),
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.20,
        "solid_mats": {
            "Robin_VioletTie": ("#6d28d9", 0.66, 0.08),
        },
    },
    # 13. robin_wano_geisha.glb (Selene Cloudblade Shrine Priestess)
    {
        "id": "robin_wano_geisha",
        "prefix": "Selene_ShrinePriestess",
        "is_outfit": True,
        "pre_landmark_remove": ("sunglass", "kanzashi"),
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.0,
        "solid_mats": {
            "ORobi_CrimsonSkirt": ("#be123c", 0.68, 0.06),
            "ORobi_EmeraldObi": ("#581c87", 0.58, 0.16),
            "ORobi_Gold": ("#f59e0b", 0.42, 0.38),
        },
    },
    # 14. robin_elbaf_scholar.glb (Selene Jotun Rune-Scholar)
    {
        "id": "robin_elbaf_scholar",
        "prefix": "Selene_JotunScholar",
        "is_outfit": True,
        "pre_landmark_remove": ("sunglass",),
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.0,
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
        "pre_landmark_remove": ("sunglass",),
        "extra_remove": ("sunglass",),
        "wipe_patterns": True,
        "preserve_skin": True,
        "archetype": "female",
        "eye_hex": "#f43f5e",
        "lip_hex": "#e11d48",
        "skin_mode": "astral_ivory",
        "skin_hex_fallback": "#f5d7c6",
        "mark_kind": "forehead_diamond",
        "hair_style": "heroine_long_flowing",
        "hair_root_hex": "#0f172a",
        "hair_tip_hex": "#e11d48",
        "headgear": "dragon_horns",
        "primary_hex": "#4c0519",
        "secondary_hex": "#0f172a",
        "accent_hex": "#e11d48",
        "cuirass_hex": "#4c0519",
        "glow_hex": "#e11d48",
        "cuirass_style": "valkyrie_corset_mantle",
        "bladed_fins": True,
        "skirt_len_ratio": 0.20,
        "solid_mats": {
            "Robin_DemonioCrimson": ("#4c0519", 0.62, 0.16),
            "Robin_ObsidianSteel": ("#0f172a", 0.50, 0.35),
            "Robin_DemonioVioletGlow": ("#e11d48", 0.42, 0.24),
        },
    },
    # 16. robin_holiday_violet.glb (Selene Prism Royal Violet)
    {
        "id": "robin_holiday_violet",
        "prefix": "Selene_PrismViolet",
        "is_outfit": True,
        "pre_landmark_remove": ("sunglass",),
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.20,
    },
    # 17. boa_summer_empress.glb (Seraphina Golden Sun-Empress)
    {
        "id": "boa_summer_empress",
        "prefix": "Seraphina_GoldenSun",
        "is_outfit": True,
        "delete_mat_faces": ("Boa_JetBlackHair",),
        "tripo_cranium_trim": (-0.22, 0.25, -0.27, 0.06, 1.495),
        "landmark_overrides": {
            "head_min": (-0.080, -0.225, 1.490),
            "head_max": (0.106, -0.025, 1.735),
            "neck_pos": (0.013, -0.115, 1.455),
            "cx": 0.013,
        },
        "tripo_torso_xy": (0.014, -0.112),
        "tripo_chest_z": 1.295,
        "tripo_pelvis_z": 1.045,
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.0,
        "add_bracers": False,
        "add_greaves": False,
        "solid_mats": {
            "Boa_GoldBikini": ("#f59e0b", 0.42, 0.38),
            "Boa_AquaSarong": ("#e11d48", 0.64, 0.10),
            "Boa_IvoryWrap": ("#fef3c7", 0.74, 0.05),
            "Boa_GoldCoralHeels": ("#f59e0b", 0.42, 0.38),
        },
    },
    # 18. boa_amazon_purple.glb (Seraphina Amethyst Sovereign)
    {
        "id": "boa_amazon_purple",
        "prefix": "Seraphina_AmethystSovereign",
        "is_outfit": True,
        "tripo_cranium_trim": (-0.21, 0.225, -0.38, 0.08, 1.415),
        "tripo_trim_protect_arms": False,
        "landmark_overrides": {
            "head_min": (-0.072, -0.230, 1.455),
            "head_max": (0.112, -0.030, 1.710),
            "neck_pos": (0.020, -0.120, 1.425),
            "cx": 0.015,
        },
        "tripo_torso_xy": (-0.035, -0.215),
        "tripo_waist_xy": (-0.105, -0.315),
        "tripo_chest_z": 1.265,
        "tripo_pelvis_z": 1.020,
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
        "dark_tint_hex": "#3b0764",
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.0,
        "add_bracers": False,
        "add_greaves": False,
    },
    # 19. boa_stampede_gown.glb (Seraphina Astral Gala Empress)
    {
        "id": "boa_stampede_gown",
        "prefix": "Seraphina_AstralGala",
        "is_outfit": True,
        "delete_mat_faces": ("Boa_JetBlackHair",),
        "tripo_cranium_trim": (-0.22, 0.25, -0.27, 0.06, 1.495),
        "landmark_overrides": {
            "head_min": (-0.080, -0.225, 1.490),
            "head_max": (0.106, -0.025, 1.735),
            "neck_pos": (0.013, -0.115, 1.455),
            "cx": 0.013,
        },
        "tripo_torso_xy": (0.014, -0.112),
        "tripo_chest_z": 1.295,
        "tripo_pelvis_z": 1.045,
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
        "cuirass_style": "valkyrie_corset_mantle",
        "skirt_len_ratio": 0.0,
        "add_bracers": False,
        "add_greaves": False,
        "solid_mats": {
            "Boa_StampedeCrimson": ("#9f1239", 0.62, 0.12),
            "Boa_PinkSilkSash": ("#fde047", 0.42, 0.38),
            "Boa_WhiteCape": ("#1e1b4b", 0.74, 0.06),
            "Boa_RoseCapeInner": ("#9f1239", 0.70, 0.08),
            "Boa_EmpressGold": ("#fde047", 0.42, 0.38),
            "Boa_CrimsonHeels": ("#1e1b4b", 0.48, 0.22),
        },
    },
    # 20. usopp_egghead_ssg.glb (Zephyr Neo-Aether Sniper Armor)
    {
        "id": "usopp_egghead_ssg",
        "prefix": "Zephyr_NeoAetherSniper",
        "is_outfit": True,
        "pre_landmark_remove": ("object_18", "object_19", "object_20", "object_21", "object_22"),
        "extra_remove": ("object_15", "object_18", "object_19", "object_20", "object_21", "object_22", "headset", "hat", "glass", "hair"),
        "archetype": "male",
        "jaw_width": 1.05,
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
        "cuirass_style": "vanguard_open_coat",
        "skirt_len_ratio": 0.22,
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
        print(f"\n=== [{idx}/{len(JOBS)}] Building Studio v7: {job['id']} ({job['prefix']}) ===", flush=True)
        build_one(job)

    previews = [(j["id"], os.path.join(WORK_DIR, f"qa_{j['id']}.png")) for j in JOBS if os.path.exists(os.path.join(WORK_DIR, f"qa_{j['id']}.png"))]
    v7.compose_portrait_qa_grid(previews, QA_GRID, cols=5)
    print(f"\n[Studio v7 Batch B COMPLETE] {len(previews)} GLBs & QA sheet built in {time.time() - t_start:.1f}s -> {QA_GRID}", flush=True)


if __name__ == "__main__":
    main()
