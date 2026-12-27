#!/usr/bin/env python3
"""
Draco + WebP GLB Batch Compressor via Blender 4.2.

Compresses GLB models with:
  - Texture downscaling to max 1024px (preserving aspect ratio) + WebP (quality=85)
  - Google Draco mesh compression (level=6, pos=14, norm=10, uv=12, generic=12)
  - Strict re-import validation (bones, animations, mesh count, Z bounds <= 0.02m, >= 10% size reduction)
  - Automatic fallback to WebP-only (no Draco) if Draco validation fails
  - Optional Workbench visual pilot rendering (front.idle, front.run)
"""

import argparse
import json
import math
import os
import shutil
import sys
import tempfile

import bpy
from mathutils import Matrix, Vector


def _eval_z_bounds(armatures):
    """Evaluate world Z min/max across all meshes in a deterministic pose.

    Uses the first 'idle*' action at mid-frame if available, otherwise rest pose.
    Returns (z_min, z_max) after restoring original action/frame state.
    """
    sc = bpy.context.scene
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        return (0.0, 0.0)

    saved_frame = sc.frame_current
    saved_actions = []
    for arm in armatures:
        cur = arm.animation_data.action if arm.animation_data else None
        saved_actions.append((arm, cur))

    idle_act = next((a for a in bpy.data.actions if a.name.lower().startswith("idle")), None)
    if armatures and idle_act:
        for arm in armatures:
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = idle_act
        f0, f1 = idle_act.frame_range
        sc.frame_set(int((f0 + f1) / 2))
    else:
        for arm in armatures:
            if arm.animation_data:
                arm.animation_data.action = None
            for pb in arm.pose.bones:
                pb.matrix_basis = Matrix.Identity(4)
        bpy.context.view_layer.update()

    depsgraph = bpy.context.evaluated_depsgraph_get()
    z_min = float("inf")
    z_max = float("-inf")
    for obj in meshes:
        eval_obj = obj.evaluated_get(depsgraph)
        mw = eval_obj.matrix_world
        for corner in eval_obj.bound_box:
            wz = (mw @ Vector(corner)).z
            if wz < z_min:
                z_min = wz
            if wz > z_max:
                z_max = wz

    for arm, act in saved_actions:
        if arm.animation_data:
            arm.animation_data.action = act
        if act is None:
            for pb in arm.pose.bones:
                pb.matrix_basis = Matrix.Identity(4)
    sc.frame_set(saved_frame)
    bpy.context.view_layer.update()
    return (z_min, z_max)


def inspect_scene():
    """Collect bone, action, mesh, vertex, image, and Z-bound stats from current scene."""
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    bones = sum(len(a.data.bones) for a in arms)
    actions = sorted(a.name for a in bpy.data.actions)
    verts = sum(len(m.data.vertices) for m in meshes)
    z_min, z_max = _eval_z_bounds(arms)
    max_img = max((max(img.size[0], img.size[1]) for img in bpy.data.images if img.size[0] > 0), default=0)
    return {
        "armatures": len(arms),
        "bones": bones,
        "meshes": len(meshes),
        "verts": verts,
        "actions": actions,
        "z_min": z_min,
        "z_max": z_max,
        "max_img": max_img,
    }


def prepare_images(max_dim=1024):
    """Pack images and proportionally downscale any texture exceeding max_dim."""
    for img in bpy.data.images:
        if img.size[0] == 0 or img.size[1] == 0:
            continue
        w, h = img.size[0], img.size[1]
        if max(w, h) > max_dim:
            scale = max_dim / float(max(w, h))
            nw = max(1, int(round(w * scale)))
            nh = max(1, int(round(h * scale)))
            img.scale(nw, nh)
            img.pack()
        elif img.packed_file is None and img.has_data:
            try:
                img.pack()
            except RuntimeError:
                pass


def export_glb(filepath, use_draco=True, image_quality=85):
    """Export current Blender scene to GLB with WebP textures and optional Draco."""
    kwargs = dict(
        filepath=filepath,
        export_format="GLB",
        export_animations=True,
        export_skins=True,
        export_image_format="WEBP",
        export_image_quality=image_quality,
        export_draco_mesh_compression_enable=use_draco,
    )
    if use_draco:
        kwargs.update(
            export_draco_mesh_compression_level=6,
            export_draco_position_quantization=14,
            export_draco_normal_quantization=10,
            export_draco_texcoord_quantization=12,
            export_draco_generic_quantization=12,
        )
    bpy.ops.export_scene.gltf(**kwargs)


