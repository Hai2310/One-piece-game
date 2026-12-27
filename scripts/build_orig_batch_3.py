#!/usr/bin/env python3
"""Hero Batch 3 Sculptor: 17 Original-IP Cel-Shaded 3D Hero/Form GLBs + 512x640 Portraits.

Strict Copyright-Free Original Designs:
  - Zero Marine Kanji
  - Zero Law Spotted Hat (sleek arctic fur hood)
  - Zero Ace Smiley Cowboy Hat (aviator goggles)
  - Zero Enel Tomoe Drums (6-star astral thunder halo ring)
  - Zero Fujitora X Forehead Scar (violet rune blindfold)
"""

from __future__ import annotations

import json
import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
if SCRIPT_DIR not in sys.path:
    sys.path.insert(0, SCRIPT_DIR)

import orig_anime_kit as kit  # noqa: E402
from orig_anime_kit import (  # noqa: E402
    HERO_ORIG_DIR,
    PORTRAIT_ORIG_DIR,
    OrigCharSpec,
    RigContext,
    run_pil,
)

SCRATCH_DIR = "/home/mhai/.gemini/antigravity/brain/a2d1e807-eeb0-46ff-bfc6-84174f24d3d8/scratch"


# ------------------------------------------------------------------ Scale-Invariant Runtime Fixes (Zero Edits to orig_anime_kit.py)

_orig_load_and_purge_donor = kit.load_and_purge_donor


def _scale_safe_add_open_garment_shell(
    bm: bmesh.types.BMesh,
    ring_centers: list[Vector],
    radii_xy: list[tuple[float, float]],
    slot_outer: str,
    slot_trim: str | None = None,
    arc_start: float = -0.34 * math.pi,
    arc_end: float = 1.34 * math.pi,
    segs: int = 16,
    thickness: float = 0.014,
    fwd_y: float = -1.0,
) -> list:
    """Scale-invariant garment shell (avoids 0.02m inner-wall explosion on 0.01-scale armatures)."""
    n = len(ring_centers)
    if n < 2:
        return []
    outer_grid: list[list] = []
    inner_grid: list[list] = []
    faces: list = []

    for i, c in enumerate(ring_centers):
        rx, ry = radii_xy[min(i, len(radii_xy) - 1)]
        ro_row, ri_row = [], []
        in_rx = max(rx * 0.18, rx - thickness)
        in_ry = max(ry * 0.18, ry - thickness)
        for s in range(segs + 1):
            t = s / float(segs)
            ang = arc_start + (arc_end - arc_start) * t
            dx = math.cos(ang)
            dy_back = math.sin(ang) * (-fwd_y)
            po = Vector((c.x + dx * rx, c.y + dy_back * ry, c.z))
            pi = Vector((c.x + dx * in_rx, c.y + dy_back * in_ry, c.z))
            ro_row.append(bm.verts.new(po))
            ri_row.append(bm.verts.new(pi))
        outer_grid.append(ro_row)
        inner_grid.append(ri_row)

    outer_faces, trim_faces = [], []
    for i in range(n - 1):
        is_bottom_trim = (i == n - 2) and (slot_trim is not None)
        for s in range(segs):
            try:
                fo = bm.faces.new((outer_grid[i][s], outer_grid[i][s + 1], outer_grid[i + 1][s + 1], outer_grid[i + 1][s]))
                fi = bm.faces.new((inner_grid[i][s + 1], inner_grid[i][s], inner_grid[i + 1][s], inner_grid[i + 1][s + 1]))
                if is_bottom_trim or s == 0 or s == segs - 1:
                    trim_faces.extend([fo, fi])
                else:
                    outer_faces.extend([fo, fi])
                faces.extend([fo, fi])
            except ValueError:
                pass
        for edge_s in (0, segs):
            try:
                fe = (
                    bm.faces.new((outer_grid[i][0], inner_grid[i][0], inner_grid[i + 1][0], outer_grid[i + 1][0]))
                    if edge_s == 0
                    else bm.faces.new((inner_grid[i][segs], outer_grid[i][segs], outer_grid[i + 1][segs], outer_grid[i + 1][segs]))
                )
                trim_faces.append(fe)
                faces.append(fe)
            except ValueError:
                pass

    for s in range(segs):
        try:
            ft = bm.faces.new((inner_grid[0][s], outer_grid[0][s], outer_grid[0][s + 1], inner_grid[0][s + 1]))
            fb = bm.faces.new((outer_grid[n - 1][s], inner_grid[n - 1][s], inner_grid[n - 1][s + 1], outer_grid[n - 1][s + 1]))
            trim_faces.extend([ft, fb])
            faces.extend([ft, fb])
        except ValueError:
            pass

    zs = [p.z for p in ring_centers]
    span = max(1e-5, max(zs) - min(zs))
    z0, z1 = min(zs) - 0.05 * span, max(zs) + 0.05 * span
    kit.map_bm_faces_to_slot(bm, outer_faces, slot_outer, z0, z1)
    kit.map_bm_faces_to_slot(bm, trim_faces, slot_trim or slot_outer, z0, z1)
    return faces


