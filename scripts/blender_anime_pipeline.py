#!/usr/bin/env python3
"""
GRAND BATTLE GROUDS — Headless Blender 4.2+ Anime 3D Game Asset Optimization Pipeline
=====================================================================================

Production CLI toolkit for converting heavy AI-generated meshes
(TRELLIS.2, Pixal3D, Hunyuan3D-2.1, Step1X-3D, Tripo3D, UniRig) and custom-sculpted
Blender/VRM/FBX anime characters into silky 60 FPS WebGL2 `.glb` assets for Three.js.

Usage inside Blender 4.2+ (headless):
    blender --background --python scripts/blender_anime_pipeline.py -- \
        --input raw/luffy_trellis.glb \
        --output public/models/heroes/luffy_custom.glb \
        --target-tris 18000 \
        --max-tex 1024 \
        --clean-normals

Check installed Blender anime add-ons only:
    blender --background --python scripts/blender_anime_pipeline.py -- --check-addons

Bake secondary hair/cape physics with Wiggle 2 + export Draco-compressed GLB:
    blender --background --python scripts/blender_anime_pipeline.py -- \
        --input raw/shanks_cape.blend \
        --output public/models/outfits/shanks_elbaf_cape.glb \
        --target-tris 18000 \
        --max-tex 1024 \
        --clean-normals \
        --bake-wiggle \
        --draco

Post-export Meshopt alternative (compatible with UniversalAnimeModelLoader.ts):
    gltfpack -i out.glb -o out.opt.glb -cc -tc
"""

from __future__ import annotations

import argparse
import json
import math
import os
import sys
import time
from dataclasses import asdict, dataclass, field
from pathlib import Path
from typing import Any

# Allow `--help` and static syntax checks outside Blender without crashing on `import bpy`.
try:
    import addon_utils  # type: ignore[import-not-found]
    import bmesh  # type: ignore[import-not-found]
    import bpy  # type: ignore[import-not-found]
    from mathutils import Vector  # type: ignore[import-not-found]

    HAS_BPY = True
except ImportError:  # pragma: no cover - executed only outside Blender runtime
    addon_utils = None
    bmesh = None
    bpy = None
    Vector = None
    HAS_BPY = False


LOG_PREFIX = "[GBG-Pipeline]"
MIN_BLENDER_VERSION = (4, 2, 0)
WEBGL2_RECOMMENDED_MIN_TRIS = 10_000
WEBGL2_RECOMMENDED_MAX_TRIS = 25_000


@dataclass(frozen=True)
class AddonSpec:
    """Metadata and detection aliases for a recommended Blender anime-game add-on."""

    key: str
    display_name: str
    aliases: tuple[str, ...]
    repo_url: str
    role: str
    install_hint: str
    usage_hint: str


RECOMMENDED_ADDONS: tuple[AddonSpec, ...] = (
    AddonSpec(
        key="blender_mcp",
        display_name="Blender MCP",
        aliases=("blender_mcp", "blendermcp", "blender-mcp"),
        repo_url="https://github.com/ahujasid/blender-mcp",
        role="AI-assisted scene editing, shader setup & asset inspection via MCP",
        install_hint=(
            "Download addon.py from github.com/ahujasid/blender-mcp -> "
            "Edit > Preferences > Add-ons > Install from Disk."
        ),
        usage_hint="Open 3D Viewport Sidebar (N) > BlenderMCP > Connect to MCP server.",
    ),
    AddonSpec(
        key="VRM_Addon_for_Blender",
        display_name="VRM Add-on for Blender",
        aliases=(
            "vrm_addon_for_blender",
            "vrm_addon_for_blender-release",
            "vrm_format",
            "io_scene_vrm",
            "vrm",
        ),
        repo_url="https://github.com/saturday06/VRM-Addon-for-Blender",
        role="Import/export `.vrm` 0.0 & 1.0 avatars, MToon shaders & SpringBones",
        install_hint=(
            "Blender 4.2+: Edit > Preferences > Get Extensions > search 'VRM format' "
            "or install release zip from github.com/saturday06/VRM-Addon-for-Blender."
        ),
        usage_hint="Use File > Import/Export > VRM (.vrm); compatible with @pixiv/three-vrm.",
    ),
    AddonSpec(
        key="TexTools",
        display_name="TexTools for Blender",
        aliases=("textools", "textools_blender", "textools-blender"),
        repo_url="https://github.com/franMarz/TexTools-Blender",
        role="Clean anime UV packing, texel density leveling & PBR/AO/Normal baking",
        install_hint=(
            "Download latest release zip from github.com/franMarz/TexTools-Blender -> "
            "Preferences > Add-ons > Install from Disk."
        ),
        usage_hint="UV Editor Sidebar (N) > TexTools: rectify UV islands & bake 1024px maps.",
    ),
    AddonSpec(
        key="retopoflow",
        display_name="RetopoFlow",
        aliases=("retopoflow", "retopoflow3", "retopoflow4"),
        repo_url="https://github.com/CGCookie/retopoflow",
        role="Manual quad retopology for hero faces/hair from 100k+ AI/sculpted meshes",
        install_hint=(
            "Blender 4.2+: Get Extensions > RetopoFlow, or install zip from "
            "github.com/CGCookie/retopoflow."
        ),
        usage_hint="Select high-poly sculpt -> Object Mode > RetopoFlow > build clean facial loops.",
    ),
    AddonSpec(
        key="rokoko_studio_live_blender",
        display_name="Rokoko Studio Live",
        aliases=(
            "rokoko_studio_live_blender",
            "rokoko-studio-live-blender",
            "rokoko",
        ),
        repo_url="https://github.com/Rokoko/rokoko-studio-live-blender",
        role="One-click Mixamo/Mocap animation retargeting onto anime humanoid rigs",
        install_hint=(
            "Download zip from github.com/Rokoko/rokoko-studio-live-blender -> "
            "Preferences > Add-ons > Install from Disk."
        ),
        usage_hint="3D Viewport Sidebar (N) > Rokoko > Retargeting: map source FBX to hero rig.",
    ),
    AddonSpec(
        key="wiggle_2",
        display_name="Wiggle 2 (Secondary Motion)",
        aliases=("wiggle_2", "wiggle2", "blender-wiggle-2", "wiggle_bones"),
        repo_url="https://github.com/shteeve3d/blender-wiggle-2",
        role="Real-time hair, cape, coat-tail & straw-hat ribbon secondary physics",
        install_hint=(
            "Download wiggle_2.py from github.com/shteeve3d/blender-wiggle-2 -> "
            "Preferences > Add-ons > Install from Disk."
        ),
        usage_hint=(
            "Tag hair/coat pose bones with Wiggle Tail/Head, then run this script with --bake-wiggle."
        ),
    ),
    AddonSpec(
        key="material_combiner",
        display_name="Material Combiner (Shotariya)",
        aliases=(
            "material_combiner",
            "material-combiner-addon",
            "shotariya_material_combiner",
            "smc",
        ),
        repo_url="https://github.com/Grim-es/material-combiner-addon",
        role="Merge multi-material anime textures into a single 1-draw-call atlas",
        install_hint=(
            "Download zip from github.com/Grim-es/material-combiner-addon -> "
            "Preferences > Add-ons > Install from Disk (requires Pillow)."
        ),
        usage_hint="Sidebar (N) > MatCombiner > Generate Material List > Save Atlas to cut draw calls.",
    ),
)


