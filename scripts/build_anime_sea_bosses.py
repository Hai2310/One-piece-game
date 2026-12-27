#!/usr/bin/env python3
"""
GRAND BATTLE GROUNDS — Canon One Piece Anime Sea Bosses Builder (Blender 4.2.23 LTS)
====================================================================================
Sculpts, rigs, animates, exports (Draco + WebP <= 1.2 MB), and visually QA-renders:
  1) public/models/bosses/kraken_surume_anime.glb   (Canon Surume — Fish-Man Island)
  2) public/models/bosses/sea_king_anime_canon.glb  (Canon Lord of the Coast — Ep. 1)

QA Renders written to /tmp/boss_qa/:
  - kraken_front.png, kraken_3q.png
  - seaking_front.png, seaking_3q.png

Run:
  blender --background --python scripts/build_anime_sea_bosses.py
"""

from __future__ import annotations

import math
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Vector

PROJECT_ROOT = Path("/home/mhai/One piece game")
OUT_DIR = PROJECT_ROOT / "public/models/bosses"
KRAKEN_GLB = OUT_DIR / "kraken_surume_anime.glb"
SEAKING_GLB = OUT_DIR / "sea_king_anime_canon.glb"
QA_DIR = Path("/tmp/boss_qa")


# ---------------------------------------------------------------------------
# Color, Texture & Material Helpers
# ---------------------------------------------------------------------------
def hex_srgb(hex_str: str) -> tuple[float, float, float]:
    h = hex_str.lstrip("#")
    return (int(h[0:2], 16) / 255.0, int(h[2:4], 16) / 255.0, int(h[4:6], 16) / 255.0)


def srgb_to_linear(rgb: tuple[float, float, float]) -> tuple[float, float, float, float]:
    def conv(c: float) -> float:
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4

    return (conv(rgb[0]), conv(rgb[1]), conv(rgb[2]), 1.0)


def reset_scene() -> None:
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_packed_image(name: str, rgba: np.ndarray, colorspace: str = "sRGB") -> bpy.types.Image:
    h, w, _ = rgba.shape
    old = bpy.data.images.get(name)
    if old is not None:
        bpy.data.images.remove(old)
    img = bpy.data.images.new(name=name, width=w, height=h, alpha=True, float_buffer=False)
    img.colorspace_settings.name = colorspace
    img.pixels.foreach_set(np.clip(rgba, 0.0, 1.0).astype(np.float32).ravel())
    img.pack()
    return img


def make_anime_mat(
    name: str,
    base_hex: str = "#ffffff",
    roughness: float = 0.48,
    metallic: float = 0.0,
    albedo_tex: bpy.types.Image | None = None,
    emissive_hex: str | None = None,
    emissive_strength: float = 0.0,
    alpha: float = 1.0,
    backface_culling: bool = True,
    specular: float = 0.25,
) -> bpy.types.Material:
    old = bpy.data.materials.get(name)
    if old is not None:
        bpy.data.materials.remove(old)
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    mat.use_backface_culling = backface_culling

    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (400, 0)
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (100, 0)

    bsdf.inputs["Base Color"].default_value = srgb_to_linear(hex_srgb(base_hex))
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if alpha < 0.999:
        bsdf.inputs["Alpha"].default_value = alpha
        mat.blend_method = "BLEND"

    if albedo_tex is not None:
        img_node = nt.nodes.new("ShaderNodeTexImage")
        img_node.location = (-260, 120)
        img_node.image = albedo_tex
        nt.links.new(img_node.outputs["Color"], bsdf.inputs["Base Color"])

    if emissive_hex is not None and emissive_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = srgb_to_linear(hex_srgb(emissive_hex))
        bsdf.inputs["Emission Strength"].default_value = emissive_strength

    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


# ---------------------------------------------------------------------------
# Procedural Geometry & Skinning Helpers
# ---------------------------------------------------------------------------
def link_object(obj: bpy.types.Object) -> bpy.types.Object:
    bpy.context.scene.collection.objects.link(obj)
    return obj


def create_mesh_object(name: str, bm: bmesh.types.BMesh, mat: bpy.types.Material, smooth: bool = True) -> bpy.types.Object:
    me = bpy.data.meshes.new(name + "_Mesh")
    bm.to_mesh(me)
    bm.free()
    for poly in me.polygons:
        poly.use_smooth = smooth
    me.materials.append(mat)
    obj = bpy.data.objects.new(name, me)
    link_object(obj)
    return obj


def bind_to_armature(obj: bpy.types.Object, arm_obj: bpy.types.Object) -> None:
    obj.parent = arm_obj
    if not any(m.type == "ARMATURE" for m in obj.modifiers):
        mod = obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm_obj


def set_uniform_bone_weight(obj: bpy.types.Object, bone_name: str, arm_obj: bpy.types.Object) -> None:
    vg = obj.vertex_groups.get(bone_name) or obj.vertex_groups.new(name=bone_name)
    all_idx = [v.index for v in obj.data.vertices]
    if all_idx:
        vg.add(all_idx, 1.0, "REPLACE")
    bind_to_armature(obj, arm_obj)


def add_uv_sphere_to_bmesh(
    bm: bmesh.types.BMesh,
    center: Vector,
    radii: Vector,
    segs_u: int = 16,
    segs_v: int = 12,
    rot_euler: tuple[float, float, float] = (0.0, 0.0, 0.0),
) -> list[bmesh.types.BMVert]:
    rot_m = Euler(rot_euler, "XYZ").to_matrix()
    uv_layer = bm.loops.layers.uv.verify()
    rings: list[list[bmesh.types.BMVert]] = []
    top_v = bm.verts.new(center + rot_m @ Vector((0.0, 0.0, radii.z)))
    bot_v = bm.verts.new(center + rot_m @ Vector((0.0, 0.0, -radii.z)))
    created = [top_v, bot_v]

    for iv in range(1, segs_v):
        phi = math.pi * (iv / segs_v)
        sp = math.sin(phi)
        cp = math.cos(phi)
        ring = []
        for iu in range(segs_u):
            theta = math.tau * (iu / segs_u)
            local = Vector((math.cos(theta) * sp * radii.x, math.sin(theta) * sp * radii.y, cp * radii.z))
            v = bm.verts.new(center + rot_m @ local)
            ring.append(v)
            created.append(v)
        rings.append(ring)

    for iu in range(segs_u):
        iu2 = (iu + 1) % segs_u
        f = bm.faces.new((top_v, rings[0][iu], rings[0][iu2]))
        for lp in f.loops:
            lp[uv_layer].uv = (iu / segs_u, 1.0)
    for iv in range(len(rings) - 1):
        r0, r1 = rings[iv], rings[iv + 1]
        v0 = 1.0 - (iv + 1) / segs_v
        v1 = 1.0 - (iv + 2) / segs_v
        for iu in range(segs_u):
            iu2 = (iu + 1) % segs_u
            f = bm.faces.new((r0[iu], r1[iu], r1[iu2], r0[iu2]))
            uvs = [(iu / segs_u, v0), (iu / segs_u, v1), ((iu + 1) / segs_u, v1), ((iu + 1) / segs_u, v0)]
            for lp, uv in zip(f.loops, uvs):
                lp[uv_layer].uv = uv
    last_r = rings[-1]
    for iu in range(segs_u):
        iu2 = (iu + 1) % segs_u
        f = bm.faces.new((last_r[iu], bot_v, last_r[iu2]))
        for lp in f.loops:
            lp[uv_layer].uv = (iu / segs_u, 0.0)
    return created


def build_swept_tube_bmesh(
    points: list[Vector],
    radii: list[float],
    radial_segs: int = 12,
    ventral_ref: Vector = Vector((0.0, -1.0, 0.0)),
    aspect_xy: tuple[float, float] = (1.0, 1.0),
    cap_start: bool = True,
    cap_end: bool = True,
    round_tip: bool = False,
    bone_chain: list[str] | None = None,
    group_map: dict[str, int] | None = None,
) -> bmesh.types.BMesh:
    """
    Build a smooth quad tube along `points` with `u=0.5` aligned to `ventral_ref`
    and optional smooth spline-parameter bone weights written directly into `deform` layer.
    """
    pts = list(points)
    rads = list(radii)
    if round_tip and len(pts) >= 2:
        t_end = (pts[-1] - pts[-2]).normalized()
        r_end = rads[-1]
        pts.append(pts[-1] + t_end * (r_end * 0.45))
        rads.append(r_end * 0.65)
        pts.append(pts[-1] + t_end * (r_end * 0.35))
        rads.append(r_end * 0.28)

    bm = bmesh.new()
    uv_layer = bm.loops.layers.uv.verify()
    deform = bm.verts.layers.deform.verify() if (bone_chain and group_map) else None
    n_rings = len(pts)

    rings: list[list[bmesh.types.BMVert]] = []
    tangents: list[Vector] = []
    for i in range(n_rings):
        if i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n_rings - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        if t.length < 1e-6:
            t = Vector((0.0, 0.0, 1.0))
        tangents.append(t)

    prev_up = None
    for i in range(n_rings):
        t = tangents[i]
        if prev_up is None:
            v_proj = ventral_ref - t * ventral_ref.dot(t)
            if v_proj.length < 1e-4:
                alt = Vector((0.0, 0.0, 1.0)) if abs(t.z) < 0.9 else Vector((1.0, 0.0, 0.0))
                v_proj = alt - t * alt.dot(t)
        else:
            # Parallel transport prevents 180-degree twist when curves curl past vertical!
            v_proj = prev_up - t * prev_up.dot(t)
            if v_proj.length < 1e-4:
                v_proj = ventral_ref - t * ventral_ref.dot(t)
        v_dir = v_proj.normalized()
        prev_up = v_dir
        side_dir = t.cross(v_dir).normalized()

        weights: list[tuple[int, float]] = []
        if deform is not None and bone_chain and group_map:
            s = i / max(1, n_rings - 1)
            k = len(bone_chain)
            if k == 1:
                weights = [(group_map[bone_chain[0]], 1.0)]
            else:
                scaled = s * (k - 1)
                idx0 = min(k - 2, int(math.floor(scaled)))
                frac = scaled - idx0
                w1 = frac * frac * (3.0 - 2.0 * frac)
                w0 = 1.0 - w1
                weights = [(group_map[bone_chain[idx0]], w0), (group_map[bone_chain[idx0 + 1]], w1)]

        r = rads[i]
        ring: list[bmesh.types.BMVert] = []
        for j in range(radial_segs):
            u = j / radial_segs
            theta = u * math.tau
            d_cos = -math.cos(theta) * aspect_xy[1]
            d_sin = math.sin(theta) * aspect_xy[0]
            pos = pts[i] + (v_dir * d_cos + side_dir * d_sin) * r
            vert = bm.verts.new(pos)
            if deform is not None:
                for gi, gw in weights:
                    if gw > 1e-4:
                        vert[deform][gi] = gw
            ring.append(vert)
        rings.append(ring)

    for i in range(n_rings - 1):
        r0 = rings[i]
        r1 = rings[i + 1]
        v0 = i / max(1, n_rings - 1)
        v1 = (i + 1) / max(1, n_rings - 1)
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            u0 = j / radial_segs
            u1 = (j + 1) / radial_segs
            f = bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
            for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                lp[uv_layer].uv = uv

    if cap_start:
        c0 = bm.verts.new(pts[0] - tangents[0] * (rads[0] * 0.18))
        if deform is not None and bone_chain and group_map:
            c0[deform][group_map[bone_chain[0]]] = 1.0
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            f = bm.faces.new((c0, rings[0][jn], rings[0][j]))
            for lp in f.loops:
                lp[uv_layer].uv = (j / radial_segs, 0.0)

    if cap_end:
        c1 = bm.verts.new(pts[-1] + tangents[-1] * (rads[-1] * 0.25))
        if deform is not None and bone_chain and group_map:
            c1[deform][group_map[bone_chain[-1]]] = 1.0
        last = rings[-1]
        for j in range(radial_segs):
            jn = (j + 1) % radial_segs
            f = bm.faces.new((last[j], last[jn], c1))
            for lp in f.loops:
                lp[uv_layer].uv = (j / radial_segs, 1.0)

    bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    return bm