def _scale_safe_add_hair_lock(
    bm: bmesh.types.BMesh,
    ctrl: list[Vector],
    w0: float,
    t0: float,
    slot: str = "hair",
) -> None:
    """Scale-invariant hair lock taper (avoids 0.004m lock inflation on 0.01-scale armatures)."""
    pts = kit.catmull_rom(ctrl, 3)
    n = max(1, len(pts) - 1)
    rads = []
    for i in range(len(pts)):
        u = i / float(n)
        profile = (1.0 - 0.88 * (u ** 1.25)) * (0.78 + 0.30 * math.sin(min(1.0, u * 2.2) * math.pi))
        rads.append((max(w0 * 0.08, w0 * profile), max(t0 * 0.08, t0 * profile)))
    kit.add_lofted_tube(bm, pts, rads, slot, sides=6)


def _scale_safe_finalize_mesh_obj(
    name: str,
    bm: bmesh.types.BMesh,
    mat: bpy.types.Material,
    subsurf_levels: int = 1,
) -> bpy.types.Object:
    bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-7)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    obj.data.materials.append(mat)

    if subsurf_levels > 0 and len(mesh.polygons) < 9500:
        mod = obj.modifiers.new(name="Subsurf", type="SUBSURF")
        mod.levels = subsurf_levels
        mod.render_levels = subsurf_levels
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_apply(modifier=mod.name)
        for poly in obj.data.polygons:
            poly.use_smooth = True
    return obj


def _patched_load_and_purge_donor(donor_rel_path: str) -> RigContext:
    ctx = _orig_load_and_purge_donor(donor_rel_path)

    # Sanitize any donor empty parent object names (e.g. `.fbx` root empties) while preserving bone names
    p = ctx.arm.parent
    depth = 0
    while p is not None:
        p.name = f"OrigRigRoot_{depth}"
        p = p.parent
        depth += 1

    # Guard 1: If a donor rig's rest-pose neck bone sits below chest or above head (e.g. doflamingo_string),
    # fall back to chest->head interpolation so the neck & collar stay cleanly at shoulder height.
    chest_b = ctx.anat.get("chest")
    neck_b = ctx.anat.get("neck")
    head_b = ctx.anat.get("head")
    if chest_b and neck_b and head_b and neck_b != chest_b:
        cz = ctx.bone_world_head[chest_b].z
        nz = ctx.bone_world_head[neck_b].z
        hz = ctx.bone_world_head[head_b].z
        if nz < cz - 0.01 * ctx.height or nz > hz + 0.02 * ctx.height:
            ctx.anat["neck"] = chest_b
            ctx.deform_segments = [seg for seg in ctx.deform_segments if seg[0] != neck_b]

    # Guard 2: If `weapon_r` is a detached floating projectile socket far from `hand_r` (e.g. kizaru_light),
    # bind hand-held weapons directly to `hand_r`.
    wep_r = ctx.anat.get("weapon_r")
    hand_r = ctx.anat.get("hand_r")
    if wep_r and hand_r and wep_r in ctx.bone_world_head and hand_r in ctx.bone_world_head:
        if (ctx.bone_world_head[wep_r] - ctx.bone_world_head[hand_r]).length > 0.22 * ctx.height:
            ctx.anat["weapon_r"] = hand_r

    return ctx