@dataclass
class SceneMetrics:
    """Snapshot of scene geometry, rigging, animation, and texture statistics."""

    mesh_count: int = 0
    armature_count: int = 0
    bone_count: int = 0
    action_count: int = 0
    material_count: int = 0
    image_count: int = 0
    triangles: int = 0
    vertices: int = 0
    shape_key_meshes: int = 0
    max_texture_dim: int = 0
    bounds_height_m: float = 0.0


@dataclass
class PipelineReport:
    """Structured execution report optionally written with `--report-json`."""

    blender_version: str
    input_path: str
    output_path: str
    elapsed_sec: float = 0.0
    before: SceneMetrics = field(default_factory=SceneMetrics)
    after: SceneMetrics = field(default_factory=SceneMetrics)
    decimated_meshes: list[dict[str, Any]] = field(default_factory=list)
    resized_textures: list[dict[str, Any]] = field(default_factory=list)
    normals_cleaned_meshes: int = 0
    wiggle_baked: bool = False
    wiggle_status: str = "skipped"
    output_size_mb: float = 0.0
    webgl2_budget_status: str = "unknown"
    warnings: list[str] = field(default_factory=list)


def log(msg: str) -> None:
    print(f"{LOG_PREFIX} {msg}", flush=True)


def warn(msg: str, report: PipelineReport | None = None) -> None:
    print(f"{LOG_PREFIX} [WARN] {msg}", flush=True)
    if report is not None:
        report.warnings.append(msg)


def extract_cli_argv(raw_argv: list[str]) -> list[str]:
    """Return script arguments after Blender's `--` delimiter (or normal argv outside Blender)."""
    if "--" in raw_argv:
        return raw_argv[raw_argv.index("--") + 1 :]
    if HAS_BPY:
        # Running inside Blender without `--`: do not try to parse Blender's own flags.
        return []
    return raw_argv[1:]


def build_arg_parser() -> argparse.ArgumentParser:
    parser = argparse.ArgumentParser(
        prog="blender --background --python scripts/blender_anime_pipeline.py --",
        description=(
            "GRAND BATTLE GROUDS headless Blender 4.2+ optimizer for AI-generated "
            "(TRELLIS.2, Pixal3D, Hunyuan3D-2.1, Step1X-3D) and custom anime 3D assets."
        ),
        formatter_class=argparse.ArgumentDefaultsHelpFormatter,
    )
    parser.add_argument(
        "--input",
        "-i",
        type=str,
        default=None,
        help="Input 3D asset path (.glb, .gltf, .fbx, .vrm, .obj, or .blend).",
    )
    parser.add_argument(
        "--output",
        "-o",
        type=str,
        default=None,
        help="Output optimized `.glb` file path (defaults to <input_stem>_optimized.glb).",
    )
    parser.add_argument(
        "--target-tris",
        type=int,
        default=18_000,
        help=(
            "Target total scene triangle budget for WebGL2 60 FPS "
            "(recommended 10000-25000; set 0 to skip decimation)."
        ),
    )
    parser.add_argument(
        "--min-mesh-tris",
        type=int,
        default=300,
        help="Minimum triangle floor per sub-mesh so eyes/accessories never collapse.",
    )
    parser.add_argument(
        "--max-tex",
        type=int,
        default=1024,
        help="Maximum width/height in pixels for packed/embedded PBR textures (e.g. 1024 or 2048; 0 disables).",
    )
    parser.add_argument(
        "--tex-format",
        choices=("AUTO", "WEBP", "JPEG"),
        default="AUTO",
        help="glTF texture encoding format (WEBP gives smallest alpha-safe files; AUTO uses PNG/JPEG).",
    )
    parser.add_argument(
        "--tex-quality",
        type=int,
        default=85,
        help="Compression quality (1-100) for WEBP/JPEG textures during glTF export.",
    )
    parser.add_argument(
        "--clean-normals",
        action="store_true",
        help=(
            "Weld coincident vertices (merge by distance), recalculate outward normals, "
            "and apply smooth organic shading while preserving sharp bevel creases."
        ),
    )
    parser.add_argument(
        "--weld-distance",
        type=float,
        default=0.0005,
        help="Vertex merge distance in meters used with --clean-normals.",
    )
    parser.add_argument(
        "--crease-angle",
        type=float,
        default=38.0,
        help="Dihedral angle threshold (degrees) above which edges are marked sharp during --clean-normals.",
    )
    parser.add_argument(
        "--check-addons",
        action="store_true",
        help="Inspect recommended Blender anime pipeline add-ons and print install/usage hints.",
    )
    parser.add_argument(
        "--bake-wiggle",
        action="store_true",
        help="Bake Wiggle 2 secondary hair/cape physics into standard skeletal keyframes before export.",
    )
    parser.add_argument(
        "--frame-start",
        type=int,
        default=None,
        help="Override animation/wiggle bake start frame (defaults to scene/action start).",
    )
    parser.add_argument(
        "--frame-end",
        type=int,
        default=None,
        help="Override animation/wiggle bake end frame (defaults to scene/action end).",
    )
    parser.add_argument(
        "--target-height",
        type=float,
        default=0.0,
        help=(
            "Optional standing height normalization in meters (e.g. 1.75 or 3.18) with feet grounded at Z=0. "
            "Set 0 to preserve source scale."
        ),
    )
    parser.add_argument(
        "--normalize-weights",
        action=argparse.BooleanOptionalAction,
        default=True,
        help="Clamp skin vertex groups to max 4 bone influences & normalize for WebGL2 GPU skinning.",
    )
    parser.add_argument(
        "--allow-drop-shapekeys",
        action="store_true",
        help=(
            "Allow decimating meshes that contain shape keys by flattening to Basis first. "
            "Disabled by default to protect VRM/anime facial morph targets."
        ),
    )
    parser.add_argument(
        "--draco",
        action="store_true",
        help="Enable glTF Draco mesh compression (supported directly by GRAND BATTLE GROUDS DRACOLoader).",
    )
    parser.add_argument(
        "--draco-level",
        type=int,
        default=6,
        help="Draco compression effort level (0-10) when --draco is enabled.",
    )
    parser.add_argument(
        "--export-tangents",
        action="store_true",
        help="Include precomputed vertex tangents in exported GLB (adds ~25%% vertex size; usually unneeded for MToon).",
    )
    parser.add_argument(
        "--report-json",
        type=str,
        default=None,
        help="Optional output path to save a machine-readable JSON optimization report.",
    )
    return parser