def validate_glb(tmp_path, orig_stats, orig_size):
    """Re-import exported GLB and validate geometry, rig, animations, bounds, and size."""
    new_size = os.path.getsize(tmp_path)
    if new_size >= orig_size * 0.90:
        return False, f"insufficient savings ({new_size} vs {orig_size})", None

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=tmp_path)
    new_stats = inspect_scene()

    if new_stats["bones"] != orig_stats["bones"]:
        return False, f"bone count mismatch ({new_stats['bones']} != {orig_stats['bones']})", new_stats
    if new_stats["actions"] != orig_stats["actions"]:
        return False, f"actions mismatch ({len(new_stats['actions'])} != {len(orig_stats['actions'])})", new_stats
    if new_stats["meshes"] != orig_stats["meshes"]:
        return False, f"mesh count mismatch ({new_stats['meshes']} != {orig_stats['meshes']})", new_stats
    dz_min = abs(new_stats["z_min"] - orig_stats["z_min"])
    dz_max = abs(new_stats["z_max"] - orig_stats["z_max"])
    if dz_min > 0.02 or dz_max > 0.02:
        return False, f"Z bounds drift (dz_min={dz_min:.4f}, dz_max={dz_max:.4f})", new_stats

    return True, "ok", new_stats


def render_pilot_views(glb_path, out_prefix):
    """Render front.idle and front.run using Blender Workbench for visual QA."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    sc = bpy.context.scene
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    arm = arms[0] if arms else None
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if not meshes:
        return []

    # Compute idle/rest bounding box for framing
    if arm:
        idle_act = next((a for a in bpy.data.actions if a.name.lower().startswith("idle")), None)
        if idle_act:
            arm.animation_data_create()
            arm.animation_data.action = idle_act
            sc.frame_set(int(sum(idle_act.frame_range) / 2))
    depsgraph = bpy.context.evaluated_depsgraph_get()
    pts = []
    for o in meshes:
        eo = o.evaluated_get(depsgraph)
        pts.extend(eo.matrix_world @ Vector(c) for c in eo.bound_box)
    mn = Vector([min(p[i] for p in pts) for i in range(3)])
    mx = Vector([max(p[i] for p in pts) for i in range(3)])
    h = max(0.5, mx.z - mn.z)
    cx = (mn.x + mx.x) / 2.0
    cy = (mn.y + mx.y) / 2.0
    cz = mn.z + h * 0.5

    cam = bpy.data.objects.new("pilot_cam", bpy.data.cameras.new("pilot_cam"))
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = h * 1.25
    cam.location = (cx, cy - 10.0, cz)
    cam.rotation_euler = (math.radians(90), 0.0, 0.0)

    bpy.ops.mesh.primitive_plane_add(size=h * 3.0, location=(cx, cy, mn.z))
    floor = bpy.context.active_object
    mat = bpy.data.materials.new("pilot_floor")
    mat.diffuse_color = (0.45, 0.50, 0.55, 1.0)
    floor.data.materials.append(mat)

    sc.render.engine = "BLENDER_WORKBENCH"
    sc.display.shading.color_type = "TEXTURE"
    sc.render.resolution_x = 512
    sc.render.resolution_y = 640
    sc.render.film_transparent = True

    rendered = []
    for prefix in ("idle", "run"):
        act = next((a for a in bpy.data.actions if a.name.lower().startswith(prefix)), None)
        if arm and act:
            arm.animation_data_create()
            arm.animation_data.action = act
            sc.frame_set(int(sum(act.frame_range) / 2))
        elif prefix == "run":
            continue
        out_img = f"{out_prefix}.front.{prefix}.png"
        sc.render.filepath = out_img
        bpy.ops.render.render(write_still=True)
        rendered.append(out_img)
    return rendered


def compress_one(target_path, backup_path, max_tex=1024, image_quality=85, dry_run=False):
    """Compress a single GLB (always reading from backup_path if available so it's idempotent)."""
    src_path = backup_path if (backup_path and os.path.isfile(backup_path)) else target_path
    orig_size = os.path.getsize(target_path)
    src_size = os.path.getsize(src_path)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=src_path)
    orig_stats = inspect_scene()

    # Preserve each armature's original action before export
    arms = [o for o in bpy.data.objects if o.type == "ARMATURE"]
    orig_arm_actions = [
        (arm, arm.animation_data.action if arm.animation_data else None) for arm in arms
    ]

    prepare_images(max_dim=max_tex)
    for arm, act in orig_arm_actions:
        if arm.animation_data:
            arm.animation_data.action = act

    os.makedirs("/tmp/glb_compress", exist_ok=True)
    base = os.path.basename(target_path)
    tmp_out = os.path.join("/tmp/glb_compress", f"tmp_{base}")
    if os.path.exists(tmp_out):
        os.remove(tmp_out)

    mode = "draco+webp"
    export_glb(tmp_out, use_draco=True, image_quality=image_quality)
    ok, reason, new_stats = validate_glb(tmp_out, orig_stats, src_size)

    if not ok:
        # Fallback: WebP only without Draco
        bpy.ops.wm.read_factory_settings(use_empty=True)
        bpy.ops.import_scene.gltf(filepath=src_path)
        arms2 = [o for o in bpy.data.objects if o.type == "ARMATURE"]
        orig_arm_actions2 = [
            (arm, arm.animation_data.action if arm.animation_data else None) for arm in arms2
        ]
        prepare_images(max_dim=max_tex)
        for arm, act in orig_arm_actions2:
            if arm.animation_data:
                arm.animation_data.action = act
        if os.path.exists(tmp_out):
            os.remove(tmp_out)
        mode = "webp_only"
        export_glb(tmp_out, use_draco=False, image_quality=image_quality)
        ok, reason2, new_stats = validate_glb(tmp_out, orig_stats, src_size)
        if not ok:
            mode = "kept_original"
            reason = f"draco failed ({reason}); webp_only failed ({reason2})"

    new_size = os.path.getsize(tmp_out) if (ok and os.path.isfile(tmp_out)) else src_size
    if ok and not dry_run:
        shutil.move(tmp_out, target_path)
    elif os.path.exists(tmp_out):
        os.remove(tmp_out)

    return {
        "file": base,
        "status": "compressed" if ok else "restored_or_skipped",
        "mode": mode,
        "reason": reason,
        "orig_bytes": src_size,
        "new_bytes": os.path.getsize(target_path) if not dry_run else new_size,
        "bones": orig_stats["bones"],
        "actions": len(orig_stats["actions"]),
        "meshes": orig_stats["meshes"],
        "z_min": round(orig_stats["z_min"], 4),
        "z_max": round(orig_stats["z_max"], 4),
        "new_bones": new_stats["bones"] if new_stats else orig_stats["bones"],
        "new_actions": len(new_stats["actions"]) if new_stats else len(orig_stats["actions"]),
        "new_z_min": round(new_stats["z_min"], 4) if new_stats else round(orig_stats["z_min"], 4),
        "new_z_max": round(new_stats["z_max"], 4) if new_stats else round(orig_stats["z_max"], 4),
    }