def _patched_render_portrait_and_qa(
    glb_path: str,
    portrait_path: str | None,
    qa_path: str | None,
    bg_top_hex: str = "#0f172a",
    bg_bot_hex: str = "#1e1b4b",
    aura_hex: str = "#38bdf8",
    accent_hex: str = "#facc15",
    fwd_y: float = -1.0,
) -> None:
    """Centered portrait & QA renderer supporting both 1.0-scale and 0.01-scale armatures."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    arm = max(arms, key=lambda a: len(a.data.bones)) if arms else None
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH" and o.visible_get()]
    core_meshes = [
        o for o in meshes
        if any(k in o.name for k in ("BodyOutfit", "HeadFace", "HeadGearHair"))
        and "Outline" not in o.name
    ] or meshes

    bad_mats = [m.name for m in bpy.data.materials if m.name.lower().startswith(("pl_", "mi_p0", "tripo_"))]
    if bad_mats:
        raise RuntimeError(f"Copyrighted material leaked in {glb_path}: {bad_mats}")

    for m in bpy.data.materials:
        if "outline" in m.name.lower():
            m.use_backface_culling = True

    if arm:
        if arm.animation_data:
            arm.animation_data.action = None
        for pb in arm.pose.bones:
            pb.matrix_basis = Matrix.Identity(4)
    bpy.context.view_layer.update()

    mn, mx = kit._world_bbox(core_meshes)
    h = max(1e-4, mx.z - mn.z)

    sc = bpy.context.scene
    cam = bpy.data.objects.new("OrigCam", bpy.data.cameras.new("OrigCam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.clip_start = max(1e-5, h * 0.01)
    cam.data.clip_end = max(30.0, h * 60.0)

    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.display.shading.light = "STUDIO"
    if hasattr(sc.display.shading, "show_specular_highlight"):
        sc.display.shading.show_specular_highlight = False
    sc.display.shading.show_backface_culling = True
    sc.render.film_transparent = True

    def aim_cam(target_pt, offset_vec):
        cam.location = Vector(target_pt) + Vector(offset_vec)
        direction = (Vector(target_pt) - cam.location).normalized()
        cam.rotation_mode = "QUATERNION"
        cam.rotation_quaternion = direction.to_track_quat("-Z", "Y")

    actions = list(bpy.data.actions)
    idle_act = next((a for a in actions if "idle" in a.name.lower()), actions[0] if actions else None)
    atk_act = next((a for a in actions if any(k in a.name.lower() for k in ("attack", "skill", "run"))), idle_act)

    if qa_path:
        os.makedirs(os.path.dirname(os.path.abspath(qa_path)), exist_ok=True)
        sc.render.resolution_x = 380
        sc.render.resolution_y = 480
        dist = h * 5.0
        fy_cam = fwd_y * dist
        shots = [
            ("FRONT REST", None, (0.0, fy_cam, 0.0)),
            ("BACK REST", None, (0.0, -fy_cam, 0.0)),
            ("IDLE POSE", idle_act, (-fwd_y * dist * 0.28, fy_cam * 0.95, dist * 0.05)),
            ("COMBAT POSE", atk_act, (fwd_y * dist * 0.36, fy_cam * 0.92, dist * 0.05)),
        ]
        panels = []
        for idx, (label, act, off) in enumerate(shots):
            if arm:
                if act:
                    if not arm.animation_data:
                        arm.animation_data_create()
                    arm.animation_data.action = act
                    f0, f1 = act.frame_range
                    sc.frame_set(int((f0 + f1) * 0.5))
                else:
                    if arm.animation_data:
                        arm.animation_data.action = None
                    for pb in arm.pose.bones:
                        pb.matrix_basis = Matrix.Identity(4)
                bpy.context.view_layer.update()
            pmn, pmx = kit._world_bbox(meshes)
            cmn, cmx = kit._world_bbox(core_meshes)
            ph = max(1e-4, pmx.z - pmn.z)
            ch = max(1e-4, cmx.z - cmn.z)
            pw = max(pmx.x - pmn.x, pmx.y - pmn.y)
            cam.data.ortho_scale = max(h, ph, pw * 0.85) * 1.24
            aim_cam(((cmn.x + cmx.x) * 0.5, (cmn.y + cmx.y) * 0.5, cmn.z + ch * 0.50), off)
            tp = f"/tmp/orig_qa_{idx}_{os.getpid()}.png"
            sc.render.filepath = tp
            bpy.ops.render.render(write_still=True)
            panels.append((label, tp))

        run_pil(f"""
import json, os
from PIL import Image, ImageDraw
panels = json.loads({json.dumps(panels)!r})
sheet = Image.new("RGBA", (760, 960), (18, 24, 38, 255))
dr = ImageDraw.Draw(sheet)
for (x0, y0), (lbl, p) in zip([(0,0),(380,0),(0,480),(380,480)], panels):
    im = Image.open(p).convert("RGBA")
    sheet.alpha_composite(im, (x0, y0))
    dr.text((x0 + 12, y0 + 10), lbl, fill=(250, 204, 21, 255))
    os.remove(p)