# ---------------------------------------------------------------------------
# Blender Add-on Inspection (`--check-addons`)
# ---------------------------------------------------------------------------


def _normalize_addon_token(module_name: str) -> str:
    """Normalize both legacy add-on module names and Blender 4.2+ `bl_ext.<repo>.<id>` names."""
    token = module_name.strip().lower()
    if token.startswith("bl_ext."):
        parts = token.split(".")
        if len(parts) >= 3:
            return parts[-1]
    return token


def _match_addon_spec(spec: AddonSpec, candidate_name: str) -> bool:
    raw = candidate_name.strip().lower()
    norm = _normalize_addon_token(candidate_name)
    for alias in spec.aliases:
        alias_l = alias.lower()
        if raw == alias_l or norm == alias_l:
            return True
        if raw.endswith(f".{alias_l}") or alias_l in norm:
            return True
    return False


def inspect_installed_addons() -> dict[str, dict[str, Any]]:
    """Inspect Blender preferences & Extension registry for all recommended anime add-ons."""
    enabled_modules = set(bpy.context.preferences.addons.keys())
    discovered_modules: list[str] = []
    try:
        for mod in addon_utils.modules(refresh=False):
            mod_name = getattr(mod, "__name__", "")
            if mod_name:
                discovered_modules.append(mod_name)
    except Exception:
        pass

    all_known = sorted(set(discovered_modules) | enabled_modules)
    results: dict[str, dict[str, Any]] = {}

    for spec in RECOMMENDED_ADDONS:
        matched_enabled = [m for m in enabled_modules if _match_addon_spec(spec, m)]
        matched_installed = [m for m in all_known if _match_addon_spec(spec, m)]

        if matched_enabled:
            status = "ENABLED"
            matched_id = matched_enabled[0]
        elif matched_installed:
            status = "DISABLED"
            matched_id = matched_installed[0]
        else:
            status = "MISSING"
            matched_id = None

        results[spec.key] = {
            "spec": spec,
            "status": status,
            "matched_module": matched_id,
        }
    return results


def print_addon_report(results: dict[str, dict[str, Any]]) -> None:
    """Print a clean, readable Blender 4.2+ add-on diagnostic table with install hints."""
    bver = ".".join(str(x) for x in bpy.app.version)
    print("\n" + "=" * 86)
    print(f" GRAND BATTLE GROUDS — Blender {bver} Anime Asset Pipeline Add-on Audit")
    print("=" * 86)

    enabled_count = 0
    missing_or_disabled: list[dict[str, Any]] = []

    for key, info in results.items():
        spec: AddonSpec = info["spec"]
        status: str = info["status"]
        matched: str | None = info["matched_module"]
        if status == "ENABLED":
            enabled_count += 1
            badge = "[ENABLED] "
            detail = f"module={matched}"
        elif status == "DISABLED":
            badge = "[DISABLED]"
            detail = f"module={matched} (installed, enable in Preferences)"
            missing_or_disabled.append(info)
        else:
            badge = "[MISSING] "
            detail = "not installed"
            missing_or_disabled.append(info)

        print(f" {badge} {spec.display_name:<30} ({key}) -> {detail}")
        print(f"            Role : {spec.role}")

    print("-" * 86)
    print(f" Summary: {enabled_count}/{len(results)} recommended anime pipeline add-ons active.")

    if missing_or_disabled:
        print("\n Installation & Activation Hints:")
        for info in missing_or_disabled:
            spec = info["spec"]
            status = info["status"]
            print(f"\n  • {spec.display_name} [{status}]")
            print(f"    Repo   : {spec.repo_url}")
            if status == "DISABLED":
                print(
                    f"    Enable : Edit > Preferences > Add-ons > search '{spec.key}' and check enabled."
                )
            else:
                print(f"    Install: {spec.install_hint}")
            print(f"    Usage  : {spec.usage_hint}")

    print("=" * 86 + "\n", flush=True)


# ---------------------------------------------------------------------------
# Scene Lifecycle, Import & Metrics Helpers
# ---------------------------------------------------------------------------


def ensure_object_mode() -> None:
    active = bpy.context.view_layer.objects.active
    if active is not None and active.mode != "OBJECT":
        try:
            bpy.ops.object.mode_set(mode="OBJECT")
        except Exception:
            pass


def clear_startup_scene_preserving_addons() -> None:
    """Clear default Cube/Camera/Light without resetting user preferences or installed add-ons."""
    ensure_object_mode()
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)

    for collection_attr in (
        "meshes",
        "armatures",
        "materials",
        "images",
        "textures",
        "cameras",
        "lights",
        "actions",
        "curves",
        "node_groups",
    ):
        datablock_coll = getattr(bpy.data, collection_attr, None)
        if datablock_coll is None:
            continue
        for block in list(datablock_coll):
            if block.users == 0:
                try:
                    datablock_coll.remove(block)
                except Exception:
                    pass

    try:
        bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    except Exception:
        pass


def get_mesh_objects() -> list[Any]:
    return [obj for obj in bpy.data.objects if obj.type == "MESH" and obj.data is not None]


def get_armature_objects() -> list[Any]:
    return [obj for obj in bpy.data.objects if obj.type == "ARMATURE" and obj.data is not None]


def count_mesh_triangles(mesh_data: Any) -> int:
    try:
        mesh_data.calc_loop_triangles()
        return len(mesh_data.loop_triangles)
    except Exception:
        return sum(max(0, len(poly.vertices) - 2) for poly in mesh_data.polygons)


def compute_scene_bounds_height() -> float:
    meshes = get_mesh_objects()
    if not meshes:
        return 0.0
    bpy.context.view_layer.update()
    min_z = float("inf")
    max_z = float("-inf")
    for obj in meshes:
        for corner in obj.bound_box:
            world_pt = obj.matrix_world @ Vector(corner)
            min_z = min(min_z, world_pt.z)
            max_z = max(max_z, world_pt.z)
    if not math.isfinite(min_z) or not math.isfinite(max_z):
        return 0.0
    return max(0.0, max_z - min_z)