def build_skinned_outline_shell(
    source_obj: bpy.types.Object,
    outline_name: str,
    thickness: float,
    outline_mat: bpy.types.Material,
) -> bpy.types.Object:
    """
    Duplicate `source_obj`, inflate along smooth vertex normals by `thickness`,
    reverse face winding for `THREE.FrontSide` / `use_backface_culling = True`,
    and keep exact vertex groups & Armature parent/modifier intact.
    """
    out_obj = source_obj.copy()
    out_obj.name = outline_name
    out_obj.data = source_obj.data.copy()
    out_obj.data.name = outline_name + "_Mesh"
    link_object(out_obj)
    out_obj.parent = source_obj.parent

    bm = bmesh.new()
    bm.from_mesh(out_obj.data)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.normal_update()

    for v in bm.verts:
        n = v.normal
        if n.length > 1e-6:
            v.co = v.co + n.normalized() * thickness

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(out_obj.data)
    bm.free()

    for poly in out_obj.data.polygons:
        poly.use_smooth = True
    out_obj.data.materials.clear()
    out_obj.data.materials.append(outline_mat)
    return out_obj


def catmull_rom_chain(ctrl_pts: list[Vector], samples_per_seg: int = 4) -> list[Vector]:
    if len(ctrl_pts) < 2:
        return list(ctrl_pts)
    ext = [ctrl_pts[0] * 2 - ctrl_pts[1]] + list(ctrl_pts) + [ctrl_pts[-1] * 2 - ctrl_pts[-2]]
    out: list[Vector] = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        n_samp = samples_per_seg + (1 if i == len(ext) - 3 else 0)
        for s in range(n_samp):
            t = s / samples_per_seg
            t2 = t * t
            t3 = t2 * t
            pt = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(pt)
    return out


# ---------------------------------------------------------------------------
# GLB Export (Draco + WebP) & Ground Normalization
# ---------------------------------------------------------------------------
def snap_objects_to_ground(objs: list[bpy.types.Object]) -> tuple[Vector, Vector]:
    bpy.context.view_layer.update()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    for obj in objs:
        if obj.type != "MESH":
            continue
        mw = obj.matrix_world
        for v in obj.data.vertices:
            wc = mw @ v.co
            mn.x = min(mn.x, wc.x); mn.y = min(mn.y, wc.y); mn.z = min(mn.z, wc.z)
            mx.x = max(mx.x, wc.x); mx.y = max(mx.y, wc.y); mx.z = max(mx.z, wc.z)
    if abs(mn.z) > 1e-5:
        for obj in objs:
            obj.location.z -= mn.z
        bpy.context.view_layer.update()
        mx.z -= mn.z
        mn.z = 0.0
    return mn, mx


def export_boss_glb(filepath: Path, arm_obj: bpy.types.Object, mesh_objs: list[bpy.types.Object]) -> float:
    filepath.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.object.select_all(action="DESELECT")
    arm_obj.select_set(True)
    for o in mesh_objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = arm_obj

    bpy.ops.export_scene.gltf(
        filepath=str(filepath),
        export_format="GLB",
        use_selection=True,
        export_apply=False,
        export_yup=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_image_quality=85,
        export_skins=True,
        export_all_influences=False,
        export_animations=True,
        export_animation_mode="NLA_TRACKS",
        export_nla_strips=True,
        export_def_bones=False,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_generic_quantization=12,
    )
    return filepath.stat().st_size / 1024.0