sheet.convert("RGB").save({qa_path!r})
""")

    if portrait_path:
        os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)
        if arm and idle_act:
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = idle_act
            f0, f1 = idle_act.frame_range
            sc.frame_set(int((f0 + f1) * 0.5))
            bpy.context.view_layer.update()
        cmn, cmx = kit._world_bbox(core_meshes)
        ch = max(1e-4, cmx.z - cmn.z)
        cw = max(cmx.x - cmn.x, cmx.y - cmn.y)
        sc.render.resolution_x = 512
        sc.render.resolution_y = 640
        is_wide = cw > ch * 1.25
        cam.data.ortho_scale = (max(cw, ch) * 0.92) if is_wide else (ch * 0.60)
        focus_z = cmn.z + ch * (0.56 if is_wide else 0.74)
        dist = max(ch, cw) * 5.0
        aim_cam(((cmn.x + cmx.x) * 0.5, (cmn.y + cmx.y) * 0.5, focus_z), (-fwd_y * dist * 0.14, fwd_y * dist * 0.98, dist * 0.04))
        tmp_port = f"/tmp/orig_port_{os.getpid()}.png"
        sc.render.filepath = tmp_port
        bpy.ops.render.render(write_still=True)

        p_cfg = {
            "fg": tmp_port,
            "out": portrait_path,
            "top": bg_top_hex,
            "bot": bg_bot_hex,
            "aura": aura_hex,
            "acc": accent_hex,
        }
        run_pil(f"""
import json, math, os
from PIL import Image, ImageDraw, ImageFilter

c = json.loads({json.dumps(p_cfg)!r})
def h2rgb(h, a=255):
    h = h.lstrip('#')
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16), a)

W, H = 512, 640
bg = Image.new("RGBA", (W, H), (12, 16, 30, 255))
dr = ImageDraw.Draw(bg)
c0 = h2rgb(c["top"])
c1 = h2rgb(c["bot"])
for y in range(H):
    t = y / float(H - 1)
    col = (int(c0[0]*(1-t)+c1[0]*t), int(c0[1]*(1-t)+c1[1]*t), int(c0[2]*(1-t)+c1[2]*t), 255)
    dr.line([(0, y), (W, y)], fill=col)

aura_layer = Image.new("RGBA", (W, H), (0, 0, 0, 0))
adr = ImageDraw.Draw(aura_layer)
au = h2rgb(c["aura"], 135)
ac = h2rgb(c["acc"], 155)
adr.ellipse([(36, 60), (476, 500)], fill=(au[0], au[1], au[2], 76))
adr.ellipse([(96, 110), (416, 430)], outline=ac, width=5)
for k in range(24):
    ang = (2.0 * math.pi * k) / 24.0
    r0 = 155 + (k % 3) * 24
    r1 = 340
    x0, y0 = 256 + math.cos(ang)*r0, 270 + math.sin(ang)*r0
    x1, y1 = 256 + math.cos(ang+0.03)*r1, 270 + math.sin(ang+0.03)*r1
    x2, y2 = 256 + math.cos(ang-0.03)*r1, 270 + math.sin(ang-0.03)*r1
    adr.polygon([(x0, y0), (x1, y1), (x2, y2)], fill=(ac[0], ac[1], ac[2], 42))
aura_layer = aura_layer.filter(ImageFilter.GaussianBlur(4))
bg.alpha_composite(aura_layer)

fg = Image.open(c["fg"]).convert("RGBA")
alpha = fg.split()[3]
rim = Image.new("RGBA", (W, H), h2rgb(c["aura"], 220))
rim.putalpha(alpha)
rim = rim.filter(ImageFilter.GaussianBlur(7))
bg.alpha_composite(rim)
bg.alpha_composite(fg)