def collect_scene_metrics() -> SceneMetrics:
    meshes = get_mesh_objects()
    armatures = get_armature_objects()

    total_tris = 0
    total_verts = 0
    shapekey_meshes = 0
    for obj in meshes:
        total_tris += count_mesh_triangles(obj.data)
        total_verts += len(obj.data.vertices)
        if obj.data.shape_keys and len(obj.data.shape_keys.key_blocks) > 1:
            shapekey_meshes += 1

    total_bones = sum(len(arm.data.bones) for arm in armatures)
    max_dim = 0
    valid_images = 0
    for img in bpy.data.images:
        if img.type in {"RENDER_RESULT", "COMPOSITING"}:
            continue
        w, h = img.size[0], img.size[1]
        if w > 0 and h > 0:
            valid_images += 1
            max_dim = max(max_dim, w, h)

    return SceneMetrics(
        mesh_count=len(meshes),
        armature_count=len(armatures),
        bone_count=total_bones,
        action_count=len(bpy.data.actions),
        material_count=len(bpy.data.materials),
        image_count=valid_images,
        triangles=total_tris,
        vertices=total_verts,
        shape_key_meshes=shapekey_meshes,
        max_texture_dim=max_dim,
        bounds_height_m=round(compute_scene_bounds_height(), 4),
    )


def import_asset(input_path: Path, report: PipelineReport) -> None:
    if not input_path.exists():
        raise FileNotFoundError(f"Input asset not found: {input_path}")

    ext = input_path.suffix.lower()
    log(f"Importing `{input_path.name}` (format: {ext})...")

    if ext == ".blend":
        bpy.ops.wm.open_mainfile(filepath=str(input_path))
        return

    clear_startup_scene_preserving_addons()

    if ext in {".glb", ".gltf"}:
        bpy.ops.import_scene.gltf(filepath=str(input_path))
    elif ext == ".fbx":
        bpy.ops.import_scene.fbx(
            filepath=str(input_path),
            automatic_bone_orientation=True,
            use_anim=True,
            ignore_leaf_bones=False,
        )
    elif ext == ".vrm":
        vrm_op = getattr(bpy.ops.import_scene, "vrm", None)
        if vrm_op is not None:
            vrm_op(filepath=str(input_path))
        else:
            warn(
                "VRM_Addon_for_Blender is not active; falling back to glTF 2.0 importer for `.vrm`. "
                "Install saturday06/VRM-Addon-for-Blender to preserve MToon & SpringBone metadata.",
                report,
            )
            bpy.ops.import_scene.gltf(filepath=str(input_path))
    elif ext == ".obj":
        if hasattr(bpy.ops.wm, "obj_import"):
            bpy.ops.wm.obj_import(filepath=str(input_path))
        else:
            bpy.ops.import_scene.obj(filepath=str(input_path))
    else:
        raise ValueError(
            f"Unsupported input extension `{ext}`. Expected one of: .glb, .gltf, .fbx, .vrm, .obj, .blend"
        )

    bpy.context.view_layer.update()


def normalize_character_height(target_height: float, report: PipelineReport) -> None:
    """Uniformly scale root objects to `target_height` meters and ground feet at Z = 0."""
    if target_height <= 0.0:
        return

    current_h = compute_scene_bounds_height()
    if current_h <= 1e-4:
        warn("Skipped height normalization because mesh bounds height is ~0.", report)
        return

    scale_factor = target_height / current_h
    roots = [obj for obj in bpy.data.objects if obj.parent is None and obj.type in {"ARMATURE", "MESH", "EMPTY"}]
    for root in roots:
        root.scale = (
            root.scale.x * scale_factor,
            root.scale.y * scale_factor,
            root.scale.z * scale_factor,
        )

    bpy.context.view_layer.update()

    # Ground lowest mesh vertex to Z = 0 (maps to Y = 0 in Three.js Y-up export)
    min_z = float("inf")
    for obj in get_mesh_objects():
        for corner in obj.bound_box:
            world_pt = obj.matrix_world @ Vector(corner)
            min_z = min(min_z, world_pt.z)

    if math.isfinite(min_z) and abs(min_z) > 1e-4:
        for root in roots:
            root.location.z -= min_z

    bpy.context.view_layer.update()
    log(
        f"Normalized standing height: {current_h:.3f}m -> {target_height:.3f}m "
        f"(scale x{scale_factor:.4f}, grounded Z=0)."
    )


# ---------------------------------------------------------------------------
# Pass 1: Clean Normals, Weld Doubles & Smooth/Crease Shading (Blender 4.2+)
# ---------------------------------------------------------------------------


def _select_only(obj: Any) -> tuple[bool, bool]:
    """Ensure `obj` is visible, selectable, active, and the sole selection."""
    ensure_object_mode()
    prev_hide_vp = bool(obj.hide_viewport)
    prev_hide_get = bool(obj.hide_get())
    obj.hide_viewport = False
    obj.hide_set(False)
    obj.hide_select = False

    bpy.ops.object.select_all(action="DESELECT")
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    return prev_hide_vp, prev_hide_get


def _restore_visibility(obj: Any, prev_hide_vp: bool, prev_hide_get: bool) -> None:
    obj.hide_viewport = prev_hide_vp
    obj.hide_set(prev_hide_get)


def clean_normals_and_weld(
    weld_distance: float,
    crease_angle_deg: float,
    report: PipelineReport,
) -> None:
    """
    Weld duplicate AI/FBX seam vertices, clear corrupted split normals, recalculate
    outward normals, and apply Blender 4.2+ smooth shading while keeping sharp bevel creases.

    Uses Edit-Mode BMesh (`bmesh.from_edit_mesh`) so vertex groups, UV maps, AND facial
    shape keys stay intact without relying on deprecated pre-4.1 `use_auto_smooth`.
    """
    meshes = get_mesh_objects()
    if not meshes:
        return

    crease_rad = math.radians(max(1.0, min(179.0, crease_angle_deg)))
    cleaned = 0

    log(
        f"Cleaning normals on {len(meshes)} mesh(es) "
        f"(weld={weld_distance}m, crease={crease_angle_deg:.1f} deg)..."
    )

    for obj in meshes:
        mesh_data = obj.data
        if len(mesh_data.vertices) == 0 or len(mesh_data.polygons) == 0:
            continue

        prev_vp, prev_h = _select_only(obj)
        has_shapekeys = bool(mesh_data.shape_keys and len(mesh_data.shape_keys.key_blocks) > 1)

        try:
            # Clear broken custom split normal layers (common on TRELLIS/Hunyuan/Sketchfab exports)
            if getattr(mesh_data, "has_custom_normals", False):
                try:
                    bpy.ops.mesh.customdata_custom_splitnormals_clear()
                except Exception:
                    pass

            bpy.ops.object.mode_set(mode="EDIT")
            bm = bmesh.from_edit_mesh(mesh_data)
            bm.verts.ensure_lookup_table()
            bm.edges.ensure_lookup_table()
            bm.faces.ensure_lookup_table()

            before_verts = len(bm.verts)

            # 1. Weld coincident seam vertices (safe in Edit Mode even with shape keys!)
            if weld_distance > 0.0:
                if has_shapekeys:
                    # Edit-mode operator preserves relative shape keys cleanly on Basis
                    bpy.ops.mesh.select_all(action="SELECT")
                    bpy.ops.mesh.remove_doubles(threshold=weld_distance, use_unselected=False)
                    bm = bmesh.from_edit_mesh(mesh_data)
                else:
                    bmesh.ops.remove_doubles(bm, verts=list(bm.verts), dist=weld_distance)

            # 2. Recalculate normals outward so dark inverted AI/extruded faces disappear
            bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))

            # 3. Smooth shading on organic faces + mark crisp bevel/armor creases sharp (Blender 4.2+)
            sharp_edges = 0
            for face in bm.faces:
                face.smooth = True

            for edge in bm.edges:
                if len(edge.link_faces) == 2:
                    angle = edge.calc_face_angle(0.0)
                    if angle > crease_rad:
                        edge.smooth = False
                        sharp_edges += 1
                    else:
                        edge.smooth = True
                elif edge.is_boundary:
                    edge.smooth = True

            bmesh.update_edit_mesh(mesh_data, loop_triangles=True, destructive=True)
            bpy.ops.object.mode_set(mode="OBJECT")

            # Blender <4.1 legacy fallback (harmless no-op in Blender 4.2+)
            if bpy.app.version < (4, 1, 0) and hasattr(mesh_data, "use_auto_smooth"):
                mesh_data.use_auto_smooth = True
                mesh_data.auto_smooth_angle = crease_rad

            after_verts = len(mesh_data.vertices)
            welded = max(0, before_verts - after_verts)
            cleaned += 1
            log(
                f"  • {obj.name}: welded {welded:,} verts, marked {sharp_edges:,} sharp bevel edges."
            )
        except Exception as exc:
            ensure_object_mode()
            warn(f"Normal cleanup skipped on `{obj.name}`: {exc}", report)
        finally:
            ensure_object_mode()
            _restore_visibility(obj, prev_vp, prev_h)

    report.normals_cleaned_meshes = cleaned