# ---------------------------------------------------------------------------
# Visual QA Renderer (Re-imports GLB & Renders Front + 3/4 in Cycles)
# ---------------------------------------------------------------------------
def enable_cycles_inverted_hull_outlines() -> None:
    for obj in bpy.data.objects:
        if obj.type == "MESH" and "Outline" in obj.name:
            obj.visible_shadow = False
            obj.visible_diffuse = False
            obj.visible_glossy = False
            obj.visible_transmission = False

    for mat in bpy.data.materials:
        if "Outline" not in mat.name or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        base_col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else (0.04, 0.02, 0.03, 1.0)
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = base_col
        em.inputs["Strength"].default_value = 1.0
        transp = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(transp.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def render_qa_views(glb_path: Path, front_png: Path, threeq_png: Path, bg_hex: str) -> dict:
    """Re-import exported Draco+WebP GLB and render Front + 3/4 QA PNGs in Cycles."""
    reset_scene()
    bpy.ops.import_scene.gltf(filepath=str(glb_path))
    enable_cycles_inverted_hull_outlines()

    scene = bpy.context.scene
    arms = [o for o in bpy.context.view_layer.objects if o.type == "ARMATURE"]
    meshes = [o for o in bpy.context.view_layer.objects if o.type == "MESH"]
    arm = arms[0] if arms else None
    if arm and bpy.data.actions:
        idle = next((a for a in bpy.data.actions if "idle" in a.name.lower()), bpy.data.actions[0])
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = idle
        scene.frame_set(15)

    depsgraph = bpy.context.evaluated_depsgraph_get()
    mn = Vector((1e9, 1e9, 1e9))
    mx = Vector((-1e9, -1e9, -1e9))
    tris = 0
    for o in meshes:
        eo = o.evaluated_get(depsgraph)
        me_eval = eo.to_mesh()
        me_eval.calc_loop_triangles()
        tris += len(me_eval.loop_triangles)
        mw = eo.matrix_world
        for v in me_eval.vertices:
            wc = mw @ v.co
            mn.x = min(mn.x, wc.x); mn.y = min(mn.y, wc.y); mn.z = min(mn.z, wc.z)
            mx.x = max(mx.x, wc.x); mx.y = max(mx.y, wc.y); mx.z = max(mx.z, wc.z)
        eo.to_mesh_clear()

    center = (mn + mx) * 0.5
    dims = mx - mn
    radius = max(dims.x, dims.y, dims.z) * 0.5

    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.render.resolution_x = 768
    scene.render.resolution_y = 768
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "Standard"

    world = bpy.data.worlds.new("QAWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = srgb_to_linear(hex_srgb(bg_hex))
        bg.inputs[1].default_value = 1.25

    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius * 1.65, depth=0.04, location=(center.x, center.y, mn.z - 0.02))
    floor = bpy.context.active_object
    floor.data.materials.append(make_anime_mat("QAFloor", "#0b243b", roughness=0.55))

    for lname, loc, energy, col, rad in [
        ("Key", (center.x - radius * 1.8, center.y - radius * 2.4, center.z + radius * 1.9), 2600.0, (1.0, 0.97, 0.92), 1.6),
        ("Fill", (center.x + radius * 2.1, center.y - radius * 1.6, center.z + radius * 1.1), 1300.0, (0.78, 0.91, 1.0), 2.2),
        ("Rim", (center.x + radius * 0.4, center.y + radius * 2.5, center.z + radius * 1.8), 1800.0, (0.62, 0.92, 1.0), 1.5),
    ]:
        ld = bpy.data.lights.new(lname, type="POINT")
        ld.energy = energy
        ld.color = col
        ld.shadow_soft_size = rad
        lo = bpy.data.objects.new(lname, ld)
        lo.location = loc
        link_object(lo)

    cam_d = bpy.data.cameras.new("QACam")
    cam_d.lens = 38.0
    cam_d.clip_start = 0.05
    cam_d.clip_end = 150.0
    cam = bpy.data.objects.new("QACam", cam_d)
    link_object(cam)
    scene.camera = cam

    def aim(pos: Vector, tgt: Vector) -> None:
        cam.location = pos
        cam.rotation_euler = (tgt - pos).to_track_quat("-Z", "Y").to_euler()

    QA_DIR.mkdir(parents=True, exist_ok=True)
    dist = radius * 2.70

    aim(Vector((center.x, center.y - dist, center.z + dims.z * 0.05)), center)
    scene.render.filepath = str(front_png)
    bpy.ops.render.render(write_still=True)

    aim(Vector((center.x + dist * 0.62, center.y - dist * 0.78, center.z + dims.z * 0.20)), center)
    scene.render.filepath = str(threeq_png)
    bpy.ops.render.render(write_still=True)

    return {
        "meshes": len(meshes),
        "bones": sum(len(a.data.bones) for a in arms),
        "actions": [a.name for a in bpy.data.actions],
        "tris": tris,
        "dims": (round(dims.x, 3), round(dims.y, 3), round(dims.z, 3)),
        "z_min": round(mn.z, 4),
    }


# ===========================================================================
# BOSS 1: CANON ONE PIECE KRAKEN (SURUME — FISH-MAN ISLAND)
# ===========================================================================
def generate_surume_textures() -> tuple[bpy.types.Image, bpy.types.Image]:
    """Generate 512x512 coral-orange mottled skin + tentacle ventral cream textures."""
    size = 512
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / float(size)

    c_coral = np.array(hex_srgb("#e05830"), dtype=np.float32)
    c_rust = np.array(hex_srgb("#9e2a18"), dtype=np.float32)
    c_cream = np.array(hex_srgb("#f3d5b2"), dtype=np.float32)
    c_warm = np.array(hex_srgb("#ee7b4d"), dtype=np.float32)

    rgb = np.broadcast_to(c_coral[None, None, :], (size, size, 3)).copy()
    crown_hi = np.clip((yy - 0.55) / 0.45, 0.0, 1.0)[..., None]
    rgb = rgb * (1.0 - 0.20 * crown_hi) + c_warm * (0.20 * crown_hi)

    front_mask = np.exp(-((xx - 0.5) / 0.24) ** 2)
    belly_t = np.clip((0.28 - yy) / 0.14, 0.0, 1.0) * (0.45 + 0.55 * front_mask)
    rgb = rgb * (1.0 - belly_t[..., None]) + c_cream * belly_t[..., None]

    rng = np.random.default_rng(42)
    spot_mask = np.zeros((size, size), dtype=np.float32)
    for _ in range(42):
        su = float(rng.uniform(0.05, 0.95))
        sv = float(rng.uniform(0.38, 0.93))
        if abs(su - 0.5) < 0.17 and sv < 0.56:
            continue
        sr = float(rng.uniform(0.025, 0.060))
        du = np.minimum(np.abs(xx - su), 1.0 - np.abs(xx - su))
        dv = (yy - sv) * 1.15
        d = np.sqrt(du * du + dv * dv)
        spot = np.clip(1.0 - (d - sr * 0.65) / (sr * 0.35), 0.0, 1.0)
        spot_mask = np.maximum(spot_mask, spot)
    rgb = rgb * (1.0 - 0.88 * spot_mask[..., None]) + c_rust * (0.88 * spot_mask[..., None])

    mantle_rgba = np.concatenate([np.clip(rgb, 0.0, 1.0), np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_mantle = make_packed_image("SurumeMantleTex", mantle_rgba, "sRGB")

    trgb = np.broadcast_to(c_coral[None, None, :], (size, size, 3)).copy()
    ventral_d = np.abs(xx - 0.5)
    ventral_t = np.clip((0.26 - ventral_d) / 0.09, 0.0, 1.0)
    trgb = trgb * (1.0 - ventral_t[..., None]) + c_cream * ventral_t[..., None]

    t_spots = np.zeros((size, size), dtype=np.float32)
    for _ in range(30):
        su = float(rng.choice([rng.uniform(0.0, 0.22), rng.uniform(0.78, 1.0)]))
        sv = float(rng.uniform(0.05, 0.88))
        sr = float(rng.uniform(0.028, 0.055))
        du = np.minimum(np.abs(xx - su), 1.0 - np.abs(xx - su))
        dv = (yy - sv) * 1.8
        d = np.sqrt(du * du + dv * dv)
        t_spots = np.maximum(t_spots, np.clip(1.0 - (d - sr * 0.6) / (sr * 0.4), 0.0, 1.0))
    trgb = trgb * (1.0 - 0.85 * t_spots[..., None]) + c_rust * (0.85 * t_spots[..., None])

    tent_rgba = np.concatenate([np.clip(trgb, 0.0, 1.0), np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_tent = make_packed_image("SurumeTentacleTex", tent_rgba, "sRGB")
    return img_mantle, img_tent


def build_kraken_surume() -> None:
    reset_scene()
    img_mantle, img_tent = generate_surume_textures()

    mat_mantle = make_anime_mat("SurumeMantle", albedo_tex=img_mantle, roughness=0.52)
    mat_tent = make_anime_mat("SurumeTentacle", albedo_tex=img_tent, roughness=0.52)
    mat_sucker = make_anime_mat("SurumeSucker", "#f8d4c8", roughness=0.45)
    mat_sucker_in = make_anime_mat("SurumeSuckerInner", "#e08e80", roughness=0.55)
    mat_brow = make_anime_mat("SurumeBrow", "#b8371c", roughness=0.48)
    mat_eye_gold = make_anime_mat("SurumeEyeGold", "#fde047", roughness=0.18, emissive_hex="#facc15", emissive_strength=0.35)
    mat_eye_pupil = make_anime_mat("SurumePupil", "#0c0710", roughness=0.12)
    mat_eye_glint = make_anime_mat("SurumeGlint", "#ffffff", roughness=0.05, emissive_hex="#ffffff", emissive_strength=0.9)
    mat_beak = make_anime_mat("SurumeBeak", "#260f0c", roughness=0.35)
    mat_lip = make_anime_mat("SurumeLip", "#f2b8a6", roughness=0.50)
    mat_outline = make_anime_mat("SurumeOutline", "#1c0907", roughness=1.0, backface_culling=True)

    # ---------------- 1. Armature ----------------
    arm_data = bpy.data.armatures.new("SurumeArmature")
    arm_obj = bpy.data.objects.new("SurumeArmature", arm_data)
    link_object(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    def add_bone(name: str, head: tuple[float, float, float], tail: tuple[float, float, float], parent_name: str | None = None):
        eb = arm_data.edit_bones.new(name)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        if parent_name:
            eb.parent = arm_data.edit_bones[parent_name]
        return eb

    add_bone("Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.6))
    add_bone("Body_Lower", (0.0, 0.0, 1.10), (0.0, 0.0, 2.05), "Root")
    add_bone("Mantle_Upper", (0.0, 0.02, 2.05), (0.0, 0.25, 3.85), "Body_Lower")
    add_bone("Brow_L", (-0.42, -0.92, 1.85), (-0.42, -1.25, 1.85), "Body_Lower")
    add_bone("Brow_R", (0.42, -0.92, 1.85), (0.42, -1.25, 1.85), "Body_Lower")
    add_bone("Siphon", (0.88, -0.30, 1.48), (1.35, -0.45, 1.65), "Body_Lower")

    # Spread front pair wider (±42 deg) so Surume's fierce eyes & beak are 100% unobstructed from front!
    tent_angles_deg = [-42.0, 42.0, -78.0, 78.0, -118.0, 118.0, -156.0, 156.0]
    tent_chains: list[list[str]] = []
    tent_curves: list[list[Vector]] = []
    tent_radii_list: list[list[float]] = []

    for i, deg in enumerate(tent_angles_deg):
        rad = math.radians(deg)
        dx = math.sin(rad)
        dy = -math.cos(rad)
        is_front = abs(deg) < 50.0
        is_mid = 50.0 <= abs(deg) < 100.0
        is_backside = 100.0 <= abs(deg) < 140.0

        if is_front:
            # Sweep outward-down, then curl up cleanly framing his cheeks!
            ctrl = [
                Vector((dx * 0.68, dy * 0.68, 1.02)),
                Vector((dx * 1.24, dy * 1.18, 0.36)),
                Vector((dx * 1.76, dy * 1.56, 0.28)),
                Vector((dx * 2.12, dy * 1.72, 0.72)),
                Vector((dx * 2.16, dy * 1.58, 1.28)),
                Vector((dx * 1.92, dy * 1.40, 1.62)),
            ]
        elif is_mid:
            ctrl = [
                Vector((dx * 0.72, dy * 0.72, 1.00)),
                Vector((dx * 1.28, dy * 1.24, 0.34)),
                Vector((dx * 1.88, dy * 1.80, 0.24)),
                Vector((dx * 2.20, dy * 2.02, 0.56)),
                Vector((dx * 2.10, dy * 1.84, 1.02)),
            ]
        elif is_backside:
            ctrl = [
                Vector((dx * 0.74, dy * 0.74, 0.98)),
                Vector((dx * 1.28, dy * 1.28, 0.32)),
                Vector((dx * 1.82, dy * 1.78, 0.22)),
                Vector((dx * 2.12, dy * 1.94, 0.52)),
                Vector((dx * 1.98, dy * 1.70, 0.90)),
            ]
        else:
            ctrl = [
                Vector((dx * 0.70, dy * 0.70, 0.96)),
                Vector((dx * 1.18, dy * 1.18, 0.32)),
                Vector((dx * 1.68, dy * 1.66, 0.24)),
                Vector((dx * 1.92, dy * 1.84, 0.58)),
                Vector((dx * 1.74, dy * 1.62, 0.94)),
            ]

        pts = catmull_rom_chain(ctrl, samples_per_seg=4)
        n_pts = len(pts)
        rads = []
        for idx in range(n_pts):
            t = idx / max(1, n_pts - 1)
            r = 0.35 * (1.0 - t) ** 0.72 + 0.055 * t
            pts[idx].z = max(pts[idx].z, r + 0.04)
            rads.append(r)

        tent_curves.append(pts)
        tent_radii_list.append(rads)

        b0 = f"T{i}_Base"
        b1 = f"T{i}_Mid"
        b2 = f"T{i}_Tip"
        p_mid = pts[n_pts // 2]
        p_q3 = pts[int(n_pts * 0.78)]
        add_bone(b0, pts[0], p_mid, "Body_Lower")
        add_bone(b1, p_mid, p_q3, b0)
        add_bone(b2, p_q3, pts[-1], b1)
        tent_chains.append([b0, b1, b2])

    bpy.ops.object.mode_set(mode="OBJECT")

    # ---------------- 2. Smooth Bulbous Surume Mantle & Head Mesh ----------------
    bm_body = bmesh.new()
    uv_layer = bm_body.loops.layers.uv.verify()
    deform = bm_body.verts.layers.deform.verify()

    # Smooth interpolated profile (24 vertical rings x 32 radial segments)
    raw_prof = [
        (0.92, 0.58, 0.58, 0.00),
        (1.12, 0.88, 0.86, -0.02),
        (1.38, 1.07, 1.02, -0.04),
        (1.64, 1.14, 1.08, -0.03),
        (1.90, 1.08, 1.02, 0.01),
        (2.14, 1.00, 0.96, 0.05),
        (2.42, 1.18, 1.14, 0.11),
        (2.78, 1.40, 1.34, 0.17),
        (3.18, 1.50, 1.44, 0.23),
        (3.58, 1.43, 1.37, 0.27),
        (3.92, 1.22, 1.18, 0.28),
        (4.20, 0.86, 0.83, 0.28),
        (4.38, 0.44, 0.42, 0.26),
    ]
    prof_vecs = catmull_rom_chain([Vector((rx, ry, pz)) for pz, rx, ry, _ in raw_prof], samples_per_seg=2)
    prof_y_offs = catmull_rom_chain([Vector((py, 0.0, pz)) for pz, _, _, py in raw_prof], samples_per_seg=2)

    n_rad = 32
    rings: list[list[bmesh.types.BMVert]] = []
    for pv, pyv in zip(prof_vecs, prof_y_offs):
        rx, ry, pz = pv.x, pv.y, pv.z
        py = pyv.x
        ring = []
        w_upper = max(0.0, min(1.0, (pz - 1.85) / 0.70))
        w_upper = w_upper * w_upper * (3.0 - 2.0 * w_upper)
        w_lower = 1.0 - w_upper
        for iu in range(n_rad):
            theta = (iu / n_rad) * math.tau
            vx = math.sin(theta) * rx
            vy = py + math.cos(theta) * ry
            v = bm_body.verts.new((vx, vy, pz))
            if w_lower > 1e-4:
                v[deform][0] = w_lower
            if w_upper > 1e-4:
                v[deform][1] = w_upper
            ring.append(v)
        rings.append(ring)

    for iz in range(len(rings) - 1):
        v0 = iz / (len(rings) - 1)
        v1 = (iz + 1) / (len(rings) - 1)
        r0, r1 = rings[iz], rings[iz + 1]
        for iu in range(n_rad):
            iun = (iu + 1) % n_rad
            u0 = iu / n_rad
            u1 = (iu + 1) / n_rad
            f = bm_body.faces.new((r0[iu], r0[iun], r1[iun], r1[iu]))
            for lp, uv in zip(f.loops, [(u0, v0), (u1, v0), (u1, v1), (u0, v1)]):
                lp[uv_layer].uv = uv

    bot_c = bm_body.verts.new((0.0, 0.0, 0.84))
    bot_c[deform][0] = 1.0
    for iu in range(n_rad):
        iun = (iu + 1) % n_rad
        f = bm_body.faces.new((bot_c, rings[0][iun], rings[0][iu]))
        for lp in f.loops:
            lp[uv_layer].uv = (iu / n_rad, 0.0)

    top_c = bm_body.verts.new((0.0, 0.25, 4.48))
    top_c[deform][1] = 1.0
    for iu in range(n_rad):
        iun = (iu + 1) % n_rad
        f = bm_body.faces.new((rings[-1][iu], rings[-1][iun], top_c))
        for lp in f.loops:
            lp[uv_layer].uv = (iu / n_rad, 1.0)

    bmesh.ops.recalc_face_normals(bm_body, faces=list(bm_body.faces))
    body_obj = create_mesh_object("Surume_Mantle", bm_body, mat_mantle, smooth=True)
    body_obj.vertex_groups.new(name="Body_Lower")
    body_obj.vertex_groups.new(name="Mantle_Upper")
    bind_to_armature(body_obj, arm_obj)

    body_outline = build_skinned_outline_shell(body_obj, "Surume_Mantle_Outline", 0.044, mat_outline)
    mesh_objs: list[bpy.types.Object] = [body_obj, body_outline]

    # ---------------- 3. Side Flared Tubular Siphon ----------------
    siphon_pts = catmull_rom_chain(
        [
            Vector((0.88, -0.24, 1.48)),
            Vector((1.16, -0.34, 1.56)),
            Vector((1.38, -0.42, 1.68)),
        ],
        samples_per_seg=4,
    )
    siphon_rads = [0.22, 0.19, 0.16, 0.15, 0.15, 0.17, 0.20, 0.23, 0.25]
    bm_sip = build_swept_tube_bmesh(siphon_pts, siphon_rads, radial_segs=14, cap_start=True, cap_end=True, round_tip=True)
    sip_obj = create_mesh_object("Surume_Siphon", bm_sip, mat_mantle, smooth=True)
    set_uniform_bone_weight(sip_obj, "Siphon", arm_obj)
    sip_out = build_skinned_outline_shell(sip_obj, "Surume_Siphon_Outline", 0.028, mat_outline)

    bm_bore = bmesh.new()
    add_uv_sphere_to_bmesh(bm_bore, Vector((1.38, -0.42, 1.68)), Vector((0.15, 0.15, 0.13)), 10, 8)
    bore_obj = create_mesh_object("Surume_SiphonBore", bm_bore, mat_beak, smooth=True)
    set_uniform_bone_weight(bore_obj, "Siphon", arm_obj)
    mesh_objs.extend([sip_obj, sip_out, bore_obj])

    # ---------------- 4. Angry Anime Brow Ridges, Golden Slit Eyes & Tucked Beak ----------------
    for side_idx, (sx, bname) in enumerate([(-1.0, "Brow_L"), (1.0, "Brow_R")]):
        brow_pts = [
            Vector((sx * 0.12, -1.04, 1.72)),
            Vector((sx * 0.34, -1.11, 1.84)),
            Vector((sx * 0.62, -1.01, 1.93)),
            Vector((sx * 0.80, -0.82, 1.86)),
        ]
        brow_c = catmull_rom_chain(brow_pts, samples_per_seg=3)
        brow_r = [0.10, 0.12, 0.135, 0.145, 0.145, 0.135, 0.12, 0.10, 0.08, 0.06]
        bm_brow = build_swept_tube_bmesh(brow_c, brow_r, radial_segs=10, round_tip=True)
        brow_obj = create_mesh_object(f"Surume_{bname}", bm_brow, mat_brow, smooth=True)
        set_uniform_bone_weight(brow_obj, bname, arm_obj)
        brow_out = build_skinned_outline_shell(brow_obj, f"Surume_{bname}_Outline", 0.026, mat_outline)
        mesh_objs.extend([brow_obj, brow_out])

        eye_center = Vector((sx * 0.46, -0.98, 1.56))
        bm_eye = bmesh.new()
        add_uv_sphere_to_bmesh(bm_eye, eye_center, Vector((0.23, 0.18, 0.24)), segs_u=16, segs_v=12, rot_euler=(0.0, 0.0, sx * -0.25))
        eye_obj = create_mesh_object(f"Surume_Eye_{side_idx}", bm_eye, mat_eye_gold, smooth=True)
        set_uniform_bone_weight(eye_obj, "Body_Lower", arm_obj)
        eye_rim = build_skinned_outline_shell(eye_obj, f"Surume_EyeOutline_{side_idx}", 0.024, mat_outline)
        mesh_objs.extend([eye_obj, eye_rim])

        bm_pup = bmesh.new()
        pupil_pos = Vector((sx * 0.50, -1.14, 1.56))
        add_uv_sphere_to_bmesh(bm_pup, pupil_pos, Vector((0.044, 0.048, 0.155)), segs_u=10, segs_v=8, rot_euler=(0.0, 0.0, sx * -0.25))
        pup_obj = create_mesh_object(f"Surume_Pupil_{side_idx}", bm_pup, mat_eye_pupil, smooth=True)
        set_uniform_bone_weight(pup_obj, "Body_Lower", arm_obj)
        mesh_objs.append(pup_obj)

        bm_gl = bmesh.new()
        add_uv_sphere_to_bmesh(bm_gl, Vector((sx * 0.43 - 0.05, -1.16, 1.65)), Vector((0.048, 0.032, 0.048)), 8, 6)
        add_uv_sphere_to_bmesh(bm_gl, Vector((sx * 0.54 + 0.03, -1.15, 1.48)), Vector((0.024, 0.024, 0.024)), 8, 6)
        gl_obj = create_mesh_object(f"Surume_Glint_{side_idx}", bm_gl, mat_eye_glint, smooth=True)
        set_uniform_bone_weight(gl_obj, "Body_Lower", arm_obj)
        mesh_objs.append(gl_obj)

    # Tucked dark beak mouth underneath chin collar (puckered lip + tucked curved beak)
    bm_lip = bmesh.new()
    add_uv_sphere_to_bmesh(bm_lip, Vector((0.0, -0.96, 1.15)), Vector((0.24, 0.15, 0.12)), 14, 10, rot_euler=(-0.30, 0.0, 0.0))
    lip_obj = create_mesh_object("Surume_MouthLip", bm_lip, mat_lip, smooth=True)
    set_uniform_bone_weight(lip_obj, "Body_Lower", arm_obj)

    bm_beak = bmesh.new()
    add_uv_sphere_to_bmesh(bm_beak, Vector((0.0, -1.03, 1.11)), Vector((0.12, 0.11, 0.09)), 10, 8, rot_euler=(0.40, 0.0, 0.0))
    add_uv_sphere_to_bmesh(bm_beak, Vector((0.0, -1.00, 1.05)), Vector((0.10, 0.09, 0.07)), 10, 8, rot_euler=(-0.25, 0.0, 0.0))
    beak_obj = create_mesh_object("Surume_Beak", bm_beak, mat_beak, smooth=True)
    set_uniform_bone_weight(beak_obj, "Body_Lower", arm_obj)
    mesh_objs.extend([lip_obj, beak_obj])

    # ---------------- 5. Build 8 Curved Skinned Tentacles + Suction Cup Rows ----------------
    bm_suckers_outer = bmesh.new()
    bm_suckers_inner = bmesh.new()
    sucker_deform_out = bm_suckers_outer.verts.layers.deform.verify()
    sucker_deform_in = bm_suckers_inner.verts.layers.deform.verify()

    all_tent_bone_names = [b for ch in tent_chains for b in ch]
    global_t_map = {bn: idx for idx, bn in enumerate(all_tent_bone_names)}

    for ti in range(8):
        pts = tent_curves[ti]
        rads = tent_radii_list[ti]
        chain = tent_chains[ti]
        local_map = {bn: idx for idx, bn in enumerate(chain)}

        bm_t = build_swept_tube_bmesh(
            pts,
            rads,
            radial_segs=12,
            ventral_ref=Vector((0.0, 0.0, -1.0)),
            cap_start=True,
            cap_end=True,
            round_tip=True,
            bone_chain=chain,
            group_map=local_map,
        )
        t_obj = create_mesh_object(f"Surume_Tentacle_{ti}", bm_t, mat_tent, smooth=True)
        for bn in chain:
            t_obj.vertex_groups.new(name=bn)
        bind_to_armature(t_obj, arm_obj)

        t_out = build_skinned_outline_shell(t_obj, f"Surume_TentacleOutline_{ti}", 0.025, mat_outline)
        mesh_objs.extend([t_obj, t_out])

        # Parallel-transported ventral direction along tentacle so suction cups never flip!
        n_pts = len(pts)
        prev_v_dir = None
        cup_dirs: list[Vector] = []
        for s_idx in range(n_pts):
            tang = (pts[min(n_pts - 1, s_idx + 1)] - pts[max(0, s_idx - 1)]).normalized()
            if prev_v_dir is None:
                vp = Vector((0.0, 0.0, -1.0)) - tang * Vector((0.0, 0.0, -1.0)).dot(tang)
                if vp.length < 1e-4:
                    vp = Vector((0.0, -1.0, 0.0)) - tang * Vector((0.0, -1.0, 0.0)).dot(tang)
            else:
                vp = prev_v_dir - tang * prev_v_dir.dot(tang)
            vd = vp.normalized()
            prev_v_dir = vd
            cup_dirs.append(vd)

        for s_idx in range(2, n_pts - 2, 2):
            s = s_idx / max(1, n_pts - 1)
            p = pts[s_idx]
            r = rads[s_idx]
            tang = (pts[min(n_pts - 1, s_idx + 1)] - pts[max(0, s_idx - 1)]).normalized()
            v_dir = cup_dirs[s_idx]
            side_dir = tang.cross(v_dir).normalized()

            scaled = s * (len(chain) - 1)
            i0 = min(len(chain) - 2, int(math.floor(scaled)))
            frac = scaled - i0
            w1 = frac * frac * (3.0 - 2.0 * frac)
            w0 = 1.0 - w1
            g0, g1 = global_t_map[chain[i0]], global_t_map[chain[i0 + 1]]

            for side_sign in (-1.0, 1.0):
                cup_pos = p + v_dir * (r * 0.90) + side_dir * (side_sign * r * 0.34)
                cup_r = max(0.032, r * 0.32)
                rot_q = v_dir.to_track_quat("Z", "Y").to_euler()
                verts_o = add_uv_sphere_to_bmesh(
                    bm_suckers_outer,
                    cup_pos,
                    Vector((cup_r, cup_r, cup_r * 0.55)),
                    segs_u=8,
                    segs_v=5,
                    rot_euler=(rot_q.x, rot_q.y, rot_q.z),
                )
                for vo in verts_o:
                    if w0 > 1e-4:
                        vo[sucker_deform_out][g0] = w0
                    if w1 > 1e-4:
                        vo[sucker_deform_out][g1] = w1

                verts_i = add_uv_sphere_to_bmesh(
                    bm_suckers_inner,
                    cup_pos + v_dir * (cup_r * 0.38),
                    Vector((cup_r * 0.56, cup_r * 0.56, cup_r * 0.25)),
                    segs_u=6,
                    segs_v=4,
                    rot_euler=(rot_q.x, rot_q.y, rot_q.z),
                )
                for vi in verts_i:
                    if w0 > 1e-4:
                        vi[sucker_deform_in][g0] = w0
                    if w1 > 1e-4:
                        vi[sucker_deform_in][g1] = w1

    bmesh.ops.recalc_face_normals(bm_suckers_outer, faces=list(bm_suckers_outer.faces))
    suck_out_obj = create_mesh_object("Surume_Suckers", bm_suckers_outer, mat_sucker, smooth=True)
    for bn in all_tent_bone_names:
        suck_out_obj.vertex_groups.new(name=bn)
    bind_to_armature(suck_out_obj, arm_obj)

    bmesh.ops.recalc_face_normals(bm_suckers_inner, faces=list(bm_suckers_inner.faces))
    suck_in_obj = create_mesh_object("Surume_SuckersInner", bm_suckers_inner, mat_sucker_in, smooth=True)
    for bn in all_tent_bone_names:
        suck_in_obj.vertex_groups.new(name=bn)
    bind_to_armature(suck_in_obj, arm_obj)

    mesh_objs.extend([suck_out_obj, suck_in_obj])

    # ---------------- 6. Ground Normalization (Z=0 bottom) ----------------
    snap_objects_to_ground(mesh_objs)

    # ---------------- 7. Looping Idle Animation (60 frames @ 24fps) ----------------
    bpy.context.scene.render.fps = 24
    act = bpy.data.actions.new("Idle")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    n_frames = 60
    for f in range(1, n_frames + 2):
        phase = math.tau * ((f - 1) / float(n_frames))
        pb_low = arm_obj.pose.bones["Body_Lower"]
        pb_low.location = Vector((0.0, 0.0, math.sin(phase) * 0.08))
        pb_low.rotation_euler = Euler((math.sin(phase) * 0.04, math.cos(phase) * 0.03, 0.0), "XYZ")
        pb_low.keyframe_insert(data_path="location", frame=f)
        pb_low.keyframe_insert(data_path="rotation_euler", frame=f)

        pb_up = arm_obj.pose.bones["Mantle_Upper"]
        sc = 1.0 + math.sin(phase - 0.5) * 0.045
        pb_up.scale = Vector((sc, sc, 1.0 - math.sin(phase - 0.5) * 0.03))
        pb_up.rotation_euler = Euler((math.cos(phase) * 0.05, 0.0, 0.0), "XYZ")
        pb_up.keyframe_insert(data_path="scale", frame=f)
        pb_up.keyframe_insert(data_path="rotation_euler", frame=f)

        for bn, sgn in (("Brow_L", -1.0), ("Brow_R", 1.0)):
            pb_b = arm_obj.pose.bones[bn]
            pb_b.rotation_euler = Euler((0.0, sgn * math.sin(phase * 2.0) * 0.05, 0.0), "XYZ")
            pb_b.keyframe_insert(data_path="rotation_euler", frame=f)

        pb_s = arm_obj.pose.bones["Siphon"]
        s_puff = 1.0 + math.sin(phase * 2.0) * 0.08
        pb_s.scale = Vector((s_puff, s_puff, 1.0))
        pb_s.keyframe_insert(data_path="scale", frame=f)

        for ti in range(8):
            t_ph = phase + ti * (math.tau / 8.0)
            pb0 = arm_obj.pose.bones[f"T{ti}_Base"]
            pb0.rotation_euler = Euler((math.sin(t_ph) * 0.08, math.cos(t_ph) * 0.06, 0.0), "XYZ")
            pb0.keyframe_insert(data_path="rotation_euler", frame=f)

            pb1 = arm_obj.pose.bones[f"T{ti}_Mid"]
            pb1.rotation_euler = Euler((math.sin(t_ph - 0.9) * 0.16, math.cos(t_ph - 0.9) * 0.12, 0.0), "XYZ")
            pb1.keyframe_insert(data_path="rotation_euler", frame=f)

            pb2 = arm_obj.pose.bones[f"T{ti}_Tip"]
            pb2.rotation_euler = Euler((math.sin(t_ph - 1.8) * 0.25, math.cos(t_ph - 1.8) * 0.18, 0.0), "XYZ")
            pb2.keyframe_insert(data_path="rotation_euler", frame=f)

    bpy.ops.object.mode_set(mode="OBJECT")
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = "Idle"
    strip = track.strips.new("Idle", 1, act)
    strip.action_frame_start = 1
    strip.action_frame_end = n_frames + 1
    arm_obj.animation_data.action = None

    size_kb = export_boss_glb(KRAKEN_GLB, arm_obj, mesh_objs)
    qa_stats = render_qa_views(
        KRAKEN_GLB,
        QA_DIR / "kraken_front.png",
        QA_DIR / "kraken_3q.png",
        bg_hex="#071a2f",
    )
    print(f"[Surume] Exported {KRAKEN_GLB.name}: {size_kb:.1f} KB | QA={qa_stats}", flush=True)


# ===========================================================================
# BOSS 2: CANON ONE PIECE SEA KING — LORD OF THE COAST (EPISODE 1)
# ===========================================================================
def generate_seaking_textures() -> tuple[bpy.types.Image, bpy.types.Image, bpy.types.Image]:
    """Generate 512x512 Sea King emerald-teal scaled skin + belly scutes, crimson-teal dorsal fin, and ocean foam."""
    size = 512
    yy, xx = np.mgrid[0:size, 0:size].astype(np.float32) / float(size)

    c_emerald = np.array(hex_srgb("#168a7a"), dtype=np.float32)
    c_dark = np.array(hex_srgb("#0b4d47"), dtype=np.float32)
    c_hi = np.array(hex_srgb("#22b8a3"), dtype=np.float32)
    c_belly = np.array(hex_srgb("#efe3a8"), dtype=np.float32)
    c_seam = np.array(hex_srgb("#b2a266"), dtype=np.float32)

    sx = xx * 26.0
    sy = yy * 38.0
    row_shift = 0.5 * (np.floor(sy) % 2.0)
    fx = (sx + row_shift) % 1.0 - 0.5
    fy = sy % 1.0 - 0.5
    sc_d = np.sqrt((fx * 1.4) ** 2 + (fy * 1.15) ** 2)
    sc_edge = np.clip((sc_d - 0.40) / 0.14, 0.0, 1.0)
    sc_hi = np.clip(1.0 - sc_d / 0.48, 0.0, 1.0)

    band = np.clip((np.sin(yy * math.tau * 9.0 + np.abs(xx - 0.5) * 4.5) - 0.25) / 0.35, 0.0, 1.0)
    dorsal_rgb = c_emerald[None, None, :] * (1.0 - 0.22 * sc_hi[..., None]) + c_hi * (0.22 * sc_hi[..., None])
    dorsal_rgb = dorsal_rgb * (1.0 - 0.45 * sc_edge[..., None]) + c_dark * (0.45 * sc_edge[..., None])
    dorsal_rgb = dorsal_rgb * (1.0 - 0.65 * band[..., None]) + c_dark * (0.65 * band[..., None])

    belly_d = np.abs(xx - 0.5)
    belly_mask = np.clip((0.22 - belly_d) / 0.035, 0.0, 1.0)
    plate_phase = (yy * 28.0) % 1.0
    plate_seam = np.exp(-((plate_phase - 0.5) / 0.09) ** 2)
    border_seam = np.exp(-((belly_d - 0.21) / 0.015) ** 2)
    belly_rgb = c_belly[None, None, :] * (1.0 - 0.65 * plate_seam[..., None]) + c_seam * (0.65 * plate_seam[..., None])

    body_rgb = dorsal_rgb * (1.0 - belly_mask[..., None]) + belly_rgb * belly_mask[..., None]
    body_rgb = body_rgb * (1.0 - 0.55 * border_seam[..., None]) + c_dark * (0.55 * border_seam[..., None])
    body_rgba = np.concatenate([np.clip(body_rgb, 0.0, 1.0), np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_body = make_packed_image("SeaKingBodyTex", body_rgba, "sRGB")

    # Vibrant Crimson-Teal Dorsal Crest & Cheek Gill Fin Webbing
    c_f_teal = np.array(hex_srgb("#0d5c55"), dtype=np.float32)
    c_f_crim = np.array(hex_srgb("#dc2626"), dtype=np.float32)
    c_f_amber = np.array(hex_srgb("#f97316"), dtype=np.float32)
    ray = 0.5 + 0.5 * np.sin(xx * math.tau * 12.0)
    t1 = np.clip(yy / 0.45, 0.0, 1.0)[..., None]
    t2 = np.clip((yy - 0.58) / 0.42, 0.0, 1.0)[..., None]
    fin_rgb = c_f_teal * (1.0 - t1) + c_f_crim * t1
    fin_rgb = fin_rgb * (1.0 - t2) + c_f_amber * t2
    fin_rgb = np.clip(fin_rgb * (0.86 + 0.18 * ray[..., None]), 0.0, 1.0)
    fin_rgba = np.concatenate([fin_rgb, np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_fin = make_packed_image("SeaKingFinTex", fin_rgba, "sRGB")

    # Ocean Foam Swirl Base Ring
    c_deep_sea = np.array(hex_srgb("#0369a1"), dtype=np.float32)
    c_aqua = np.array(hex_srgb("#0ea5e9"), dtype=np.float32)
    c_foam = np.array(hex_srgb("#f0f9ff"), dtype=np.float32)
    swirl = 0.5 + 0.5 * np.sin(xx * math.tau * 8.0 + yy * math.tau * 5.0)
    crest = np.clip((yy - 0.50) / 0.32 + (swirl - 0.5) * 0.45, 0.0, 1.0)[..., None]
    water_rgb = c_deep_sea * (1.0 - swirl[..., None]) + c_aqua * swirl[..., None]
    water_rgb = water_rgb * (1.0 - 0.85 * crest) + c_foam * (0.85 * crest)
    water_rgba = np.concatenate([np.clip(water_rgb, 0.0, 1.0), np.ones((size, size, 1), dtype=np.float32)], axis=-1)
    img_water = make_packed_image("SeaKingWaterTex", water_rgba, "sRGB")

    return img_body, img_fin, img_water


def build_sea_king_canon() -> None:
    reset_scene()
    img_body, img_fin, img_water = generate_seaking_textures()

    mat_body = make_anime_mat("SeaKingBody", albedo_tex=img_body, roughness=0.44)
    mat_head = make_anime_mat("SeaKingHead", "#168a7a", roughness=0.42)
    mat_dark_scale = make_anime_mat("SeaKingDarkScale", "#0b4d47", roughness=0.46)
    mat_fin_web = make_anime_mat(
        "SeaKingFinWeb", albedo_tex=img_fin, roughness=0.62, alpha=0.88, backface_culling=False, specular=0.10
    )
    mat_fin_spine = make_anime_mat("SeaKingFinSpine", "#0b4d47", roughness=0.42)
    mat_gill = make_anime_mat("SeaKingGillFin", albedo_tex=img_fin, roughness=0.45, backface_culling=False, specular=0.14)
    mat_gullet = make_anime_mat("SeaKingGullet", "#be123c", roughness=0.35)
    mat_tongue = make_anime_mat("SeaKingTongue", "#fb7185", roughness=0.38)
    mat_tooth = make_anime_mat("SeaKingTooth", "#f8fafc", roughness=0.22)
    mat_eye = make_anime_mat("SeaKingEye", "#f59e0b", roughness=0.18, emissive_hex="#ef4444", emissive_strength=0.42)
    mat_pupil = make_anime_mat("SeaKingPupil", "#0b070e", roughness=0.10)
    mat_glint = make_anime_mat("SeaKingGlint", "#ffffff", roughness=0.05, emissive_hex="#ffffff", emissive_strength=0.9)
    mat_water = make_anime_mat("SeaKingWater", albedo_tex=img_water, roughness=0.32)
    mat_foam = make_anime_mat("SeaKingFoam", "#f0f9ff", roughness=0.40, emissive_hex="#bae6fd", emissive_strength=0.15)
    mat_outline = make_anime_mat("SeaKingOutline", "#061b18", roughness=1.0, backface_culling=True)

    # ---------------- 1. Armature ----------------
    arm_data = bpy.data.armatures.new("SeaKingArmature")
    arm_obj = bpy.data.objects.new("SeaKingArmature", arm_data)
    link_object(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    def add_bone(name: str, head: tuple[float, float, float], tail: tuple[float, float, float], parent_name: str | None = None):
        eb = arm_data.edit_bones.new(name)
        eb.head = Vector(head)
        eb.tail = Vector(tail)
        if parent_name:
            eb.parent = arm_data.edit_bones[parent_name]
        return eb

    add_bone("Root", (0.0, 0.0, 0.0), (0.0, 0.0, 0.4))
    add_bone("Spine_1", (0.0, 0.25, 0.25), (0.0, 0.62, 1.35), "Root")
    add_bone("Spine_2", (0.0, 0.62, 1.35), (0.0, -0.18, 2.55), "Spine_1")
    add_bone("Spine_3", (0.0, -0.18, 2.55), (0.0, -0.22, 3.55), "Spine_2")
    add_bone("Neck_1", (0.0, -0.22, 3.55), (0.0, -0.45, 4.28), "Spine_3")
    add_bone("Head", (0.0, -0.45, 4.28), (0.0, -1.45, 4.35), "Neck_1")
    add_bone("Jaw_Lower", (0.0, -0.62, 4.02), (0.0, -1.45, 3.68), "Head")
    add_bone("Gill_L", (-0.52, -0.42, 4.18), (-1.28, 0.05, 4.38), "Head")
    add_bone("Gill_R", (0.52, -0.42, 4.18), (1.28, 0.05, 4.38), "Head")
    add_bone("Tail_1", (0.0, 0.55, 0.32), (0.52, 1.38, 0.72), "Root")
    add_bone("Tail_2", (0.52, 1.38, 0.72), (0.18, 1.72, 1.28), "Tail_1")

    bpy.ops.object.mode_set(mode="OBJECT")
    mesh_objs: list[bpy.types.Object] = []

    # ---------------- 2. Towering S-Curved Sea-Serpent Torso & Coiled Tail ----------------
    spine_ctrl = [
        Vector((0.0, 0.20, 0.06)),
        Vector((0.0, 0.65, 0.85)),
        Vector((0.0, 0.52, 1.72)),
        Vector((0.0, -0.20, 2.55)),
        Vector((0.0, -0.32, 3.30)),
        Vector((0.0, -0.12, 3.92)),
        Vector((0.0, -0.45, 4.32)),
    ]
    spine_pts = catmull_rom_chain(spine_ctrl, samples_per_seg=6)
    n_sp = len(spine_pts)
    spine_rads = []
    for i in range(n_sp):
        t = i / max(1, n_sp - 1)
        r = 0.84 * (1.0 - 0.36 * t) + 0.06 * math.sin(t * math.pi)
        spine_rads.append(r)

    spine_chain = ["Spine_1", "Spine_2", "Spine_3", "Neck_1", "Head"]
    spine_gmap = {bn: idx for idx, bn in enumerate(spine_chain)}
    bm_torso = build_swept_tube_bmesh(
        spine_pts,
        spine_rads,
        radial_segs=22,
        ventral_ref=Vector((0.0, -1.0, 0.0)),
        aspect_xy=(0.88, 1.06),
        cap_start=False,
        cap_end=True,
        bone_chain=spine_chain,
        group_map=spine_gmap,
    )
    torso_obj = create_mesh_object("SeaKing_Torso", bm_torso, mat_body, smooth=True)
    for bn in spine_chain:
        torso_obj.vertex_groups.new(name=bn)
    bind_to_armature(torso_obj, arm_obj)
    torso_out = build_skinned_outline_shell(torso_obj, "SeaKing_TorsoOutline", 0.040, mat_outline)
    mesh_objs.extend([torso_obj, torso_out])

    tail_ctrl = [
        Vector((0.0, 0.45, 0.12)),
        Vector((0.48, 1.12, 0.46)),
        Vector((0.66, 1.56, 0.88)),
        Vector((0.28, 1.72, 1.24)),
        Vector((-0.05, 1.56, 1.38)),
    ]
    tail_pts = catmull_rom_chain(tail_ctrl, samples_per_seg=4)
    n_tp = len(tail_pts)
    tail_rads = [0.56 * (1.0 - t) ** 0.72 + 0.06 * t for t in (i / max(1, n_tp - 1) for i in range(n_tp))]
    tail_chain = ["Tail_1", "Tail_2"]
    tail_gmap = {bn: idx for idx, bn in enumerate(tail_chain)}
    bm_tail = build_swept_tube_bmesh(
        tail_pts,
        tail_rads,
        radial_segs=14,
        ventral_ref=Vector((0.0, -1.0, -0.3)),
        aspect_xy=(0.9, 1.05),
        cap_start=True,
        cap_end=True,
        round_tip=True,
        bone_chain=tail_chain,
        group_map=tail_gmap,
    )
    tail_obj = create_mesh_object("SeaKing_Tail", bm_tail, mat_body, smooth=True)
    for bn in tail_chain:
        tail_obj.vertex_groups.new(name=bn)
    bind_to_armature(tail_obj, arm_obj)
    tail_out = build_skinned_outline_shell(tail_obj, "SeaKing_TailOutline", 0.034, mat_outline)
    mesh_objs.extend([tail_obj, tail_out])

    # ---------------- 3. Dramatic Spiny Translucent Crimson-Teal Dorsal Crest Fin ----------------
    bm_spines = bmesh.new()
    bm_web = bmesh.new()
    sp_def = bm_spines.verts.layers.deform.verify()
    wb_def = bm_web.verts.layers.deform.verify()
    wb_uv = bm_web.loops.layers.uv.verify()

    spine_base_pts: list[Vector] = []
    spine_tip_pts: list[Vector] = []
    spine_weights: list[list[tuple[int, float]]] = []

    for i in range(3, n_sp, 2):
        p = spine_pts[i]
        tang = (spine_pts[min(n_sp - 1, i + 1)] - spine_pts[max(0, i - 1)]).normalized()
        v_proj = Vector((0.0, 1.0, 0.0)) - tang * Vector((0.0, 1.0, 0.0)).dot(tang)
        dorsal_dir = v_proj.normalized() if v_proj.length > 1e-4 else Vector((0.0, 1.0, 0.0))
        r = spine_rads[i] * 1.02
        base_pt = p + dorsal_dir * r
        s = i / max(1, n_sp - 1)
        fin_h = 0.56 + 0.44 * math.sin(s * math.pi * 0.85) + (0.22 if (i // 2) % 2 == 0 else -0.04)
        tip_pt = base_pt + dorsal_dir * fin_h + tang * 0.14
        spine_base_pts.append(base_pt)
        spine_tip_pts.append(tip_pt)

        scaled = s * (len(spine_chain) - 1)
        i0 = min(len(spine_chain) - 2, int(math.floor(scaled)))
        frac = scaled - i0
        w1 = frac * frac * (3.0 - 2.0 * frac)
        spine_weights.append([(i0, 1.0 - w1), (i0 + 1, w1)])

    # Add crown crest spikes extending onto top of head!
    head_idx = len(spine_chain) - 1
    for hx, hy, hz, thx, thy, thz in [
        (0.0, -0.58, 4.74, 0.0, -0.22, 5.42),
        (0.0, -0.92, 4.76, 0.0, -0.66, 5.28),
    ]:
        spine_base_pts.append(Vector((hx, hy, hz)))
        spine_tip_pts.append(Vector((thx, thy, thz)))
        spine_weights.append([(head_idx, 1.0)])

    for k in range(len(spine_base_pts)):
        bpt = spine_base_pts[k]
        tpt = spine_tip_pts[k]
        w_pair = spine_weights[k]
        d = (tpt - bpt).normalized()
        perp = d.cross(Vector((1.0, 0.0, 0.0))).normalized()
        side = Vector((1.0, 0.0, 0.0))
        rb = 0.046
        v0 = bm_spines.verts.new(bpt + perp * rb)
        v1 = bm_spines.verts.new(bpt + side * (rb * 0.65))
        v2 = bm_spines.verts.new(bpt - perp * rb)
        v3 = bm_spines.verts.new(bpt - side * (rb * 0.65))
        vt = bm_spines.verts.new(tpt)
        for v in (v0, v1, v2, v3, vt):
            for gi, gw in w_pair:
                if gw > 1e-4:
                    v[sp_def][gi] = gw
        bm_spines.faces.new((v0, v1, vt))
        bm_spines.faces.new((v1, v2, vt))
        bm_spines.faces.new((v2, v3, vt))
        bm_spines.faces.new((v3, v0, vt))

    for k in range(len(spine_base_pts) - 1):
        b0, b1 = spine_base_pts[k], spine_base_pts[k + 1]
        t0, t1 = spine_tip_pts[k], spine_tip_pts[k + 1]
        mid_b = (b0 + b1) * 0.5
        mid_t = (t0 + t1) * 0.5 * 0.86 + mid_b * 0.14
        vb0 = bm_web.verts.new(b0)
        vb1 = bm_web.verts.new(b1)
        vbm = bm_web.verts.new(mid_b)
        vt0 = bm_web.verts.new(t0)
        vt1 = bm_web.verts.new(t1)
        vtm = bm_web.verts.new(mid_t)
        for v, wp in ((vb0, spine_weights[k]), (vt0, spine_weights[k]), (vb1, spine_weights[k + 1]), (vt1, spine_weights[k + 1])):
            for gi, gw in wp:
                if gw > 1e-4:
                    v[wb_def][gi] = gw
        for v in (vbm, vtm):
            for wp in (spine_weights[k], spine_weights[k + 1]):
                for gi, gw in wp:
                    if gw > 1e-4:
                        v[wb_def][gi] = v[wb_def].get(gi, 0.0) + gw * 0.5
        u0 = k / max(1, len(spine_base_pts) - 1)
        u1 = (k + 1) / max(1, len(spine_base_pts) - 1)
        um = (u0 + u1) * 0.5
        f1 = bm_web.faces.new((vb0, vbm, vtm, vt0))
        for lp, uv in zip(f1.loops, [(u0, 0.0), (um, 0.0), (um, 1.0), (u0, 1.0)]):
            lp[wb_uv].uv = uv
        f2 = bm_web.faces.new((vbm, vb1, vt1, vtm))
        for lp, uv in zip(f2.loops, [(um, 0.0), (u1, 0.0), (u1, 1.0), (um, 1.0)]):
            lp[wb_uv].uv = uv

    bmesh.ops.recalc_face_normals(bm_spines, faces=list(bm_spines.faces))
    spines_obj = create_mesh_object("SeaKing_DorsalSpines", bm_spines, mat_fin_spine, smooth=False)
    for bn in spine_chain:
        spines_obj.vertex_groups.new(name=bn)
    bind_to_armature(spines_obj, arm_obj)

    bmesh.ops.recalc_face_normals(bm_web, faces=list(bm_web.faces))
    web_obj = create_mesh_object("SeaKing_DorsalWeb", bm_web, mat_fin_web, smooth=True)
    for bn in spine_chain:
        web_obj.vertex_groups.new(name=bn)
    bind_to_armature(web_obj, arm_obj)
    mesh_objs.extend([spines_obj, web_obj])

    # ---------------- 4. Iconic Canon Moray-Dragon Head + Wide-Open Fanged Jaw ----------------
    snout_pts = catmull_rom_chain(
        [
            Vector((0.0, -0.35, 4.36)),
            Vector((0.0, -0.82, 4.48)),
            Vector((0.0, -1.38, 4.44)),
            Vector((0.0, -1.78, 4.38)),
        ],
        samples_per_seg=4,
    )
    snout_rads = [0.64, 0.62, 0.58, 0.52, 0.46, 0.42, 0.39, 0.36, 0.33, 0.30, 0.27, 0.22, 0.16]
    bm_snout = build_swept_tube_bmesh(
        snout_pts,
        snout_rads[:len(snout_pts)],
        radial_segs=16,
        ventral_ref=Vector((0.0, 0.0, -1.0)),
        aspect_xy=(1.12, 0.72),
    )
    snout_obj = create_mesh_object("SeaKing_UpperSnout", bm_snout, mat_head, smooth=True)
    set_uniform_bone_weight(snout_obj, "Head", arm_obj)
    snout_out = build_skinned_outline_shell(snout_obj, "SeaKing_UpperSnoutOutline", 0.036, mat_outline)
    mesh_objs.extend([snout_obj, snout_out])

    bm_crest = bmesh.new()
    add_uv_sphere_to_bmesh(bm_crest, Vector((0.0, -1.58, 4.60)), Vector((0.14, 0.28, 0.15)), 10, 8, rot_euler=(0.25, 0.0, 0.0))
    for sx in (-1.0, 1.0):
        add_uv_sphere_to_bmesh(bm_crest, Vector((sx * 0.14, -1.66, 4.50)), Vector((0.065, 0.08, 0.065)), 8, 6)
    crest_obj = create_mesh_object("SeaKing_SnoutCrest", bm_crest, mat_dark_scale, smooth=True)
    set_uniform_bone_weight(crest_obj, "Head", arm_obj)
    mesh_objs.append(crest_obj)

    bm_eyes = bmesh.new()
    bm_pupils = bmesh.new()
    bm_glints = bmesh.new()
    for sx in (-1.0, 1.0):
        b_pts = catmull_rom_chain(
            [
                Vector((sx * 0.20, -1.26, 4.62)),
                Vector((sx * 0.44, -1.06, 4.72)),
                Vector((sx * 0.56, -0.78, 4.68)),
            ],
            samples_per_seg=3,
        )
        bm_b_one = build_swept_tube_bmesh(b_pts, [0.09, 0.11, 0.12, 0.12, 0.11, 0.09, 0.07], radial_segs=8, round_tip=True)
        brow_obj_side = create_mesh_object(f"SeaKing_Brow_{'L' if sx < 0 else 'R'}", bm_b_one, mat_dark_scale, smooth=True)
        set_uniform_bone_weight(brow_obj_side, "Head", arm_obj)
        brow_out = build_skinned_outline_shell(brow_obj_side, f"SeaKing_BrowOutline_{'L' if sx < 0 else 'R'}", 0.025, mat_outline)
        mesh_objs.extend([brow_obj_side, brow_out])

        eye_p = Vector((sx * 0.42, -1.04, 4.52))
        add_uv_sphere_to_bmesh(bm_eyes, eye_p, Vector((0.14, 0.16, 0.13)), 12, 8, rot_euler=(0.0, sx * -0.28, sx * -0.35))
        add_uv_sphere_to_bmesh(bm_pupils, eye_p + Vector((sx * 0.08, -0.09, 0.0)), Vector((0.04, 0.06, 0.11)), 8, 6)
        add_uv_sphere_to_bmesh(bm_glints, eye_p + Vector((sx * 0.10, -0.11, 0.05)), Vector((0.028, 0.028, 0.028)), 6, 5)

    eyes_obj = create_mesh_object("SeaKing_Eyes", bm_eyes, mat_eye, smooth=True)
    set_uniform_bone_weight(eyes_obj, "Head", arm_obj)
    pupils_obj = create_mesh_object("SeaKing_Pupils", bm_pupils, mat_pupil, smooth=True)
    set_uniform_bone_weight(pupils_obj, "Head", arm_obj)
    glints_obj = create_mesh_object("SeaKing_Glints", bm_glints, mat_glint, smooth=True)
    set_uniform_bone_weight(glints_obj, "Head", arm_obj)
    mesh_objs.extend([eyes_obj, pupils_obj, glints_obj])

    for sx in (-1.0, 1.0):
        barb_pts = catmull_rom_chain(
            [
                Vector((sx * 0.22, -1.62, 4.38)),
                Vector((sx * 0.54, -1.48, 4.46)),
                Vector((sx * 0.86, -1.10, 4.34)),
                Vector((sx * 1.02, -0.68, 4.08)),
            ],
            samples_per_seg=3,
        )
        bm_barb = build_swept_tube_bmesh(
            barb_pts,
            [0.055 - i * 0.0042 for i in range(len(barb_pts))],
            radial_segs=7,
            round_tip=True,
        )
        barb_obj = create_mesh_object(f"SeaKing_Barbel_{'L' if sx < 0 else 'R'}", bm_barb, mat_dark_scale, smooth=True)
        set_uniform_bone_weight(barb_obj, "Head", arm_obj)
        barb_out = build_skinned_outline_shell(barb_obj, f"SeaKing_BarbelOutline_{'L' if sx < 0 else 'R'}", 0.018, mat_outline)
        mesh_objs.extend([barb_obj, barb_out])

    jaw_pts = catmull_rom_chain(
        [
            Vector((0.0, -0.52, 4.02)),
            Vector((0.0, -0.96, 3.82)),
            Vector((0.0, -1.42, 3.58)),
            Vector((0.0, -1.72, 3.44)),
        ],
        samples_per_seg=4,
    )
    jaw_rads = [0.54, 0.50, 0.45, 0.40, 0.36, 0.33, 0.30, 0.27, 0.24, 0.21, 0.18, 0.15, 0.12]
    bm_jaw = build_swept_tube_bmesh(
        jaw_pts,
        jaw_rads[:len(jaw_pts)],
        radial_segs=14,
        ventral_ref=Vector((0.0, 0.0, -1.0)),
        aspect_xy=(1.10, 0.65),
    )
    jaw_obj = create_mesh_object("SeaKing_LowerJaw", bm_jaw, mat_body, smooth=True)
    set_uniform_bone_weight(jaw_obj, "Jaw_Lower", arm_obj)
    jaw_out = build_skinned_outline_shell(jaw_obj, "SeaKing_LowerJawOutline", 0.032, mat_outline)
    mesh_objs.extend([jaw_obj, jaw_out])

    bm_gul = bmesh.new()
    add_uv_sphere_to_bmesh(bm_gul, Vector((0.0, -0.68, 4.18)), Vector((0.36, 0.34, 0.28)), 10, 8)
    gul_obj = create_mesh_object("SeaKing_Gullet", bm_gul, mat_gullet, smooth=True)
    set_uniform_bone_weight(gul_obj, "Head", arm_obj)

    tongue_pts = catmull_rom_chain(
        [
            Vector((0.0, -0.78, 4.02)),
            Vector((0.0, -1.16, 3.86)),
            Vector((0.0, -1.52, 3.74)),
        ],
        samples_per_seg=3,
    )
    bm_tongue = build_swept_tube_bmesh(tongue_pts, [0.22, 0.20, 0.18, 0.15, 0.12, 0.09, 0.05], radial_segs=10, aspect_xy=(1.2, 0.55))
    tongue_obj = create_mesh_object("SeaKing_Tongue", bm_tongue, mat_tongue, smooth=True)
    set_uniform_bone_weight(tongue_obj, "Jaw_Lower", arm_obj)
    mesh_objs.extend([gul_obj, tongue_obj])

    def add_tooth(bm_t: bmesh.types.BMesh, base: Vector, tip: Vector, r: float) -> None:
        d = (tip - base).normalized()
        up = Vector((0.0, 0.0, 1.0)) if abs(d.z) < 0.9 else Vector((1.0, 0.0, 0.0))
        ax1 = d.cross(up).normalized()
        ax2 = d.cross(ax1).normalized()
        ring = []
        for k in range(6):
            ang = k * math.tau / 6.0
            ring.append(bm_t.verts.new(base + (ax1 * math.cos(ang) + ax2 * math.sin(ang)) * r))
        vt = bm_t.verts.new(tip)
        for k in range(6):
            bm_t.faces.new((ring[k], ring[(k + 1) % 6], vt))

    bm_uteeth = bmesh.new()
    for sx in (-1.0, 1.0):
        u_specs = [
            (Vector((sx * 0.13, -1.70, 4.28)), Vector((sx * 0.14, -1.73, 4.00)), 0.052),
            (Vector((sx * 0.22, -1.54, 4.24)), Vector((sx * 0.24, -1.54, 4.04)), 0.036),
            (Vector((sx * 0.27, -1.36, 4.22)), Vector((sx * 0.29, -1.35, 4.02)), 0.036),
            (Vector((sx * 0.31, -1.16, 4.20)), Vector((sx * 0.33, -1.15, 4.00)), 0.038),
            (Vector((sx * 0.34, -0.96, 4.18)), Vector((sx * 0.35, -0.95, 4.00)), 0.035),
        ]
        for b, t, r in u_specs:
            add_tooth(bm_uteeth, b, t, r)
    bmesh.ops.recalc_face_normals(bm_uteeth, faces=list(bm_uteeth.faces))
    uteeth_obj = create_mesh_object("SeaKing_UpperTeeth", bm_uteeth, mat_tooth, smooth=True)
    set_uniform_bone_weight(uteeth_obj, "Head", arm_obj)
    mesh_objs.append(uteeth_obj)

    bm_lteeth = bmesh.new()
    for sx in (-1.0, 1.0):
        l_specs = [
            (Vector((sx * 0.11, -1.66, 3.52)), Vector((sx * 0.12, -1.74, 3.78)), 0.048),
            (Vector((sx * 0.20, -1.50, 3.60)), Vector((sx * 0.22, -1.56, 3.80)), 0.034),
            (Vector((sx * 0.25, -1.30, 3.68)), Vector((sx * 0.27, -1.35, 3.87)), 0.034),
            (Vector((sx * 0.29, -1.10, 3.76)), Vector((sx * 0.31, -1.14, 3.94)), 0.034),
            (Vector((sx * 0.32, -0.90, 3.84)), Vector((sx * 0.34, -0.93, 4.00)), 0.030),
        ]
        for b, t, r in l_specs:
            add_tooth(bm_lteeth, b, t, r)
    bmesh.ops.recalc_face_normals(bm_lteeth, faces=list(bm_lteeth.faces))
    lteeth_obj = create_mesh_object("SeaKing_LowerTeeth", bm_lteeth, mat_tooth, smooth=True)
    set_uniform_bone_weight(lteeth_obj, "Jaw_Lower", arm_obj)
    mesh_objs.append(lteeth_obj)

    # ---------------- 5. Flared Crimson-Orange Webbed Cheek Gill Fins ----------------
    for sx, bname in ((-1.0, "Gill_L"), (1.0, "Gill_R")):
        bm_gill = bmesh.new()
        g_uv = bm_gill.loops.layers.uv.verify()
        root_pt = Vector((sx * 0.50, -0.46, 4.20))
        tips = [
            Vector((sx * 1.15, -0.18, 4.86)),
            Vector((sx * 1.42, 0.05, 4.56)),
            Vector((sx * 1.46, 0.20, 4.18)),
            Vector((sx * 1.24, 0.24, 3.80)),
        ]
        for idx in range(len(tips) - 1):
            t0, t1 = tips[idx], tips[idx + 1]
            r0 = root_pt + (t0 - root_pt) * 0.12
            r1 = root_pt + (t1 - root_pt) * 0.12
            tm = (t0 + t1) * 0.5 * 0.88 + root_pt * 0.12
            v_r0 = bm_gill.verts.new(r0)
            v_r1 = bm_gill.verts.new(r1)
            v_t0 = bm_gill.verts.new(t0)
            v_tm = bm_gill.verts.new(tm)
            v_t1 = bm_gill.verts.new(t1)
            u0 = idx / 3.0
            u1 = (idx + 1) / 3.0
            um = (u0 + u1) * 0.5
            f1 = bm_gill.faces.new((v_r0, v_r1, v_tm, v_t0))
            for lp, uv in zip(f1.loops, [(u0, 0.0), (u1, 0.0), (um, 1.0), (u0, 1.0)]):
                lp[g_uv].uv = uv
            f2 = bm_gill.faces.new((v_r1, v_t1, v_tm))
            for lp, uv in zip(f2.loops, [(u1, 0.0), (u1, 1.0), (um, 1.0)]):
                lp[g_uv].uv = uv
        bmesh.ops.recalc_face_normals(bm_gill, faces=list(bm_gill.faces))
        gill_obj = create_mesh_object(f"SeaKing_{bname}", bm_gill, mat_gill, smooth=True)
        set_uniform_bone_weight(gill_obj, bname, arm_obj)
        mesh_objs.append(gill_obj)

        bm_rays = bmesh.new()
        for tpt in tips:
            ray_pts = [root_pt, root_pt.lerp(tpt, 0.5), tpt]
            bm_r = build_swept_tube_bmesh(ray_pts, [0.055, 0.040, 0.018], radial_segs=6)
            me_tmp = bpy.data.meshes.new("_tmp_ray")
            bm_r.to_mesh(me_tmp)
            bm_r.free()
            bm_rays.from_mesh(me_tmp)
            bpy.data.meshes.remove(me_tmp)
        ray_obj = create_mesh_object(f"SeaKing_{bname}_Rays", bm_rays, mat_fin_spine, smooth=True)
        set_uniform_bone_weight(ray_obj, bname, arm_obj)
        mesh_objs.append(ray_obj)

    # ---------------- 6. Dynamic Swirling Ocean-Foam Crest Base Ring ----------------
    bm_water = bmesh.new()
    w_uv = bm_water.loops.layers.uv.verify()
    n_wr = 36
    ring_inner = []
    ring_mid = []
    ring_outer = []
    for j in range(n_wr):
        ang = (j / n_wr) * math.tau
        ca, sa = math.cos(ang), math.sin(ang)
        wave = 0.12 * math.sin(ang * 6.0)
        ring_inner.append(bm_water.verts.new((ca * 0.72, sa * 0.85 + 0.35, 0.36 + wave)))
        ring_mid.append(bm_water.verts.new((ca * 1.36, sa * 1.52 + 0.35, 0.18 - wave * 0.4)))
        ring_outer.append(bm_water.verts.new((ca * 1.92, sa * 2.10 + 0.35, 0.02)))
    for j in range(n_wr):
        jn = (j + 1) % n_wr
        u0, u1 = j / n_wr, (j + 1) / n_wr
        f1 = bm_water.faces.new((ring_inner[j], ring_mid[j], ring_mid[jn], ring_inner[jn]))
        for lp, uv in zip(f1.loops, [(u0, 0.9), (u0, 0.45), (u1, 0.45), (u1, 0.9)]):
            lp[w_uv].uv = uv
        f2 = bm_water.faces.new((ring_mid[j], ring_outer[j], ring_outer[jn], ring_mid[jn]))
        for lp, uv in zip(f2.loops, [(u0, 0.45), (u0, 0.0), (u1, 0.0), (u1, 0.45)]):
            lp[w_uv].uv = uv
    bmesh.ops.recalc_face_normals(bm_water, faces=list(bm_water.faces))
    water_obj = create_mesh_object("SeaKing_OceanRing", bm_water, mat_water, smooth=True)
    set_uniform_bone_weight(water_obj, "Root", arm_obj)
    mesh_objs.append(water_obj)

    # Sculpted curved anime sea-foam wave crests (swept tapered arcs instead of round puffs!)
    bm_foam = bmesh.new()
    for k in range(8):
        ang0 = (k / 8.0) * math.tau + 0.15
        arc_pts = []
        arc_rads = []
        for step in range(6):
            s = step / 5.0
            a = ang0 + s * 0.55
            rad_xy = 0.88 + s * 0.58
            z_h = 0.30 + math.sin(s * math.pi) * 0.34 - s * 0.14
            arc_pts.append(Vector((math.cos(a) * rad_xy, math.sin(a) * rad_xy + 0.35, max(0.08, z_h))))
            arc_rads.append(0.14 * (1.0 - 0.72 * s) + 0.06 * math.sin(s * math.pi))
        bm_arc = build_swept_tube_bmesh(arc_pts, arc_rads, radial_segs=8, round_tip=True)
        me_tmp = bpy.data.meshes.new("_tmp_foam")
        bm_arc.to_mesh(me_tmp)
        bm_arc.free()
        bm_foam.from_mesh(me_tmp)
        bpy.data.meshes.remove(me_tmp)

    bmesh.ops.recalc_face_normals(bm_foam, faces=list(bm_foam.faces))
    foam_obj = create_mesh_object("SeaKing_FoamSplash", bm_foam, mat_foam, smooth=True)
    set_uniform_bone_weight(foam_obj, "Root", arm_obj)
    mat_foam_outline = make_anime_mat("SeaKingFoamOutline", "#0c4a6e", roughness=1.0, backface_culling=True)
    foam_out = build_skinned_outline_shell(foam_obj, "SeaKing_FoamOutline", 0.014, mat_foam_outline)
    mesh_objs.extend([foam_obj, foam_out])

    # ---------------- 7. Ground Normalization ----------------
    snap_objects_to_ground(mesh_objs)

    # ---------------- 8. Looping Idle Animation (60 frames @ 24fps) ----------------
    bpy.context.scene.render.fps = 24
    act = bpy.data.actions.new("Idle")
    arm_obj.animation_data_create()
    arm_obj.animation_data.action = act

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    for pb in arm_obj.pose.bones:
        pb.rotation_mode = "XYZ"

    n_frames = 60
    for f in range(1, n_frames + 2):
        phase = math.tau * ((f - 1) / float(n_frames))
        for bname, amp_z, amp_x, lag in [
            ("Spine_1", 0.07, 0.03, 0.0),
            ("Spine_2", 0.10, 0.05, 0.7),
            ("Spine_3", 0.11, 0.06, 1.4),
            ("Neck_1", 0.09, 0.07, 2.1),
            ("Head", 0.08, 0.05, 2.7),
        ]:
            pb = arm_obj.pose.bones[bname]
            pb.rotation_euler = Euler((math.sin(phase - lag) * amp_x, math.cos(phase - lag) * amp_z, 0.0), "XYZ")
            pb.keyframe_insert(data_path="rotation_euler", frame=f)

        pb_jaw = arm_obj.pose.bones["Jaw_Lower"]
        pb_jaw.rotation_euler = Euler((math.sin(phase * 2.0) * 0.12, 0.0, 0.0), "XYZ")
        pb_jaw.keyframe_insert(data_path="rotation_euler", frame=f)

        for bname, sgn in (("Gill_L", -1.0), ("Gill_R", 1.0)):
            pb_g = arm_obj.pose.bones[bname]
            pb_g.rotation_euler = Euler((0.0, 0.0, sgn * math.sin(phase * 2.0 - 0.5) * 0.14), "XYZ")
            pb_g.keyframe_insert(data_path="rotation_euler", frame=f)

        for bname, lag in (("Tail_1", 0.4), ("Tail_2", 1.2)):
            pb_t = arm_obj.pose.bones[bname]
            pb_t.rotation_euler = Euler((math.sin(phase - lag) * 0.09, math.cos(phase - lag) * 0.12, 0.0), "XYZ")
            pb_t.keyframe_insert(data_path="rotation_euler", frame=f)

    bpy.ops.object.mode_set(mode="OBJECT")
    track = arm_obj.animation_data.nla_tracks.new()
    track.name = "Idle"
    strip = track.strips.new("Idle", 1, act)
    strip.action_frame_start = 1
    strip.action_frame_end = n_frames + 1
    arm_obj.animation_data.action = None

    size_kb = export_boss_glb(SEAKING_GLB, arm_obj, mesh_objs)
    qa_stats = render_qa_views(
        SEAKING_GLB,
        QA_DIR / "seaking_front.png",
        QA_DIR / "seaking_3q.png",
        bg_hex="#071a2f",
    )
    print(f"[LordOfCoast] Exported {SEAKING_GLB.name}: {size_kb:.1f} KB | QA={qa_stats}", flush=True)


def main() -> None:
    build_kraken_surume()
    build_sea_king_canon()


if __name__ == "__main__":
    main()