bg.convert("RGB").save(c["out"], "JPEG", quality=92, optimize=True)
os.remove(c["fg"])
""")


kit.add_open_garment_shell = _scale_safe_add_open_garment_shell
kit._add_hair_lock = _scale_safe_add_hair_lock
kit.finalize_mesh_obj = _scale_safe_finalize_mesh_obj
kit.load_and_purge_donor = _patched_load_and_purge_donor
kit.render_portrait_and_qa = _patched_render_portrait_and_qa


# ------------------------------------------------------------------ Hero Batch 3 Blueprints (17 Heroes & Forms)


def get_batch_3_specs() -> list[OrigCharSpec]:
    return [
        # 1. smoker_white.glb — Vane White-Mist Enforcer
        OrigCharSpec(
            slug="smoker_white",
            donor_glb="models/heroes/smoker_white.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "smoker_white.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "smoker_white.jpg"),
            qa_path=os.path.join(SCRATCH_DIR, "qa_smoker_white.jpg"),
            muscle_scale=1.10,
            hair_style="slick_back",
            hair_hex="#e2e8f0",
            hair_tip_hex="#f8fafc",
            eye_style="elder_stern",
            eye_hex="#64748b",
            mouth_style="stern_line",
            garment="long_battle_coat",
            primary_hex="#f1f5f9",
            secondary_hex="#1e293b",
            accent_hex="#0d9488",
            inner_hex="#e2e8f0",
            cape_style="admiral_coat",
            trouser_style="tailored_slacks",
            weapon="rune_jutte",
            weapon_hex="#94a3b8",
            glow_hex="#99f6e4",
            bg_top_hex="#0f172a",
            bg_bot_hex="#134e4a",
        ),
        # 2. smoker_logia.glb — Vane Spectral Mist Avatar
        OrigCharSpec(
            slug="smoker_logia",
            donor_glb="models/heroes/smoker_logia.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "smoker_logia.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/smoker_logia.jpg"),
            muscle_scale=1.14,
            skin_hex="#bae6fd",
            hair_style="slick_back",
            hair_hex="#e2e8f0",
            hair_tip_hex="#38bdf8",
            eye_style="phantom_glow",
            eye_hex="#38bdf8",
            mouth_style="stern_line",
            garment="long_battle_coat",
            primary_hex="#e2e8f0",
            secondary_hex="#0f172a",
            accent_hex="#38bdf8",
            inner_hex="#f8fafc",
            cape_style="flame_cloud_stole",
            weapon="rune_jutte",
            weapon_hex="#cbd5e1",
            glow_hex="#cbd5e1",
            bg_top_hex="#082f49",
            bg_bot_hex="#1e293b",
        ),
        # 3. law_surgeon.glb — Kurogane Spatial Blade Savant
        OrigCharSpec(
            slug="law_surgeon",
            donor_glb="models/heroes/law_surgeon.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "law_surgeon.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "law_surgeon.jpg"),
            qa_path=os.path.join(SCRATCH_DIR, "qa_law_surgeon.jpg"),
            hair_style="ronin_wolfcut",
            hair_hex="#0f172a",
            face_mark="goatee_sharp",
            eye_style="stoic_blade",
            eye_hex="#f59e0b",
            mouth_style="stoic_smirk",
            headgear="arctic_fur_hood",
            inner_hex="#e2e8f0",
            garment="long_battle_coat",
            primary_hex="#18181b",
            secondary_hex="#1e3a8a",
            accent_hex="#facc15",
            weapon="spatial_nodachi",
            weapon_hex="#e2e8f0",
            glow_hex="#38bdf8",
            bg_top_hex="#0c192c",
            bg_bot_hex="#1e1b4b",
        ),
        # 4. ace_flame.glb — Ignis Solar-Fist Maverick
        OrigCharSpec(
            slug="ace_flame",
            donor_glb="models/heroes/ace_flame.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "ace_flame.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "ace_flame.jpg"),
            hair_style="wild_spiky",
            hair_hex="#18181b",
            hair_tip_hex="#f97316",
            headgear="aviator_goggles",
            eye_style="shonen_fierce",
            eye_hex="#ea580c",
            mouth_style="confident_grin",
            face_mark="flame_cheek",
            garment="open_vest_sash",
            primary_hex="#9a3412",
            secondary_hex="#18181b",
            accent_hex="#f97316",
            inner_hex="#fed7aa",
            trouser_style="cropped_cuffed",
            glow_hex="#fb923c",
            bg_top_hex="#431407",
            bg_bot_hex="#18181b",
        ),
        # 5. enel_god.glb — Raijin Sky-Thunder Sovereign
        OrigCharSpec(
            slug="enel_god",
            donor_glb="models/heroes/enel_god.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "enel_god.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "enel_god.jpg"),
            hair_style="slick_back",
            hair_hex="#e0f2fe",
            hair_tip_hex="#38bdf8",
            headgear="astral_crown",
            eye_style="noble_sharp",
            eye_hex="#38bdf8",
            mouth_style="stoic_smirk",
            garment="shirtless_sash",
            primary_hex="#0284c7",
            secondary_hex="#f8fafc",
            accent_hex="#f59e0b",
            inner_hex="#e0f2fe",
            trouser_style="baggy_hakama",
            weapon="thunder_polearm",
            weapon_hex="#facc15",
            back_prop="thunder_halo_ring",
            glow_hex="#38bdf8",
            bg_top_hex="#082f49",
            bg_bot_hex="#0f172a",
        ),
        # 6. enel_amaru.glb — Raijin 200M-Volt Storm Avatar
        OrigCharSpec(
            slug="enel_amaru",
            donor_glb="models/heroes/enel_amaru.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "enel_amaru.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/enel_amaru.jpg"),
            archetype="titan",
            muscle_scale=1.36,
            skin_hex="#38bdf8",
            hair_style="solar_flames",
            hair_hex="#facc15",
            hair_tip_hex="#38bdf8",
            eye_style="phantom_glow",
            eye_hex="#fef08a",
            mouth_style="fierce_fangs",
            garment="shirtless_sash",
            primary_hex="#0284c7",
            secondary_hex="#0369a1",
            accent_hex="#facc15",
            trouser_style="baggy_hakama",
            cape_style="flame_cloud_stole",
            back_prop="thunder_halo_ring",
            glow_hex="#fef08a",
            bg_top_hex="#0369a1",
            bg_bot_hex="#172554",
        ),
        # 7. magellan_venom.glb — Malakor Abyss-Venom Warden
        OrigCharSpec(
            slug="magellan_venom",
            donor_glb="models/heroes/magellan_venom.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "magellan_venom.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "magellan_venom.jpg"),
            archetype="titan",
            muscle_scale=1.24,
            hair_style="slick_back",
            hair_hex="#1e1b4b",
            facial_hair="full_dark_beard",
            headgear="horned_helm",
            eye_style="elder_stern",
            eye_hex="#c084fc",
            mouth_style="stern_line",
            garment="titan_warlord_armor",
            primary_hex="#1e1b4b",
            secondary_hex="#4c1d95",
            accent_hex="#c084fc",
            cape_style="demon_wings",
            glow_hex="#a855f7",
            bg_top_hex="#2e1065",
            bg_bot_hex="#090d16",
        ),
        # 8. magellan_demon.glb — Malakor Crimson Plague Archdemon
        OrigCharSpec(
            slug="magellan_demon",
            donor_glb="models/heroes/magellan_demon.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "magellan_demon.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/magellan_demon.jpg"),
            archetype="titan",
            muscle_scale=1.38,
            skin_hex="#be123c",
            hair_style="slick_back",
            hair_hex="#4c0519",
            headgear="horned_helm",
            eye_style="phantom_glow",
            eye_hex="#fda4af",
            mouth_style="fierce_fangs",
            garment="titan_warlord_armor",
            primary_hex="#881337",
            secondary_hex="#4c0519",
            accent_hex="#fb7185",
            cape_style="demon_wings",
            glow_hex="#f43f5e",
            bg_top_hex="#4c0519",
            bg_bot_hex="#18040c",
        ),
        # 9. marco_phoenix.glb — Aurelius Azure-Phoenix Commander
        OrigCharSpec(
            slug="marco_phoenix",
            donor_glb="models/heroes/marco_phoenix.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "marco_phoenix.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "marco_phoenix.jpg"),
            hair_style="feathered_phoenix",
            hair_hex="#facc15",
            hair_tip_hex="#22d3ee",
            eye_style="noble_sharp",
            eye_hex="#22d3ee",
            mouth_style="confident_grin",
            garment="open_vest_sash",
            primary_hex="#581c87",
            secondary_hex="#1e293b",
            accent_hex="#facc15",
            trouser_style="cropped_cuffed",
            cape_style="phoenix_wings",
            glow_hex="#22d3ee",
            bg_top_hex="#083344",
            bg_bot_hex="#3b0764",
        ),
        # 10. doflamingo_string.glb — Vesper Scarlet-Plume Marionette
        OrigCharSpec(
            slug="doflamingo_string",
            donor_glb="models/heroes/doflamingo_string.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "doflamingo_string.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "doflamingo_string.jpg"),
            qa_path=os.path.join(SCRATCH_DIR, "qa_doflamingo_string.jpg"),
            hair_style="wild_spiky",
            hair_hex="#fef08a",
            hair_tip_hex="#fde047",
            eye_style="cyber_visor",
            mouth_style="confident_grin",
            garment="open_vest_sash",
            primary_hex="#e11d48",
            secondary_hex="#881337",
            accent_hex="#facc15",
            inner_hex="#18181b",
            boot_hex="#18181b",
            trouser_style="cropped_cuffed",
            cape_style="feather_plume_cloak",
            glow_hex="#f43f5e",
            bg_top_hex="#4c0519",
            bg_bot_hex="#18181b",
        ),
        # 11. kizaru_light.glb — Solarius Prismatic Light Arbiter
        OrigCharSpec(
            slug="kizaru_light",
            donor_glb="models/heroes/kizaru_light.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "kizaru_light.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "kizaru_light.jpg"),
            hair_style="slick_back",
            hair_hex="#292524",
            eye_style="cyber_visor",
            mouth_style="stoic_smirk",
            garment="cavalier_suit",
            primary_hex="#d97706",
            secondary_hex="#b45309",
            inner_hex="#065f46",
            accent_hex="#fef08a",
            trouser_style="tailored_slacks",
            cape_style="admiral_coat",
            weapon="photon_sword",
            glow_hex="#fde047",
            bg_top_hex="#451a03",
            bg_bot_hex="#064e3b",
        ),
        # 12. akainu_magma.glb — Vulcan Magma Grand Marshal
        OrigCharSpec(
            slug="akainu_magma",
            donor_glb="models/heroes/akainu_magma.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "akainu_magma.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "akainu_magma.jpg"),
            qa_path=os.path.join(SCRATCH_DIR, "qa_akainu_magma.jpg"),
            muscle_scale=1.18,
            hair_style="buzz_marshal",
            hair_hex="#1c1917",
            headgear="marshal_visor_cap",
            eye_style="elder_stern",
            eye_hex="#f97316",
            mouth_style="stern_line",
            garment="cavalier_suit",
            primary_hex="#991b1b",
            secondary_hex="#450a0a",
            accent_hex="#f97316",
            inner_hex="#f8fafc",
            trouser_style="tailored_slacks",
            cape_style="admiral_coat",
            glow_hex="#fb923c",
            bg_top_hex="#450a0a",
            bg_bot_hex="#1c1917",
        ),
        # 13. aokiji_frost.glb — Glacius Absolute-Zero Arbiter
        OrigCharSpec(
            slug="aokiji_frost",
            donor_glb="models/heroes/aokiji_frost.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "aokiji_frost.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "aokiji_frost.jpg"),
            hair_style="ronin_wolfcut",
            hair_hex="#0f172a",
            hair_tip_hex="#38bdf8",
            eye_style="stoic_blade",
            eye_hex="#7dd3fc",
            mouth_style="stoic_smirk",
            garment="long_battle_coat",
            primary_hex="#0369a1",
            secondary_hex="#0f172a",
            accent_hex="#7dd3fc",
            inner_hex="#e0f2fe",
            trouser_style="tailored_slacks",
            cape_style="admiral_coat",
            weapon="glacial_sabre",
            glow_hex="#7dd3fc",
            bg_top_hex="#082f49",
            bg_bot_hex="#0f172a",
        ),
        # 14. katakuri_mochi.glb — Morvain Foresight Lance Warlord
        OrigCharSpec(
            slug="katakuri_mochi",
            donor_glb="models/heroes/katakuri_mochi.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "katakuri_mochi.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "katakuri_mochi.jpg"),
            muscle_scale=1.20,
            hair_style="spiky_warlord",
            hair_hex="#9d174d",
            hair_tip_hex="#f43f5e",
            eye_style="stoic_blade",
            eye_hex="#e11d48",
            mouth_style="fierce_fangs",
            face_mark="dual_war_stripes",
            garment="titan_warlord_armor",
            primary_hex="#18181b",
            secondary_hex="#27272a",
            inner_hex="#f8fafc",
            accent_hex="#ec4899",
            weapon="star_trident",
            weapon_hex="#e2e8f0",
            glow_hex="#f472b6",
            bg_top_hex="#500724",
            bg_bot_hex="#18181b",
        ),
        # 15. fujitora_gravity.glb — Seijuro Star-Gravity Kensai
        OrigCharSpec(
            slug="fujitora_gravity",
            donor_glb="models/heroes/fujitora_gravity.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "fujitora_gravity.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "fujitora_gravity.jpg"),
            hair_style="slick_back",
            hair_hex="#334155",
            facial_hair="trimmed_royal",
            eye_style="blindfold_rune",
            mouth_style="stern_line",
            garment="ronin_haori",
            primary_hex="#581c87",
            secondary_hex="#3b0764",
            accent_hex="#c084fc",
            inner_hex="#f3e8ff",
            trouser_style="baggy_hakama",
            cape_style="admiral_coat",
            weapon="cane_katana",
            weapon_hex="#e2e8f0",
            glow_hex="#d8b4fe",
            bg_top_hex="#3b0764",
            bg_bot_hex="#0f172a",
        ),
        # 16. sengoku_base.glb — Auron Golden Zenith Marshal
        OrigCharSpec(
            slug="sengoku_base",
            donor_glb="models/heroes/sengoku_base.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "sengoku_base.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "sengoku_base.jpg"),
            muscle_scale=1.14,
            hair_style="slick_back",
            hair_hex="#1e293b",
            hair_tip_hex="#94a3b8",
            facial_hair="braided_beard",
            headgear="astral_crown",
            eye_style="elder_stern",
            eye_hex="#d97706",
            mouth_style="stern_line",
            garment="cavalier_suit",
            primary_hex="#f8fafc",
            secondary_hex="#e2e8f0",
            accent_hex="#f59e0b",
            inner_hex="#fef9c3",
            trouser_style="tailored_slacks",
            cape_style="admiral_coat",
            glow_hex="#fde047",
            bg_top_hex="#451a03",
            bg_bot_hex="#1e293b",
        ),
        # 17. sengoku_buddha.glb — Auron Radiant Seraph Colossus
        OrigCharSpec(
            slug="sengoku_buddha",
            donor_glb="models/heroes/sengoku_buddha.glb",
            out_glb=os.path.join(HERO_ORIG_DIR, "sengoku_buddha.glb"),
            portrait_path=os.path.join(PORTRAIT_ORIG_DIR, "forms/sengoku_buddha.jpg"),
            archetype="titan",
            muscle_scale=1.38,
            skin_hex="#facc15",
            hair_style="slick_back",
            hair_hex="#b45309",
            facial_hair="braided_beard",
            headgear="astral_crown",
            eye_style="phantom_glow",
            eye_hex="#fef9c3",
            mouth_style="stern_line",
            garment="titan_warlord_armor",
            primary_hex="#eab308",
            secondary_hex="#ca8a04",
            accent_hex="#fef08a",
            inner_hex="#fde047",
            boot_hex="#a16207",
            cape_style="flame_cloud_stole",
            back_prop="thunder_halo_ring",
            glow_hex="#fef08a",
            bg_top_hex="#713f12",
            bg_bot_hex="#1c1917",
        ),
    ]


def build_batch_contact_sheet(specs: list[OrigCharSpec], out_sheet: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(out_sheet)), exist_ok=True)
    items = [(s.slug, s.portrait_path) for s in specs if s.portrait_path]
    run_pil(f"""