# ---------------------------------------------------------------------------
# Pass 2: Smart Rig-Safe Decimation (`--target-tris`) & GPU Skinning Cleanup
# ---------------------------------------------------------------------------


def _move_modifier_above_armature(obj: Any, mod_name: str) -> None:
    """Place DECIMATE above ARMATURE so rest-pose topology collapses before skin deformation."""
    armature_index = None
    for idx, mod in enumerate(obj.modifiers):
        if mod.type == "ARMATURE":
            armature_index = idx
            break
    if armature_index is None:
        return
    try:
        bpy.ops.object.modifier_move_to_index(modifier=mod_name, index=armature_index)
    except Exception:
        pass


def _run_collapse_decimate_attempt(
    obj: Any,
    ratio: float,
    delimit: set[str],
) -> tuple[int, bool]:
    """Apply a Collapse Decimate modifier non-destructively (preserving Armature/UVs/weights)."""
    mod = obj.modifiers.new(name="GBG_AutoDecimate", type="DECIMATE")
    mod.decimate_type = "COLLAPSE"
    mod.ratio = max(0.01, min(1.0, ratio))
    mod.use_collapse_triangulate = False

    if delimit:
        try:
            mod.delimit = delimit
        except Exception:
            pass

    _move_modifier_above_armature(obj, mod.name)
    bpy.context.view_layer.update()

    try:
        bpy.ops.object.modifier_apply(modifier=mod.name)
        return count_mesh_triangles(obj.data), True
    except Exception:
        # Remove unapplied modifier on failure so scene stays clean
        if mod.name in obj.modifiers:
            obj.modifiers.remove(mod)
        return count_mesh_triangles(obj.data), False


def decimate_scene_to_budget(
    target_tris: int,
    min_mesh_tris: int,
    allow_drop_shapekeys: bool,
    normalize_weights: bool,
    report: PipelineReport,
) -> None:
    """
    Intelligently reduce high-poly AI/sculpted meshes (100k+ tris) into the 60 FPS WebGL2
    budget (10k-25k tris) while preserving Armature modifiers, vertex weights, UVs, and materials.
    """
    meshes = get_mesh_objects()
    if not meshes:
        return

    mesh_tris = [(obj, count_mesh_triangles(obj.data)) for obj in meshes]
    total_tris = sum(t for _, t in mesh_tris)

    if target_tris <= 0:
        log(f"Decimation disabled (--target-tris 0). Current scene: {total_tris:,} tris.")
    elif total_tris <= target_tris:
        log(
            f"Scene already within WebGL2 budget ({total_tris:,} <= {target_tris:,} tris). "
            "No decimation required."
        )
    else:
        log(
            f"Decimating scene from {total_tris:,} tris -> target {target_tris:,} tris "
            "(preserving Armature weights & UV islands)..."
        )

        # Protect shape-keyed face meshes unless user explicitly opts into flattening them.
        fixed_tris = 0
        decimatable: list[tuple[Any, int]] = []
        for obj, tris in mesh_tris:
            has_shapekeys = bool(obj.data.shape_keys and len(obj.data.shape_keys.key_blocks) > 1)
            if has_shapekeys and not allow_drop_shapekeys:
                fixed_tris += tris
                warn(
                    f"Skipping decimate on `{obj.name}` ({tris:,} tris) to preserve "
                    f"{len(obj.data.shape_keys.key_blocks) - 1} facial shape key(s). "
                    "Pass --allow-drop-shapekeys to force decimation.",
                    report,
                )
                continue
            if tris <= min_mesh_tris:
                fixed_tris += tris
                continue
            decimatable.append((obj, tris))

        decimatable_total = sum(t for _, t in decimatable)
        remaining_budget = max(
            len(decimatable) * min_mesh_tris,
            target_tris - fixed_tris,
        )

        if decimatable_total <= 0:
            warn(
                "No eligible meshes left to decimate after preserving shape-keyed/small meshes.",
                report,
            )
        else:
            global_ratio = min(1.0, remaining_budget / float(decimatable_total))

            for obj, before_tris in sorted(decimatable, key=lambda item: item[1], reverse=True):
                desired_tris = max(min_mesh_tris, int(round(before_tris * global_ratio)))
                ratio = max(0.015, min(0.99, desired_tris / float(before_tris)))
                if ratio >= 0.985:
                    continue

                prev_vp, prev_h = _select_only(obj)
                try:
                    # Make single-user mesh data before applying modifier so linked duplicates stay safe
                    if obj.data.users > 1:
                        obj.data = obj.data.copy()

                    has_shapekeys = bool(
                        obj.data.shape_keys and len(obj.data.shape_keys.key_blocks) > 1
                    )
                    if has_shapekeys and allow_drop_shapekeys:
                        obj.shape_key_clear()

                    # First pass: protect UV islands, material borders, and sharp seams.
                    after_tris, ok = _run_collapse_decimate_attempt(
                        obj,
                        ratio=ratio,
                        delimit={"UV", "MATERIAL", "SEAM"},
                    )

                    # AI meshes (TRELLIS.2 / Hunyuan3D / Tripo) often have fragmented auto-UV islands
                    # where every triangle edge is marked as a UV boundary, stalling strict UV-delimit.
                    # If first pass stayed >35% over desired budget, run a gentle second pass keeping MATERIAL only.
                    if ok and after_tris > int(desired_tris * 1.35) and after_tris > min_mesh_tris:
                        second_ratio = max(0.02, min(0.95, desired_tris / float(after_tris)))
                        log(
                            f"  • `{obj.name}` UV seams limited collapse ({after_tris:,} > {desired_tris:,}); "
                            "running material-delimited follow-up pass..."
                        )
                        after_tris, ok = _run_collapse_decimate_attempt(
                            obj,
                            ratio=second_ratio,
                            delimit={"MATERIAL"},
                        )

                    if not ok:
                        warn(f"Decimate modifier could not be applied to `{obj.name}`.", report)
                        continue

                    reduction_pct = (1.0 - (after_tris / max(1, before_tris))) * 100.0
                    report.decimated_meshes.append(
                        {
                            "name": obj.name,
                            "before_tris": before_tris,
                            "after_tris": after_tris,
                            "reduction_pct": round(reduction_pct, 1),
                            "preserved_armature": any(m.type == "ARMATURE" for m in obj.modifiers),
                            "vertex_groups": len(obj.vertex_groups),
                            "uv_layers": len(obj.data.uv_layers),
                        }
                    )
                    log(
                        f"  • {obj.name}: {before_tris:,} -> {after_tris:,} tris "
                        f"(-{reduction_pct:.1f}%, {len(obj.vertex_groups)} bone weights, "
                        f"{len(obj.data.uv_layers)} UV map(s))."
                    )
                finally:
                    ensure_object_mode()
                    _restore_visibility(obj, prev_vp, prev_h)

    # WebGL2 / Three.js GPU skinning hygiene: clamp to max 4 bone influences per vertex & normalize.
    if normalize_weights:
        weighted_meshes = [obj for obj in get_mesh_objects() if len(obj.vertex_groups) > 0]
        for obj in weighted_meshes:
            prev_vp, prev_h = _select_only(obj)
            try:
                bpy.ops.object.vertex_group_limit_total(group_select_mode="ALL", limit=4)
                bpy.ops.object.vertex_group_normalize_all(group_select_mode="ALL", lock_active=False)
            except Exception as exc:
                warn(f"Weight normalization skipped on `{obj.name}`: {exc}", report)
            finally:
                ensure_object_mode()
                _restore_visibility(obj, prev_vp, prev_h)
        if weighted_meshes:
            log(
                f"Normalized & clamped skin weights (max 4 joints/vert) on {len(weighted_meshes)} rigged mesh(es)."
            )