def main():
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    ap = argparse.ArgumentParser()
    ap.add_argument("--targets", nargs="*", help="List of target GLB paths")
    ap.add_argument("--backup-dir", help="Corresponding backup dir (same filename)")
    ap.add_argument("--pilot-render-dir", help="If set, render front.idle & front.run here")
    ap.add_argument("--render-only", action="store_true", help="Only render pilot views without compressing")
    ap.add_argument("--max-tex", type=int, default=1024)
    ap.add_argument("--quality", type=int, default=85)
    ap.add_argument("--dry-run", action="store_true")
    ap.add_argument("--report-json", help="Write summary JSON here")
    args = ap.parse_args(argv)

    results = []
    for t in args.targets or []:
        t_abs = os.path.abspath(t)
        b_abs = os.path.join(os.path.abspath(args.backup_dir), os.path.basename(t_abs)) if args.backup_dir else None
        if not args.render_only:
            res = compress_one(t_abs, b_abs, max_tex=args.max_tex, image_quality=args.quality, dry_run=args.dry_run)
            results.append(res)
            print(f"[compress] {res['file']}: {res['orig_bytes']/1024/1024:.2f}MB -> {res['new_bytes']/1024/1024:.2f}MB ({res['mode']}, bones={res['bones']}, acts={res['actions']}, {res['reason']})")
        if args.pilot_render_dir:
            os.makedirs(args.pilot_render_dir, exist_ok=True)
            stem = os.path.splitext(os.path.basename(t_abs))[0]
            imgs = render_pilot_views(t_abs, os.path.join(args.pilot_render_dir, stem))
            print(f"[pilot] rendered {imgs}")

    if args.report_json:
        with open(args.report_json, "w") as f:
            json.dump(results, f, indent=2)


if __name__ == "__main__":
    main()