import json
from PIL import Image, ImageDraw

items = json.loads({json.dumps(items)!r})
cols = 6
rows = (len(items) + cols - 1) // cols
cw, ch = 256, 320
sheet = Image.new("RGB", (cols * cw, rows * ch), (15, 23, 42))
dr = ImageDraw.Draw(sheet)
for idx, (slug, p) in enumerate(items):
    c = idx % cols
    r = idx // cols
    im = Image.open(p).convert("RGB").resize((cw, ch), Image.Resampling.LANCZOS)
    sheet.paste(im, (c * cw, r * ch))
    dr.rectangle([(c * cw, r * ch), (c * cw + cw - 1, r * ch + 22)], fill=(15, 23, 42))
    dr.text((c * cw + 8, r * ch + 5), slug, fill=(250, 204, 21))
sheet.save({out_sheet!r}, "JPEG", quality=90)
""")


def main() -> None:
    specs = get_batch_3_specs()
    results = []
    for idx, spec in enumerate(specs, start=1):
        print(f"\n=== [Batch 3: {idx}/{len(specs)}] Building {spec.slug} ===")
        res = kit.build_original_character(spec)
        results.append(res)

    sheet_path = os.path.join(SCRATCH_DIR, "qa_batch_3_portraits.jpg")
    build_batch_contact_sheet(specs, sheet_path)
    print(f"\n[Batch 3] Built all {len(results)} characters & contact sheet -> {sheet_path}")


if __name__ == "__main__":
    main()