# ---------------------------------------------------------------------------
# Pass 3: Automatic PBR Texture Downscaling (`--max-tex`)
# ---------------------------------------------------------------------------


def _image_has_transparency(img: Any) -> bool:
    """Fast check for whether a texture actually uses non-opaque alpha."""
    if img.channels < 4:
        return False
    try:
        # Sample up to ~2048 pixels evenly across the alpha channel to avoid slow Python loops on 4K maps
        pixels = img.pixels
        total_floats = len(pixels)
        if total_floats < 4:
            return False
        total_px = total_floats // 4
        stride = max(1, total_px // 2048) * 4
        for idx in range(3, total_floats, stride):
            if pixels[idx] < 0.995:
                return True
    except Exception:
        return False
    return False


def resize_packed_textures(max_tex: int, tex_format: str, report: PipelineReport) -> None:
    """Resize oversized packed/linked PBR images down to `max_tex` (e.g. 1024x1024) for WebGL2 VRAM."""
    if max_tex <= 0:
        log("Texture downscaling disabled (--max-tex 0).")
        return

    log(f"Scanning PBR textures for max resolution <= {max_tex}px...")
    alpha_warned = False

    for img in list(bpy.data.images):
        if img.type in {"RENDER_RESULT", "COMPOSITING"}:
            continue
        if img.users == 0:
            continue

        # Attempt to load pixel metadata if external file was lazy-loaded
        w, h = img.size[0], img.size[1]
        if w == 0 or h == 0:
            try:
                img.reload()
                w, h = img.size[0], img.size[1]
            except Exception:
                continue
        if w == 0 or h == 0:
            continue

        if tex_format == "JPEG" and not alpha_warned and _image_has_transparency(img):
            warn(
                f"Texture `{img.name}` contains alpha transparency, but --tex-format JPEG drops alpha. "
                "Consider --tex-format WEBP or AUTO for anime eyelashes/hair cards.",
                report,
            )
            alpha_warned = True

        largest = max(w, h)
        if largest <= max_tex:
            continue

        scale = max_tex / float(largest)
        new_w = max(4, int(round(w * scale)))
        new_h = max(4, int(round(h * scale)))
        # Round to even dimensions for clean GPU/WebP/JPEG block alignment
        new_w = max(4, new_w - (new_w % 2))
        new_h = max(4, new_h - (new_h % 2))

        try:
            img.scale(new_w, new_h)
            # Re-pack so glTF binary export embeds the downscaled buffer rather than stale packed bytes
            img.pack()
            report.resized_textures.append(
                {
                    "name": img.name,
                    "before": [w, h],
                    "after": [new_w, new_h],
                }
            )
            log(f"  • Resized texture `{img.name}`: {w}x{h} -> {new_w}x{new_h}")
        except Exception as exc:
            warn(f"Failed to resize texture `{img.name}` ({w}x{h}): {exc}", report)

    if not report.resized_textures:
        log(f"All active PBR textures already within <= {max_tex}px.")


# ---------------------------------------------------------------------------
# Pass 4: Optional Secondary Motion Wiggle 2 Bake Hook (`--bake-wiggle`)
# ---------------------------------------------------------------------------


def _detect_action_frame_range(
    frame_start_override: int | None,
    frame_end_override: int | None,
) -> tuple[int, int]:
    scene = bpy.context.scene
    start = int(scene.frame_start)
    end = int(scene.frame_end)

    if bpy.data.actions:
        starts = [int(math.floor(act.frame_range[0])) for act in bpy.data.actions]
        ends = [int(math.ceil(act.frame_range[1])) for act in bpy.data.actions]
        if starts and ends:
            start = min(starts)
            end = max(ends)

    if frame_start_override is not None:
        start = frame_start_override
    if frame_end_override is not None:
        end = frame_end_override
    if end <= start:
        end = start + 60
    return start, end


def _find_wiggle_bones(armature_obj: Any) -> list[Any]:
    wiggle_bones: list[Any] = []
    if not armature_obj.pose:
        return wiggle_bones
    for pbone in armature_obj.pose.bones:
        if (
            getattr(pbone, "wiggle_tail", False)
            or getattr(pbone, "wiggle_head", False)
            or getattr(pbone, "wiggle_enable", False)
        ):
            wiggle_bones.append(pbone)
    return wiggle_bones


def bake_wiggle_secondary_motion(
    addon_results: dict[str, dict[str, Any]],
    frame_start: int | None,
    frame_end: int | None,
    report: PipelineReport,
) -> None:
    """
    Detect and bake `wiggle_2` (shteeve3d/blender-wiggle-2) secondary hair/cape/ribbon physics
    into standard skeletal pose keyframes so Three.js `AnimationMixer` replays fluid anime cloth motion.
    """
    wiggle_info = addon_results.get("wiggle_2", {})
    wiggle_enabled = wiggle_info.get("status") == "ENABLED"

    if not wiggle_enabled:
        report.wiggle_status = "addon_missing"
        warn(
            "--bake-wiggle requested, but `wiggle_2` (shteeve3d/blender-wiggle-2) is not enabled in Blender. "
            "Install & enable wiggle_2, tag hair/cape pose bones with Wiggle Tail/Head, and re-run.",
            report,
        )
        return

    armatures = get_armature_objects()
    if not armatures:
        report.wiggle_status = "no_armature"
        warn("--bake-wiggle skipped: no Armature found in scene.", report)
        return

    start_f, end_f = _detect_action_frame_range(frame_start, frame_end)
    scene = bpy.context.scene
    scene.frame_start = start_f
    scene.frame_end = end_f

    # Ensure global Wiggle 2 simulation is active before stepping/baking
    if hasattr(scene, "wiggle") and hasattr(scene.wiggle, "is_rendering"):
        scene.wiggle.is_rendering = False
    if hasattr(scene, "wiggle_enable"):
        scene.wiggle_enable = True

    baked_any = False
    for arm in armatures:
        wiggle_bones = _find_wiggle_bones(arm)
        if not wiggle_bones:
            continue

        log(
            f"Baking Wiggle 2 physics on `{arm.name}` ({len(wiggle_bones)} wiggle bone(s), "
            f"frames {start_f}..{end_f})..."
        )
        prev_vp, prev_h = _select_only(arm)
        try:
            if hasattr(arm.data, "wiggle_enable"):
                arm.data.wiggle_enable = True

            # Pre-roll 10 frames so hair/cape settles cleanly into loop/motion
            for f in range(max(1, start_f - 10), start_f + 1):
                scene.frame_set(f)

            bpy.ops.object.mode_set(mode="POSE")
            bpy.ops.pose.select_all(action="DESELECT")
            for pbone in wiggle_bones:
                pbone.bone.select = True
            arm.data.bones.active = wiggle_bones[0].bone

            # Prefer native `wiggle.bake()` operator from wiggle_2 if available
            wiggle_ns = getattr(bpy.ops, "wiggle", None)
            native_bake_op = getattr(wiggle_ns, "bake", None) if wiggle_ns else None

            if native_bake_op is not None:
                native_bake_op()
                baked_any = True
            else:
                # Fallback: step frames so Wiggle 2 updates pose matrices, then bake visual pose keys
                for f in range(start_f, end_f + 1):
                    scene.frame_set(f)
                bpy.ops.nla.bake(
                    frame_start=start_f,
                    frame_end=end_f,
                    only_selected=True,
                    visual_keying=True,
                    clear_constraints=False,
                    clear_parents=False,
                    use_current_action=True,
                    clean_curves=True,
                    bake_types={"POSE"},
                )
                baked_any = True

            # Mute live wiggle after baking to avoid double-motion on subsequent evaluations
            if hasattr(arm.data, "wiggle_mute"):
                arm.data.wiggle_mute = True
            bpy.ops.object.mode_set(mode="OBJECT")
        except Exception as exc:
            ensure_object_mode()
            warn(f"Wiggle 2 bake failed on `{arm.name}`: {exc}", report)
        finally:
            ensure_object_mode()
            _restore_visibility(arm, prev_vp, prev_h)

    if baked_any:
        report.wiggle_baked = True
        report.wiggle_status = f"baked_frames_{start_f}_{end_f}"
        log(f"Wiggle 2 secondary motion baked successfully across frames {start_f}..{end_f}.")
    else:
        report.wiggle_status = "no_wiggle_bones_tagged"
        warn(
            "Wiggle 2 add-on is enabled, but no pose bones were tagged with `wiggle_tail`/`wiggle_head`. "
            "Continuing with standard skeletal animations.",
            report,
        )


# ---------------------------------------------------------------------------
# Pass 5: Clean glTF 2.0 `.glb` Export (Three.js / Draco / Meshopt Ready)
# ---------------------------------------------------------------------------


def export_game_ready_glb(
    output_path: Path,
    tex_format: str,
    tex_quality: int,
    use_draco: bool,
    draco_level: int,
    export_tangents: bool,
) -> float:
    """
    Export clean Y-up glTF 2.0 `.glb` tailored for GRAND BATTLE GROUDS's
    `UniversalAnimeModelLoader.ts` (Three.js GLTFLoader + DRACOLoader + MeshoptDecoder).
    Dynamically filters kwargs against Blender's active glTF exporter RNA properties so
    the script works cleanly across Blender 4.2, 4.3, 4.4, and 4.5+.
    """
    ensure_object_mode()
    output_path.parent.mkdir(parents=True, exist_ok=True)

    # Purge unused orphan datablocks prior to export so file size stays minimal
    try:
        bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    except Exception:
        pass

    candidate_kwargs: dict[str, Any] = {
        "filepath": str(output_path),
        "export_format": "GLB",
        "export_yup": True,
        "export_apply": False,  # CRITICAL: keep Armature skinning & animations alive!
        "export_texcoords": True,
        "export_normals": True,
        "export_tangents": export_tangents,
        "export_materials": "EXPORT",
        "export_image_format": tex_format,
        "export_image_quality": max(1, min(100, tex_quality)),
        "export_animations": True,
        "export_animation_mode": "ACTIONS",
        "export_optimize_animation_size": True,
        "export_skins": True,
        "export_all_influences": False,  # 4 joints/vertex WebGL2 fast-path
        "export_def_bones": False,  # Keep full humanoid bone names for Mixamo/VRM matcher
        "export_morph": True,
        "export_morph_normal": True,
        "export_morph_tangent": False,
        "export_lights": False,
        "export_cameras": False,
        "export_draco_mesh_compression_enable": bool(use_draco),
    }

    if use_draco:
        candidate_kwargs.update(
            {
                "export_draco_mesh_compression_level": max(0, min(10, draco_level)),
                "export_draco_position_quantization": 14,
                "export_draco_normal_quantization": 10,
                "export_draco_texcoord_quantization": 12,
                "export_draco_color_quantization": 10,
                "export_draco_generic_quantization": 12,
            }
        )

    valid_props = set(bpy.ops.export_scene.gltf.get_rna_type().properties.keys())
    filtered_kwargs = {k: v for k, v in candidate_kwargs.items() if k in valid_props}

    log(
        f"Exporting glTF 2.0 `.glb` -> `{output_path}` "
        f"(Y-up, tex={tex_format}@{tex_quality}, draco={'ON' if use_draco else 'OFF'})..."
    )
    bpy.ops.export_scene.gltf(**filtered_kwargs)

    size_bytes = output_path.stat().st_size if output_path.exists() else 0
    return round(size_bytes / (1024 * 1024), 3)


def evaluate_webgl2_budget(after: SceneMetrics, output_size_mb: float) -> str:
    if after.triangles == 0:
        return "EMPTY_SCENE"
    if after.triangles <= WEBGL2_RECOMMENDED_MAX_TRIS and output_size_mb <= 8.0:
        return "PASS_60FPS_WEBGL2"
    if after.triangles <= 40_000 and output_size_mb <= 15.0:
        return "WARN_HEAVY_DESKTOP_ONLY"
    return "EXCEEDS_WEBGL2_BUDGET"


def print_summary(report: PipelineReport, use_draco: bool) -> None:
    b = report.before
    a = report.after
    tri_delta = b.triangles - a.triangles
    tri_pct = (tri_delta / max(1, b.triangles)) * 100.0 if b.triangles > 0 else 0.0

    print("\n" + "=" * 86)
    print(" GRAND BATTLE GROUDS — Asset Optimization Summary")
    print("=" * 86)
    print(f" Input   : {report.input_path}")
    print(f" Output  : {report.output_path} ({report.output_size_mb:.2f} MB)")
    print(f" Elapsed : {report.elapsed_sec:.2f}s  |  Blender {report.blender_version}")
    print("-" * 86)
    print(
        f" Triangles : {b.triangles:>9,} -> {a.triangles:>9,}  "
        f"(-{tri_pct:.1f}% | target {WEBGL2_RECOMMENDED_MIN_TRIS:,}-{WEBGL2_RECOMMENDED_MAX_TRIS:,})"
    )
    print(f" Vertices  : {b.vertices:>9,} -> {a.vertices:>9,}")
    print(
        f" Rig/Anim  : {a.armature_count} armature(s), {a.bone_count} bone(s), "
        f"{a.action_count} animation action(s), {a.shape_key_meshes} shape-key mesh(es)"
    )
    print(
        f" Textures  : {a.image_count} image(s), max dim {b.max_texture_dim}px -> {a.max_texture_dim}px "
        f"({len(report.resized_textures)} resized)"
    )
    print(
        f" Normals   : {report.normals_cleaned_meshes} mesh(es) welded & smooth/crease-cleaned  |  "
        f"Wiggle: {report.wiggle_status}"
    )
    print(f" Height    : {b.bounds_height_m:.3f}m -> {a.bounds_height_m:.3f}m")
    print(f" WebGL2    : {report.webgl2_budget_status}")
    if not use_draco:
        print(
            " Next Step : Optional Meshopt compression (supported natively by UniversalAnimeModelLoader.ts):\n"
            f"             gltfpack -i \"{report.output_path}\" -o \"{Path(report.output_path).with_suffix('.meshopt.glb')}\" -cc"
        )
    if report.warnings:
        print(f" Warnings  : {len(report.warnings)}")
        for item in report.warnings:
            print(f"   ! {item}")
    print("=" * 86 + "\n", flush=True)


# ---------------------------------------------------------------------------
# Entry Point
# ---------------------------------------------------------------------------


def main(raw_argv: list[str] | None = None) -> int:
    argv = extract_cli_argv(sys.argv if raw_argv is None else raw_argv)
    parser = build_arg_parser()
    args = parser.parse_args(argv)

    if not HAS_BPY:
        print(
            f"{LOG_PREFIX} Error: `bpy` is not available in standard Python.\n"
            "Run this script inside Blender 4.2+ headless mode:\n"
            "  blender --background --python scripts/blender_anime_pipeline.py -- --help",
            file=sys.stderr,
        )
        return 2

    if bpy.app.version < MIN_BLENDER_VERSION:
        print(
            f"{LOG_PREFIX} [WARN] Blender {bpy.app.version_string} detected; "
            "Blender 4.2+ is recommended for Extensions, modern sharp-edge shading, and WebP glTF export.",
            flush=True,
        )

    addon_results = inspect_installed_addons()
    if args.check_addons:
        print_addon_report(addon_results)
        if not args.input:
            return 0

    if not args.input:
        parser.error("`--input` is required unless running standalone `--check-addons`.")

    t0 = time.perf_counter()
    input_path = Path(args.input).expanduser().resolve()
    if args.output:
        output_path = Path(args.output).expanduser().resolve()
    else:
        output_path = input_path.with_name(f"{input_path.stem}_optimized.glb")

    report = PipelineReport(
        blender_version=".".join(str(x) for x in bpy.app.version),
        input_path=str(input_path),
        output_path=str(output_path),
    )

    import_asset(input_path, report)
    report.before = collect_scene_metrics()

    if args.target_height > 0.0:
        normalize_character_height(args.target_height, report)

    if args.clean_normals:
        clean_normals_and_weld(
            weld_distance=args.weld_distance,
            crease_angle_deg=args.crease_angle,
            report=report,
        )

    decimate_scene_to_budget(
        target_tris=args.target_tris,
        min_mesh_tris=args.min_mesh_tris,
        allow_drop_shapekeys=args.allow_drop_shapekeys,
        normalize_weights=args.normalize_weights,
        report=report,
    )

    resize_packed_textures(
        max_tex=args.max_tex,
        tex_format=args.tex_format,
        report=report,
    )

    if args.bake_wiggle:
        bake_wiggle_secondary_motion(
            addon_results=addon_results,
            frame_start=args.frame_start,
            frame_end=args.frame_end,
            report=report,
        )

    output_size_mb = export_game_ready_glb(
        output_path=output_path,
        tex_format=args.tex_format,
        tex_quality=args.tex_quality,
        use_draco=args.draco,
        draco_level=args.draco_level,
        export_tangents=args.export_tangents,
    )

    report.after = collect_scene_metrics()
    report.output_size_mb = output_size_mb
    report.elapsed_sec = round(time.perf_counter() - t0, 3)
    report.webgl2_budget_status = evaluate_webgl2_budget(report.after, output_size_mb)

    print_summary(report, use_draco=args.draco)

    if args.report_json:
        report_path = Path(args.report_json).expanduser().resolve()
        report_path.parent.mkdir(parents=True, exist_ok=True)
        report_path.write_text(json.dumps(asdict(report), indent=2), encoding="utf-8")
        log(f"Wrote JSON report -> `{report_path}`")

    return 0


if __name__ == "__main__":
    raise SystemExit(main())
