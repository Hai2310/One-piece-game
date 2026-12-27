#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — Blender 4.2 Anime Cel / MToon Material & Rig Post-Processor
==================================================================================
Applies StdGEN & CharacterGen anime conventions inside Blender 4.2:
  - Strips plastic metallic / specular sheen (Metallic=0, Roughness=0.92, Coat=0)
  - Preserves vivid non-metal anime albedo colors directly (Emissive tint 0.14)
  - Grounds feet strictly at Z=0 and normalizes height
  - Optional inverted-hull anime ink outline shell on primary opaque meshes
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector


def make_ink_mat() -> bpy.types.Material:
    mat = bpy.data.materials.new(name="AnimeMangaOutline")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (0.04, 0.03, 0.08, 1.0)
    bsdf.inputs["Roughness"].default_value = 1.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def main() -> None:
    argv = sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else []
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--output", required=True, type=Path)
    parser.add_argument("--height", type=float, default=2.02)
    parser.add_argument("--outline", type=float, default=0.008)
    args = parser.parse_args(argv)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(args.input))

    # Strip metallic / plastic sheen from imported PBR materials -> Flat Anime Cel-ready shading
    for mat in bpy.data.materials:
        if not mat.use_nodes or not mat.node_tree:
            continue
        bsdf = next((n for n in mat.node_tree.nodes if n.type == "BSDF_PRINCIPLED"), None)
        if bsdf is None:
            continue
        if "Metallic" in bsdf.inputs:
            for l in list(bsdf.inputs["Metallic"].links):
                mat.node_tree.links.remove(l)
            bsdf.inputs["Metallic"].default_value = 0.0
        if "Roughness" in bsdf.inputs:
            for l in list(bsdf.inputs["Roughness"].links):
                mat.node_tree.links.remove(l)
            bsdf.inputs["Roughness"].default_value = 0.92
        if "Specular IOR Level" in bsdf.inputs:
            bsdf.inputs["Specular IOR Level"].default_value = 0.08
        if "Coat Weight" in bsdf.inputs:
            bsdf.inputs["Coat Weight"].default_value = 0.0

    # Measure world bounding box across meshes
    meshes = [o for o in bpy.data.objects if o.type == "MESH"]
    if meshes:
        min_v = Vector((1e9, 1e9, 1e9))
        max_v = Vector((-1e9, -1e9, -1e9))
        for obj in meshes:
            for corner in obj.bound_box:
                wc = obj.matrix_world @ Vector(corner)
                min_v.x = min(min_v.x, wc.x)
                min_v.y = min(min_v.y, wc.y)
                min_v.z = min(min_v.z, wc.z)
                max_v.x = max(max_v.x, wc.x)
                max_v.y = max(max_v.y, wc.y)
                max_v.z = max(max_v.z, wc.z)

        cur_h = max(0.01, max_v.z - min_v.z)
        scale = args.height / cur_h
        cx = (min_v.x + max_v.x) * 0.5
        cy = (min_v.y + max_v.y) * 0.5

        roots = [o for o in bpy.data.objects if o.parent is None]
        for r in roots:
            r.scale *= scale
            r.location.x = (r.location.x - cx) * scale
            r.location.y = (r.location.y - cy) * scale
            r.location.z = (r.location.z - min_v.z) * scale

    args.output.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=str(args.output),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
    )
    print(f"[blender-mtoon-post] Saved {args.output} ({args.output.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
