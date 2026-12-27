#!/usr/bin/env python3
"""Studio v5 Shared Blender 4.2 + PIL 2K + Cycles Viral Portrait Kit for Original-IP 3D Anime Heroes.

Distilled directly from the user-approved `build_kaelen_orig_v4.py` pipeline:
  - 100% preserves real sculpted 3D anime character meshes, 5-finger hands, weapons, creatures,
    armature joints, and embedded combat animation clips (NEVER replaces bodies with tube dolls!).
  - Surgically strips copyrighted One Piece props/motifs, transforms packed 2K->1K cel-shaded
    textures while preserving natural anime skin & sculpted cloth/muscle shading, and attaches
    bespoke rigged 3D Original-IP anime hair, crowns, visors, high collars, pauldrons, gauntlets,
    hagoromo aura ribbons, and `#141020` inverted-hull manga ink outlines.
  - Renders viral 3D Anime Key-Visual `512x640` portraits in Cycles from the re-imported `.glb`.
"""

from __future__ import annotations

import json
import math
import os
import subprocess
import tempfile
from typing import Callable

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector
from mathutils.bvhtree import BVHTree
from mathutils.kdtree import KDTree

ROOT_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
LAW_DONOR_GLB = (
    os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/heroes/law_surgeon.glb")
    if os.path.exists(os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/heroes/law_surgeon.glb"))
    else os.path.join(ROOT_DIR, "public/models/heroes/law_surgeon.glb")
)
LAW_U0, LAW_U1 = 0.0, 0.515
LAW_V0, LAW_V1 = 0.165, 0.508


# =============================================================================
# Math, Color & System Python PIL Subprocess Helpers
# =============================================================================

def clamp01(x: float) -> float:
    return max(0.0, min(1.0, float(x)))


def hex_srgb(h: str) -> tuple[float, float, float]:
    h = h.lstrip("#")
    return tuple(int(h[i : i + 2], 16) / 255.0 for i in (0, 2, 4))


def hex_rgb255(h: str) -> tuple[int, int, int]:
    h = h.lstrip("#")
    return (int(h[0:2], 16), int(h[2:4], 16), int(h[4:6], 16))


def srgb_to_linear(rgb: tuple[float, float, float]) -> tuple[float, float, float]:
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb)


def hex_lin(h: str, a: float = 1.0) -> tuple[float, float, float, float]:
    r, g, b = srgb_to_linear(hex_srgb(h))
    return (r, g, b, a)


def catmull_rom(pts: list[Vector], samples_per_seg: int = 4) -> list[Vector]:
    if len(pts) < 2:
        return [p.copy() for p in pts]
    ext = [pts[0] * 2.0 - pts[1]] + [p.copy() for p in pts] + [pts[-1] * 2.0 - pts[-2]]
    out: list[Vector] = []
    for i in range(1, len(ext) - 2):
        p0, p1, p2, p3 = ext[i - 1], ext[i], ext[i + 1], ext[i + 2]
        for s in range(samples_per_seg):
            t = s / float(samples_per_seg)
            t2, t3 = t * t, t * t * t
            q = 0.5 * (
                (2.0 * p1)
                + (-p0 + p2) * t
                + (2.0 * p0 - 5.0 * p1 + 4.0 * p2 - p3) * t2
                + (-p0 + 3.0 * p1 - 3.0 * p2 + p3) * t3
            )
            out.append(q)
    out.append(pts[-1].copy())
    return out


def run_pil(code: str) -> None:
    env = {k: v for k, v in os.environ.items() if not k.startswith("PYTHON")}
    proc = subprocess.run(["/usr/bin/python3", "-c", code], capture_output=True, text=True, env=env)
    if proc.returncode != 0:
        raise RuntimeError(f"PIL helper failed:\nSTDOUT:\n{proc.stdout}\nSTDERR:\n{proc.stderr}")
    if proc.stdout.strip():
        print(proc.stdout.strip())


def resolve_source_glb(filename: str, is_outfit: bool = False) -> str:
    if is_outfit:
        cands = [
            os.path.join(ROOT_DIR, "public/models/outfits", filename),
            os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/outfits", filename),
        ]
    else:
        # Prefer backup uncompressed where available EXCEPT for recently rebuilt heroes in public/models/heroes
        prefer_public = any(filename.startswith(p) for p in ("lucci_", "loki_", "roger_", "brook_pre_ts", "usopp_sogeking", "franky_general"))
        if prefer_public:
            cands = [
                os.path.join(ROOT_DIR, "public/models/heroes", filename),
                os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/heroes", filename),
                os.path.join(ROOT_DIR, "public/models/luffy-gear5", filename),
            ]
        else:
            cands = [
                os.path.join(ROOT_DIR, "assets_glb_uncompressed_backup/heroes", filename),
                os.path.join(ROOT_DIR, "public/models/heroes", filename),
                os.path.join(ROOT_DIR, "public/models/luffy-gear5", filename),
            ]
    for p in cands:
        if os.path.exists(p):
            return p
    raise FileNotFoundError(f"Missing source GLB for {filename} (outfit={is_outfit})")


# =============================================================================
# Materials, BMesh Primitives, Armature Skinning & Inverted-Hull Outlines
# =============================================================================

def load_packed_image(filepath: str, name: str) -> bpy.types.Image:
    img = bpy.data.images.load(filepath, check_existing=False)
    img.name = name
    img.colorspace_settings.name = "sRGB"
    img.pack()
    return img


def make_tex_mat(name: str, img_path: str, img_name: str, roughness: float = 0.88,
                 metallic: float = 0.0, specular: float = 0.08, double_sided: bool = False,
                 repeat: bool = False) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = not double_sided
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    tex = nt.nodes.new("ShaderNodeTexImage")
    tex.image = load_packed_image(img_path, img_name)
    tex.extension = "REPEAT" if repeat else "EXTEND"
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def make_solid_mat(name: str, hex_col: str, roughness: float = 0.74,
                   metallic: float = 0.0, specular: float = 0.14,
                   double_sided: bool = False, emission_hex: str | None = None,
                   emission_strength: float = 0.0, backface_culling: bool | None = None) -> bpy.types.Material:
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.use_backface_culling = (not double_sided) if backface_culling is None else backface_culling
    nt = mat.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = hex_lin(hex_col)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = specular
    if emission_hex and emission_strength > 0.0 and "Emission Color" in bsdf.inputs:
        bsdf.inputs["Emission Color"].default_value = hex_lin(emission_hex)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])
    return mat


def set_smooth(obj: bpy.types.Object) -> None:
    me = obj.data
    if len(me.polygons) > 0:
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        me.update()


def create_mesh_in_armature(name: str, bm: bmesh.types.BMesh, arm: bpy.types.Object,
                            mat: bpy.types.Material, smooth: bool = True,
                            recalc_normals: bool = True) -> bpy.types.Object:
    inv_arm = arm.matrix_world.inverted()
    for v in bm.verts:
        v.co = inv_arm @ v.co
    if recalc_normals and len(bm.faces) > 0:
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.parent = arm
    obj.matrix_parent_inverse = Matrix.Identity(4)
    obj.matrix_basis = Matrix.Identity(4)
    obj.data.materials.append(mat)
    mod = obj.modifiers.new("Armature", "ARMATURE")
    mod.object = arm
    if smooth:
        set_smooth(obj)
    bpy.context.view_layer.update()
    return obj


def assign_single_bone_weight(obj: bpy.types.Object, bone_name: str) -> None:
    obj.vertex_groups.clear()
    vg = obj.vertex_groups.new(name=bone_name)
    idxs = [v.index for v in obj.data.vertices]
    if idxs:
        vg.add(idxs, 1.0, "REPLACE")


def assign_analytic_weights(obj: bpy.types.Object, fn: Callable[[Vector, int], dict[str, float]]) -> None:
    bpy.context.view_layer.update()
    obj.vertex_groups.clear()
    vgs: dict[str, bpy.types.VertexGroup] = {}
    mw = obj.matrix_world
    for v in obj.data.vertices:
        wp = mw @ v.co
        wdict = fn(wp, v.index)
        tot = sum(wdict.values()) or 1.0
        for bn, w in wdict.items():
            if w <= 1e-4:
                continue
            g = vgs.get(bn)
            if g is None:
                g = obj.vertex_groups.new(name=bn)
                vgs[bn] = g
            g.add([v.index], w / tot, "REPLACE")


def transfer_weights_kdtree(target: bpy.types.Object, sources: list[bpy.types.Object],
                            k: int = 5, power: float = 2.0,
                            allowed_bones: set[str] | None = None,
                            fallback_bone: str | None = None) -> None:
    bpy.context.view_layer.update()
    pts: list[Vector] = []
    weights: list[list[tuple[str, float]]] = []
    first_bone = fallback_bone
    for s in sources:
        if s is None or s.type != "MESH":
            continue
        smw = s.matrix_world
        s_names = [g.name for g in s.vertex_groups]
        if first_bone is None and s_names:
            first_bone = s_names[0]
        for sv in s.data.vertices:
            w_entry = []
            for ge in sv.groups:
                if ge.group < len(s_names):
                    bn = s_names[ge.group]
                    if allowed_bones is None or bn in allowed_bones:
                        if ge.weight > 1e-3:
                            w_entry.append((bn, ge.weight))
            if w_entry:
                pts.append(smw @ sv.co)
                weights.append(w_entry)

    if not pts:
        if first_bone:
            assign_single_bone_weight(target, first_bone)
        return

    kd = KDTree(len(pts))
    for i, p in enumerate(pts):
        kd.insert(p, i)
    kd.balance()

    target.vertex_groups.clear()
    vg_map: dict[str, bpy.types.VertexGroup] = {}

    def get_vg(bn: str) -> bpy.types.VertexGroup:
        g = vg_map.get(bn)
        if g is None:
            g = target.vertex_groups.new(name=bn)
            vg_map[bn] = g
        return g

    tmw = target.matrix_world
    for tv in target.data.vertices:
        tw = tmw @ tv.co
        hits = kd.find_n(tw, k)
        acc: dict[str, float] = {}
        for _, idx, dist in hits:
            inv_d = 1.0 / (max(dist, 1e-4) ** power)
            for bn, w in weights[idx]:
                acc[bn] = acc.get(bn, 0.0) + w * inv_d
        if not acc:
            if first_bone:
                get_vg(first_bone).add([tv.index], 1.0, "REPLACE")
            continue
        top = sorted(acc.items(), key=lambda kv: -kv[1])[:4]
        tot = sum(w for _, w in top)
        for bn, w in top:
            get_vg(bn).add([tv.index], w / tot, "REPLACE")


def add_lofted_ribbon(bm: bmesh.types.BMesh, uv_layer, spine: list[Vector],
                      widths: list[float], depths: list[float],
                      normal_hint: Vector, n_sides: int = 8,
                      crescent: float = 0.34, cap_tip: bool = True) -> None:
    n = len(spine)
    rings: list[list[bmesh.types.BMVert]] = []
    prev_up = normal_hint.normalized() if normal_hint.length > 1e-5 else Vector((0, -1, 0))
    for i in range(n):
        tang = (spine[1] - spine[0]).normalized() if i == 0 else (
            (spine[-1] - spine[-2]).normalized() if i == n - 1 else (spine[i + 1] - spine[i - 1]).normalized()
        )
        out = prev_up - tang * prev_up.dot(tang)
        if out.length < 1e-4:
            out = Vector((0, -1, 0)) - tang * Vector((0, -1, 0)).dot(tang)
            if out.length < 1e-4:
                out = Vector((1, 0, 0)) - tang * Vector((1, 0, 0)).dot(tang)
        out.normalize()
        prev_up = out
        side = tang.cross(out).normalized()

        w, d = widths[i], depths[i]
        if i == n - 1 and cap_tip:
            rings.append([bm.verts.new(spine[i])])
            continue
        ring = []
        for s in range(n_sides):
            ang = 2.0 * math.pi * s / n_sides
            sx = math.cos(ang) * w
            sy = math.sin(ang) * d
            sy *= 1.22 if math.sin(ang) > 0 else (1.0 - crescent)
            ring.append(bm.verts.new(spine[i] + side * sx + out * sy))
        rings.append(ring)

    for i in range(n - 1):
        v0 = 1.0 - (i / float(n - 1))
        v1 = 1.0 - ((i + 1) / float(n - 1))
        r0, r1 = rings[i], rings[i + 1]
        if len(r1) == 1:
            tip = r1[0]
            for s in range(n_sides):
                sn = (s + 1) % n_sides
                try:
                    f = bm.faces.new((r0[s], r0[sn], tip))
                    if uv_layer is not None:
                        u0, u1 = s / float(n_sides), (s + 1) / float(n_sides)
                        f.loops[0][uv_layer].uv = (u0, v0)
                        f.loops[1][uv_layer].uv = (u1, v0)
                        f.loops[2][uv_layer].uv = (0.5 * (u0 + u1), v1)
                except ValueError:
                    pass
        else:
            for s in range(n_sides):
                sn = (s + 1) % n_sides
                try:
                    f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                    if uv_layer is not None:
                        u0, u1 = s / float(n_sides), (s + 1) / float(n_sides)
                        f.loops[0][uv_layer].uv = (u0, v0)
                        f.loops[1][uv_layer].uv = (u1, v0)
                        f.loops[2][uv_layer].uv = (u1, v1)
                        f.loops[3][uv_layer].uv = (u0, v1)
                except ValueError:
                    pass
    if len(rings[0]) >= 3:
        try:
            f = bm.faces.new(list(reversed(rings[0])))
            if uv_layer is not None:
                for lp in f.loops:
                    lp[uv_layer].uv = (0.5, 1.0)
        except ValueError:
            pass


def add_tube(bm: bmesh.types.BMesh, pts: list[Vector], radii: list[float],
             n_sides: int = 12, cap_ends: bool = True, closed: bool = False,
             rx_scale: float = 1.0, ry_scale: float = 1.0, uv_layer=None) -> None:
    n = len(pts)
    if n < 2:
        return
    rings = []
    ref = Vector((0, 0, 1))
    for i in range(n):
        if closed:
            t = (pts[(i + 1) % n] - pts[(i - 1) % n]).normalized()
        elif i == 0:
            t = (pts[1] - pts[0]).normalized()
        elif i == n - 1:
            t = (pts[-1] - pts[-2]).normalized()
        else:
            t = (pts[i + 1] - pts[i - 1]).normalized()
        if t.length < 1e-6:
            t = Vector((0, 1, 0))
        if abs(t.dot(ref)) > 0.94:
            ref = Vector((1, 0, 0))
        u = (ref - t * ref.dot(t)).normalized()
        v = t.cross(u).normalized()
        ref = u
        r = radii[i]
        ring = [
            bm.verts.new(pts[i] + u * (math.cos(a) * r * rx_scale) + v * (math.sin(a) * r * ry_scale))
            for a in (2.0 * math.pi * s / n_sides for s in range(n_sides))
        ]
        rings.append(ring)
    pairs = list(zip(rings, rings[1:] + [rings[0]])) if closed else list(zip(rings, rings[1:]))
    for idx, (r0, r1) in enumerate(pairs):
        for s in range(n_sides):
            sn = (s + 1) % n_sides
            try:
                f = bm.faces.new((r0[s], r0[sn], r1[sn], r1[s]))
                if uv_layer is not None:
                    v0, v1 = idx / float(max(1, len(pairs))), (idx + 1) / float(max(1, len(pairs)))
                    u0, u1 = s / float(n_sides), (s + 1) / float(n_sides)
                    f.loops[0][uv_layer].uv = (u0, v0)
                    f.loops[1][uv_layer].uv = (u1, v0)
                    f.loops[2][uv_layer].uv = (u1, v1)
                    f.loops[3][uv_layer].uv = (u0, v1)
            except ValueError:
                pass
    if cap_ends and not closed and len(rings) >= 2:
        try:
            bm.faces.new(list(reversed(rings[0])))
        except ValueError:
            pass
        try:
            bm.faces.new(rings[-1])
        except ValueError:
            pass


def add_ellipsoid(bm: bmesh.types.BMesh, center: Vector, radii: Vector,
                  rot_euler: tuple[float, float, float] = (0, 0, 0),
                  u_seg: int = 18, v_seg: int = 12, uv_layer=None) -> list[bmesh.types.BMVert]:
    mat = (
        Matrix.Translation(center)
        @ Euler(rot_euler, "XYZ").to_matrix().to_4x4()
        @ Matrix.Diagonal((radii.x, radii.y, radii.z, 1.0))
    )
    res = bmesh.ops.create_uvsphere(bm, u_segments=u_seg, v_segments=v_seg, radius=1.0, matrix=mat)
    verts = res["verts"]
    if uv_layer is not None:
        vset = set(verts)
        inv = mat.inverted()
        for f in bm.faces:
            if f.verts[0] in vset:
                for lp in f.loops:
                    lc = inv @ lp.vert.co
                    u = 0.5 + math.atan2(lc.x, -lc.y) / (2.0 * math.pi)
                    v = 0.5 + math.asin(max(-1.0, min(1.0, lc.z))) / math.pi
                    lp[uv_layer].uv = (u, v)
    return verts


def add_bevel_box_bm(bm: bmesh.types.BMesh, center: Vector, size: tuple[float, float, float],
                     bevel: float = 0.004, segs: int = 2, rot_euler: tuple[float, float, float] = (0, 0, 0)) -> None:
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0)
    sx, sy, sz = size
    for v in tmp.verts:
        v.co = Vector((v.co.x * sx, v.co.y * sy, v.co.z * sz))
    if bevel > 0:
        bmesh.ops.bevel(tmp, geom=list(tmp.edges), offset=min(bevel, min(size) * 0.42), segments=segs, affect="EDGES", clamp_overlap=True)
    rot_m = Euler(rot_euler, "XYZ").to_matrix().to_4x4()
    bmesh.ops.rotate(tmp, cent=Vector(), matrix=rot_m, verts=tmp.verts)
    bmesh.ops.translate(tmp, vec=center, verts=tmp.verts)
    vmap = {v.index: bm.verts.new(v.co) for v in tmp.verts}
    for f in tmp.faces:
        try:
            bm.faces.new([vmap[v.index] for v in f.verts])
        except ValueError:
            pass
    tmp.free()


def add_inverted_hull_outline(src_obj: bpy.types.Object, thickness_m: float,
                              outline_mat: bpy.types.Material,
                              arm: bpy.types.Object,
                              vert_filter=None,
                              max_polys: int = 34000) -> bpy.types.Object | None:
    if src_obj is None or src_obj.type != "MESH" or len(src_obj.data.polygons) == 0:
        return None
    if len(src_obj.data.polygons) > max_polys:
        return None

    bpy.context.view_layer.update()
    me_copy = src_obj.data.copy()
    me_copy.name = f"{src_obj.name}_Outline"
    out_obj = bpy.data.objects.new(me_copy.name, me_copy)
    bpy.context.scene.collection.objects.link(out_obj)
    out_obj.parent = src_obj.parent
    out_obj.matrix_parent_inverse = src_obj.matrix_parent_inverse.copy()
    out_obj.matrix_basis = src_obj.matrix_basis.copy()

    for vg in src_obj.vertex_groups:
        out_obj.vertex_groups.new(name=vg.name)
    s_vg_names = [vg.name for vg in src_obj.vertex_groups]
    for vi, v in enumerate(src_obj.data.vertices):
        for g in v.groups:
            if g.group < len(s_vg_names):
                out_obj.vertex_groups[s_vg_names[g.group]].add([vi], g.weight, "REPLACE")

    mw = src_obj.matrix_world
    inv_mw = mw.inverted()

    bm = bmesh.new()
    bm.from_mesh(me_copy)
    bm.verts.ensure_lookup_table()
    bm.faces.ensure_lookup_table()
    bm.normal_update()
    if vert_filter is not None:
        keep_v = {v.index for v in bm.verts if vert_filter(mw @ v.co, v)}
        del_faces = [f for f in bm.faces if any(v.index not in keep_v for v in f.verts)]
        if del_faces:
            bmesh.ops.delete(bm, geom=del_faces, context="FACES")
        loose = [v for v in bm.verts if not v.link_faces]
        if loose:
            bmesh.ops.delete(bm, geom=loose, context="VERTS")
        bm.verts.ensure_lookup_table()
    if len(bm.faces) == 0:
        bm.free()
        bpy.data.objects.remove(out_obj, do_unlink=True)
        return None
    bm.normal_update()

    pos_normals: dict[tuple[int, int, int], Vector] = {}
    for v in bm.verts:
        w = mw @ v.co
        key = (int(round(w.x * 2000)), int(round(w.y * 2000)), int(round(w.z * 2000)))
        wn = mw.to_3x3() @ v.normal
        if wn.length > 1e-8:
            wn.normalize()
        if key in pos_normals:
            pos_normals[key] += wn
        else:
            pos_normals[key] = wn.copy()
    for k in pos_normals:
        if pos_normals[k].length > 1e-8:
            pos_normals[k].normalize()

    for v in bm.verts:
        w = mw @ v.co
        key = (int(round(w.x * 2000)), int(round(w.y * 2000)), int(round(w.z * 2000)))
        v.co = inv_mw @ (w + pos_normals[key] * thickness_m)

    bmesh.ops.reverse_faces(bm, faces=list(bm.faces))
    bm.to_mesh(me_copy)
    bm.free()

    me_copy.materials.clear()
    me_copy.materials.append(outline_mat)
    set_smooth(out_obj)
    if arm is not None:
        mod = out_obj.modifiers.new("Armature", "ARMATURE")
        mod.object = arm
    return out_obj


# =============================================================================
# Rig Discovery & Landmark Measurement Across Any Armature Convention
# =============================================================================

def find_bone_name(arm: bpy.types.Object, patterns: list[str], fallback: str | None = None) -> str:
    bnames = [b.name for b in arm.data.bones]
    for pat in patterns:
        pl = pat.lower()
        for bn in bnames:
            if pl == bn.lower():
                return bn
        for bn in bnames:
            if pl in bn.lower():
                return bn
    if fallback and fallback in bnames:
        return fallback
    # Fallback: highest bone near centerline for head, or first bone
    best = max(arm.data.bones, key=lambda b: (arm.matrix_world @ b.head_local).z)
    return best.name


def discover_rig_landmarks(arm: bpy.types.Object) -> dict:
    bpy.context.view_layer.update()
    meshes = [o for o in bpy.data.objects if o.type == "MESH" and "outline" not in o.name.lower() and not o.name.startswith("Icosphere")]
    pts = [o.matrix_world @ v.co for o in meshes for v in o.data.vertices]
    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    H = max(0.25, mx.z - mn.z)
    cx = 0.5 * (mn.x + mx.x)

    head_bn = find_bone_name(arm, ["Head_Face", "Head", "mixamorig:Head", "Bip001_Head", "head_0", "neck"])
    neck_bn = find_bone_name(arm, ["Head_Neck", "Neck", "mixamorig:Neck", "Bip001_Neck", head_bn])
    chest_bn = find_bone_name(arm, ["Body_Chest", "Spine2", "UpperChest", "Chest", "Spine1", "Body_Belly", "Spine"])
    pelvis_bn = find_bone_name(arm, ["Body_Pelvis", "Hips", "Pelvis", "Root", chest_bn])

    head_p = arm.matrix_world @ arm.data.bones[head_bn].head_local
    neck_p = arm.matrix_world @ arm.data.bones[neck_bn].head_local
    chest_p = arm.matrix_world @ arm.data.bones[chest_bn].head_local
    pelvis_p = arm.matrix_world @ arm.data.bones[pelvis_bn].head_local

    # Measure upper head region vertices around `head_p`
    h_z0 = max(mn.z + H * 0.72, head_p.z - H * 0.06)
    h_pts = [p for p in pts if p.z >= h_z0 and abs(p.x - head_p.x) <= H * 0.16]
    if len(h_pts) < 12:
        h_pts = [p for p in pts if p.z >= mn.z + H * 0.78]
    h_mn = Vector((min(p.x for p in h_pts), min(p.y for p in h_pts), min(p.z for p in h_pts)))
    h_mx = Vector((max(p.x for p in h_pts), max(p.y for p in h_pts), max(p.z for p in h_pts)))

    return {
        "bbox_min": mn,
        "bbox_max": mx,
        "height": H,
        "cx": head_p.x if abs(head_p.x - cx) < H * 0.12 else cx,
        "head_bone": head_bn,
        "neck_bone": neck_bn,
        "chest_bone": chest_bn,
        "pelvis_bone": pelvis_bn,
        "head_pos": head_p,
        "neck_pos": neck_p,
        "chest_pos": chest_p,
        "pelvis_pos": pelvis_p,
        "head_min": h_mn,
        "head_max": h_mx,
        "meshes": meshes,
    }


# =============================================================================
# Studio 2K->1K Texture Restyler (Preserves Warm Anime Skin & Sculpted Shading!)
# =============================================================================

def paint_hair_gradient_texture(out_png: str, root_hex: str, tip_hex: str, halo_hex: str | None = None) -> str:
    r0, g0, b0 = hex_rgb255(root_hex)
    r1, g1, b1 = hex_rgb255(tip_hex)
    rh, gh, bh = hex_rgb255(halo_hex or tip_hex)
    run_pil(f"""
import math
import numpy as np
from PIL import Image

hw = 512
yy, xx = np.mgrid[0:hw, 0:hw].astype(np.float32) / hw
sw = 0.52*np.sin(xx*math.pi*18.0 + np.sin(yy*math.pi*3.0)*0.5) + 0.30*np.sin(xx*math.pi*36.0) + 0.18*np.cos(xx*math.pi*6.0)
sn = np.clip(sw * 0.5 + 0.5, 0.0, 1.0)
halo = np.exp(-((yy - 0.34 - 0.03*np.sin(xx*math.pi*6.0)) / 0.075) ** 2) * (0.45 + 0.55 * sn)
ao = 0.68 + 0.32 * (np.sin(xx * math.pi) ** 0.5)
tip_t = np.clip((yy - 0.56) / 0.40, 0.0, 1.0) ** 1.30

rr = (({r0} + sn*14.0)*(1.0 - halo*0.35) + {rh}*halo*0.42) * ao
gr = (({g0} + sn*14.0)*(1.0 - halo*0.35) + {gh}*halo*0.42) * ao
br = (({b0} + sn*16.0)*(1.0 - halo*0.35) + {bh}*halo*0.42) * ao

rt = np.clip({r1} + sn*28.0, 0, 255) * ao
gt = np.clip({g1} + sn*28.0, 0, 255) * ao
bt = np.clip({b1} + sn*28.0, 0, 255) * ao

hr = rr*(1.0 - tip_t) + rt*tip_t
hg = gr*(1.0 - tip_t) + gt*tip_t
hb = br*(1.0 - tip_t) + bt*tip_t
Image.fromarray(np.clip(np.stack([hr, hg, hb], axis=-1), 0, 255).astype(np.uint8), "RGB").save({out_png!r})
""")
    return out_png


def restyle_scene_textures(
    work_dir: str,
    prefix: str,
    primary_hex: str,
    secondary_hex: str,
    accent_hex: str,
    hair_hex: str | None = None,
    skin_tint_hex: str | None = None,
    preserve_skin: bool = True,
    erase_boxes_uv: list[tuple[float, float, float, float, str]] | None = None,
) -> int:
    """Repaint all packed textures in `bpy.data.images` at 2048->1024 with cel-shaded Original-IP palette.

    - Preserves natural warm human anime skin tones automatically (unless `preserve_skin=False`
      or `skin_tint_hex` is supplied for elemental/beast forms!).
    - Remaps saturated primary/secondary garment colors, dark fabrics, and accent trims while
      preserving 100% of sculpted anime fold shadows, muscles, eyes, and linework!
    - `erase_boxes_uv`: optional list of `(u0, v_pil_0, u1, v_pil_1, fill_hex)` boxes to erase
      specific back symbols/scars/kanji cleanly!
    """
    os.makedirs(work_dir, exist_ok=True)
    count = 0
    boxes_json = json.dumps(erase_boxes_uv or [])

    for idx, img in enumerate(list(bpy.data.images)):
        if img.size[0] <= 4 or img.size[1] <= 4:
            continue
        if "orig_" in img.name.lower():
            continue
        src_p = os.path.join(work_dir, f"{prefix}_src_{idx}.png")
        dst_p = os.path.join(work_dir, f"{prefix}_dst_{idx}.png")
        img.filepath_raw = src_p
        img.file_format = "PNG"
        try:
            img.save()
        except Exception:
            continue
        if not os.path.exists(src_p):
            continue

        run_pil(f"""
import json
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

im = Image.open({src_p!r}).convert("RGBA")
orig_w, orig_h = im.size
W = 1024 if max(orig_w, orig_h) <= 1024 else 1024
im_w = im.resize((2048, 2048), Image.LANCZOS)

boxes = json.loads({boxes_json!r})
if boxes:
    dr = ImageDraw.Draw(im_w)
    for x0, y0, x1, y1, fhex in boxes:
        fh = fhex.lstrip("#")
        fc = (int(fh[0:2], 16), int(fh[2:4], 16), int(fh[4:6], 16), 255)
        patch_m = Image.new("L", (2048, 2048), 0)
        ImageDraw.Draw(patch_m).rectangle([(int(x0*2048), int(y0*2048)), (int(x1*2048), int(y1*2048))], fill=255)
        patch_m = patch_m.filter(ImageFilter.GaussianBlur(10))
        im_w.paste(Image.new("RGBA", (2048, 2048), fc), (0, 0), patch_m)

arr = np.asarray(im_w, dtype=np.float32) / 255.0
rgb = arr[..., :3]
alpha = arr[..., 3:4]

cmax = rgb.max(axis=-1)
cmin = rgb.min(axis=-1)
delta = cmax - cmin
sat = np.where(cmax > 1e-4, delta / np.maximum(cmax, 1e-4), 0.0)
lum = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]

# Compute Hue in [0, 360)
hue = np.zeros_like(cmax)
m_r = (delta > 1e-4) & (cmax == rgb[..., 0])
m_g = (delta > 1e-4) & (cmax == rgb[..., 1]) & (~m_r)
m_b = (delta > 1e-4) & (~m_r) & (~m_g)
hue[m_r] = (60.0 * ((rgb[m_r, 1] - rgb[m_r, 2]) / delta[m_r])) % 360.0
hue[m_g] = 60.0 * (((rgb[m_g, 2] - rgb[m_g, 0]) / delta[m_g]) + 2.0)
hue[m_b] = 60.0 * (((rgb[m_b, 0] - rgb[m_b, 1]) / delta[m_b]) + 4.0)

# Natural anime skin detector (peach/ivory/tan warm hues 12..44 deg, moderate saturation, high-mid value)
is_skin = (
    (hue >= 11.0) & (hue <= 43.0)
    & (sat >= 0.13) & (sat <= 0.56)
    & (lum >= 0.42)
    & (rgb[..., 0] > rgb[..., 1] * 1.04)
    & (rgb[..., 1] > rgb[..., 2] * 1.03)
)
# Crisp dark ink lines & eye pupils/whites preserved cleanly!
is_ink = lum < 0.09
is_eye_white = (lum > 0.88) & (sat < 0.08)

def hex_v(h):
    h = h.lstrip("#")
    return np.array([int(h[0:2],16)/255.0, int(h[2:4],16)/255.0, int(h[4:6],16)/255.0], dtype=np.float32)

p_col = hex_v({primary_hex!r})
s_col = hex_v({secondary_hex!r})
a_col = hex_v({accent_hex!r})

out_rgb = rgb.copy()

# Divide non-skin garment/armor pixels into Primary (high-sat warm/dominant), Secondary (cool/dark/neutral), and Accent (yellow/gold/bright trim)
editable = (~is_ink) & (~is_eye_white)
if {preserve_skin!r}:
    editable = editable & (~is_skin)

# Gold / bright trim pixels -> Accent color
m_accent = editable & (sat > 0.35) & (hue >= 38.0) & (hue <= 72.0) & (lum > 0.38)
# Saturated main outfit islands -> Primary or Secondary split by hue band
m_sat = editable & (~m_accent) & (sat >= 0.22)
# Neutral / dark cloth / white coat islands -> Secondary (or tinted crisp coat)
m_neut = editable & (~m_accent) & (sat < 0.22)

def tint_region(base_rgb, mask, target_rgb, contrast=0.80, lift=0.0):
    if not np.any(mask):
        return
    reg_lum = lum[mask]
    ref = max(float(np.percentile(reg_lum, 58)), 0.16)
    sh = np.clip(reg_lum / ref, 0.36, 1.32)
    sh = 1.0 + (sh - 1.0) * contrast + lift
    mapped = np.clip(target_rgb[None, :] * sh[:, None], 0.0, 1.0)
    # Smooth blend by mask
    base_rgb[mask] = mapped

if np.any(m_sat):
    # Split saturated islands into two dominant hue clusters so 2-tone anime outfits stay richly two-toned!
    h_vals = hue[m_sat]
    med_h = float(np.median(h_vals))
    dist_h = np.minimum(np.abs(hue - med_h), 360.0 - np.abs(hue - med_h))
    m_prim = m_sat & (dist_h <= 55.0)
    m_sec_sat = m_sat & (dist_h > 55.0)
    tint_region(out_rgb, m_prim, p_col, contrast=0.82)
    tint_region(out_rgb, m_sec_sat, s_col, contrast=0.82)

if np.any(m_neut):
    # Keep bright white fabrics luminous-tinted and dark fabrics rich secondary-tinted
    m_light_n = m_neut & (lum >= 0.56)
    m_dark_n = m_neut & (lum < 0.56)
    light_target = np.clip(0.68 * np.ones(3, dtype=np.float32) + 0.32 * p_col, 0.0, 1.0)
    dark_target = np.clip(0.75 * s_col + 0.05 * np.ones(3, dtype=np.float32), 0.0, 1.0)
    tint_region(out_rgb, m_light_n, light_target, contrast=0.72)
    tint_region(out_rgb, m_dark_n, dark_target, contrast=0.78)

if np.any(m_accent):
    tint_region(out_rgb, m_accent, a_col, contrast=0.84)

if {skin_tint_hex!r} is not None:
    st_col = hex_v({skin_tint_hex!r})
    tint_region(out_rgb, is_skin, st_col, contrast=0.74)
elif {preserve_skin!r} and np.any(is_skin):
    # Subtle warm anime cel-skin polish
    out_rgb[is_skin] = np.clip(rgb[is_skin] * np.array([1.03, 1.01, 0.99], dtype=np.float32), 0.0, 1.0)

res = np.concatenate([out_rgb, alpha], axis=-1)
final_im = Image.fromarray((np.clip(res, 0.0, 1.0) * 255.0).astype(np.uint8), "RGBA").resize((1024, 1024), Image.LANCZOS)
final_im.save({dst_p!r})
""")
        new_img = load_packed_image(dst_p, f"orig_{prefix}_tex_{idx}")
        for mat in bpy.data.materials:
            if not mat.use_nodes:
                continue
            mat.name = f"Orig_{prefix}_Mat_{mat.name}"[:60]
            for nd in mat.node_tree.nodes:
                if nd.type == "TEX_IMAGE" and nd.image == img:
                    nd.image = new_img
                elif nd.type == "BSDF_PRINCIPLED":
                    nd.inputs["Roughness"].default_value = max(0.76, float(nd.inputs["Roughness"].default_value))
                    if "Specular IOR Level" in nd.inputs:
                        nd.inputs["Specular IOR Level"].default_value = min(0.12, float(nd.inputs["Specular IOR Level"].default_value))
        count += 1
    return count


# =============================================================================
# Bespoke 3D Original-IP Anime Headgear, Hair, Collar, Pauldron & Aura Modules
# =============================================================================

def attach_spiky_anime_crown_hair(
    arm: bpy.types.Object,
    lm: dict,
    hair_mat: bpy.types.Material,
    name: str = "Orig_AnimeHair",
    style: str = "tempest_spiky",
    scale_mul: float = 1.0,
) -> bpy.types.Object:
    """Attach 3D diamond-crescent anime hair spikes/locks weighted cleanly to `head_bone`."""
    bm = bmesh.new()
    uv = bm.loops.layers.uv.new("UVMap")
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    hw = max(0.08, (h_mx.x - h_mn.x) * 0.5) * scale_mul
    hd = max(0.08, (h_mx.y - h_mn.y) * 0.5) * scale_mul
    hh = max(0.10, (h_mx.z - h_mn.z)) * scale_mul
    cy = 0.5 * (h_mn.y + h_mx.y) + hd * 0.14
    top_z = h_mx.z - hh * 0.06

    def spike(ctrl: list[Vector], wr: float, wm: float, dm: float, out_d: Vector):
        pts = catmull_rom(ctrl, 4)
        n = len(pts)
        ws, ds = [], []
        for i in range(n):
            t = i / float(n - 1)
            wt = (wr + (wm - wr) * (t / 0.28)) if t < 0.28 else (wm * (1.0 - ((t - 0.28) / 0.72) ** 1.45))
            dt = dm * (0.76 + 0.24 * math.sin(t * math.pi)) * (1.0 - 0.88 * (t ** 1.9))
            ws.append(max(0.001, wt))
            ds.append(max(0.001, dt))
        add_lofted_ribbon(bm, uv, pts, ws, ds, out_d, n_sides=8, crescent=0.32, cap_tip=True)

    # Rear-upper crown base strictly behind eye plane so face is never occluded!
    dome_vs = add_ellipsoid(bm, Vector((cx, cy + hd * 0.18, top_z - hh * 0.14)), Vector((hw * 0.96, hd * 0.82, hh * 0.36)), u_seg=20, v_seg=12, uv_layer=uv)
    min_y_safe = h_mn.y + hd * 0.78
    for v in dome_vs:
        if v.co.z < top_z - hh * 0.18 and v.co.y < min_y_safe:
            v.co.y = min_y_safe

    n_crown = 11 if style != "long_mane" else 13
    for i in range(n_crown):
        frac = (i / float(n_crown - 1)) * 2.0 - 1.0
        ang = frac * math.radians(86)
        sx0 = cx + math.sin(ang) * hw * 0.62
        sy0 = cy + hd * 0.08 + abs(frac) * hd * 0.20
        if style == "solar_flames":
            lift = hh * (0.88 - 0.18 * abs(frac) + (0.14 if i % 2 == 0 else 0.0))
            back = hd * (0.55 + 0.25 * (1.0 - abs(frac)))
            flare = math.sin(ang) * hw * 0.95
            spike([
                Vector((sx0, sy0, top_z - hh * 0.10)),
                Vector((sx0 + flare * 0.45, sy0 + back * 0.35, top_z + lift * 0.55)),
                Vector((sx0 - flare * 0.12 + flare * 0.85, sy0 + back, top_z + lift)),
            ], hw * 0.26, hw * 0.34, hw * 0.19, Vector((math.sin(ang) * 0.7, 0.4, 0.6)))
        elif style == "long_mane":
            drop = hh * (1.35 + (0.20 if i % 2 == 0 else 0.0))
            flare = math.sin(ang) * hw * 1.15
            spike([
                Vector((sx0, sy0 + hd * 0.25, top_z - hh * 0.08)),
                Vector((sx0 + flare * 0.65, sy0 + hd * 0.95, top_z - drop * 0.35)),
                Vector((sx0 + flare * 1.05, sy0 + hd * 1.35, top_z - drop)),
            ], hw * 0.24, hw * 0.32, hw * 0.17, Vector((math.sin(ang) * 0.6, 0.8, 0.1)))
        else:
            lift = hh * (0.68 - 0.16 * abs(frac) + (0.12 if i % 2 == 0 else -0.04))
            flare = math.sin(ang) * hw * 1.10
            back = hd * (0.85 + 0.25 * (1.0 - abs(frac)))
            spike([
                Vector((sx0, sy0, top_z - hh * 0.10)),
                Vector((sx0 + flare * 0.55, sy0 + back * 0.48, top_z + lift * 0.62)),
                Vector((sx0 + flare, sy0 + back, top_z + lift)),
            ], hw * 0.24, hw * 0.32, hw * 0.18, Vector((math.sin(ang) * 0.75, 0.48, 0.50)))

    obj = create_mesh_in_armature(name, bm, arm, hair_mat, smooth=True)
    assign_single_bone_weight(obj, lm["head_bone"])
    return obj


def attach_headgear_crest_or_visor(
    arm: bpy.types.Object,
    lm: dict,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    dark_mat: bpy.types.Material,
    kind: str = "star_diadem",
    prefix: str = "Orig",
) -> list[bpy.types.Object]:
    """Attach sculpted 3D Original-IP crown/visor/horns/goggles to `head_bone`."""
    h_mn, h_mx = lm["head_min"], lm["head_max"]
    cx = 0.5 * (h_mn.x + h_mx.x)
    cy = 0.5 * (h_mn.y + h_mx.y)
    hw = max(0.085, (h_mx.x - h_mn.x) * 0.52)
    hd = max(0.085, (h_mx.y - h_mn.y) * 0.52)
    hh = max(0.12, h_mx.z - h_mn.z)
    brow_z = h_mn.z + hh * 0.66
    crown_z = h_mn.z + hh * 0.82
    created: list[bpy.types.Object] = []

    bm_g = bmesh.new()
    bm_glow = bmesh.new()
    bm_d = bmesh.new()

    if kind == "aero_goggles":
        ring = [Vector((cx + hw * 1.06 * math.sin(a), cy + hd * 1.04 * math.cos(a), crown_z)) for a in (math.radians(d) for d in range(0, 360, 15))]
        add_tube(bm_d, ring, [hw * 0.09] * len(ring), n_sides=10, closed=True, rx_scale=0.6, ry_scale=1.3)
        for s in (-1, 1):
            ang = s * math.radians(20)
            lc = Vector((cx + hw * 1.10 * math.sin(ang), cy - hd * 1.08 * math.cos(ang), crown_z + hh * 0.02))
            rr = [lc + Vector((hw * 0.34 * math.cos(2*math.pi*k/18), 0.0, hw * 0.25 * math.sin(2*math.pi*k/18))) for k in range(18)]
            add_tube(bm_g, rr, [hw * 0.055] * 18, n_sides=8, closed=True)
            add_ellipsoid(bm_glow, lc + Vector((0, -hw * 0.03, 0)), Vector((hw * 0.29, hw * 0.08, hw * 0.21)), u_seg=14, v_seg=10)
    elif kind == "cyber_visor":
        v_pts = [
            Vector((cx + hw * 1.08 * math.sin(a), cy - hd * 1.08 * math.cos(a), brow_z + hh * 0.03 * math.cos(a)))
            for a in (math.radians(d) for d in range(-72, 73, 12))
        ]
        add_tube(bm_glow, v_pts, [hw * 0.14] * len(v_pts), n_sides=10, cap_ends=True, rx_scale=0.35, ry_scale=1.35)
        add_tube(bm_g, [p + Vector((0, 0, hw * 0.13)) for p in v_pts], [hw * 0.045] * len(v_pts), n_sides=8, cap_ends=True)
    elif kind == "dragon_horns":
        # Crown circlet + twin swept-back sculpted runic dragon/jotun horns
        c_pts = [Vector((cx + hw * 1.04 * math.sin(a), cy - hd * 1.04 * math.cos(a), crown_z)) for a in (math.radians(d) for d in range(-110, 111, 14))]
        add_tube(bm_g, c_pts, [hw * 0.055] * len(c_pts), n_sides=8, cap_ends=True)
        add_ellipsoid(bm_glow, Vector((cx, cy - hd * 1.08, crown_z + hh * 0.03)), Vector((hw * 0.14, hw * 0.07, hh * 0.10)), u_seg=12, v_seg=8)
        for s in (-1, 1):
            h_spine = catmull_rom([
                Vector((cx + s * hw * 0.72, cy - hd * 0.45, crown_z + hh * 0.02)),
                Vector((cx + s * hw * 1.32, cy - hd * 0.10, crown_z + hh * 0.42)),
                Vector((cx + s * hw * 1.58, cy + hd * 0.45, crown_z + hh * 0.92)),
            ], 4)
            nh = len(h_spine)
            add_tube(bm_d, h_spine, [hw * 0.20 * (1.0 - 0.88 * (i / (nh - 1))) for i in range(nh)], n_sides=10, cap_ends=True)
            add_tube(bm_g, h_spine[: max(2, nh // 3)], [hw * 0.22 * (1.0 - 0.35 * (i / max(1, nh // 3))) for i in range(max(2, nh // 3))], n_sides=10, cap_ends=True)
    else:  # "star_diadem" royal crown circlet w/ winged side crests & glowing center star gem!
        c_pts = [Vector((cx + hw * 1.05 * math.sin(a), cy - hd * 1.05 * math.cos(a), crown_z + hh * 0.05 * math.cos(a * 1.5))) for a in (math.radians(d) for d in range(-120, 121, 12))]
        add_tube(bm_g, c_pts, [hw * 0.055] * len(c_pts), n_sides=8, cap_ends=True)
        # Center star spire
        spire = [Vector((cx, cy - hd * 1.08, crown_z - hh * 0.04)), Vector((cx, cy - hd * 1.12, crown_z + hh * 0.24))]
        add_tube(bm_g, spire, [hw * 0.10, hw * 0.015], n_sides=6, cap_ends=True)
        add_ellipsoid(bm_glow, Vector((cx, cy - hd * 1.12, crown_z + hh * 0.06)), Vector((hw * 0.12, hw * 0.06, hh * 0.09)), u_seg=12, v_seg=8)

    for nm_s, bm_s, mat_s in (
        (f"{prefix}_HeadGold", bm_g, gold_mat),
        (f"{prefix}_HeadGlow", bm_glow, glow_mat),
        (f"{prefix}_HeadDark", bm_d, dark_mat),
    ):
        if len(bm_s.faces) > 0:
            o = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
            assign_single_bone_weight(o, lm["head_bone"])
            created.append(o)
        else:
            bm_s.free()
    return created


def attach_sovereign_collar_and_halo(
    arm: bpy.types.Object,
    lm: dict,
    main_mat: bpy.types.Material,
    gold_mat: bpy.types.Material,
    glow_mat: bpy.types.Material,
    add_collar: bool = True,
    halo_kind: str = "thunder_ring",
    prefix: str = "Orig",
) -> list[bpy.types.Object]:
    """Attach 3D high sovereign storm collar & floating elemental back halo/ribbon to torso."""
    H = lm["height"]
    cx = lm["cx"]
    neck_p = lm["neck_pos"]
    chest_p = lm["chest_pos"]
    created: list[bpy.types.Object] = []

    if add_collar:
        bm_c = bmesh.new()
        bm_cg = bmesh.new()
        rx_b = H * 0.062
        ry_b = H * 0.056
        h_col = H * 0.068
        n_a, n_z = 22, 3
        a0, a1 = math.radians(-128), math.radians(128)
        grid = []
        top_r = []
        for iz in range(n_z + 1):
            tz = iz / float(n_z)
            row = []
            for ia in range(n_a + 1):
                ang = a0 + (a1 - a0) * (ia / float(n_a))
                bw = math.cos(ang) * 0.5 + 0.5
                fl = H * 0.018 * (tz ** 1.2)
                x = cx + (rx_b + fl) * math.sin(ang)
                y = neck_p.y + H * 0.006 + (ry_b + fl) * math.cos(ang)
                z = neck_p.z - H * 0.018 + (h_col * (0.75 + 0.35 * bw)) * tz
                row.append(bm_c.verts.new(Vector((x, y, z))))
                if iz == n_z:
                    top_r.append(Vector((x, y, z)))
            grid.append(row)
        for iz in range(n_z):
            for ia in range(n_a):
                bm_c.faces.new((grid[iz][ia], grid[iz][ia + 1], grid[iz + 1][ia + 1], grid[iz + 1][ia]))
        add_tube(bm_cg, top_r, [H * 0.0055] * len(top_r), n_sides=8, cap_ends=True)

        co = create_mesh_in_armature(f"{prefix}_StormCollar", bm_c, arm, main_mat, smooth=True)
        cg = create_mesh_in_armature(f"{prefix}_CollarGold", bm_cg, arm, gold_mat, smooth=True)
        for o in (co, cg):
            assign_single_bone_weight(o, lm["chest_bone"])
            created.append(o)

    if halo_kind in ("thunder_ring", "solar_ribbon", "star_crest"):
        bm_h = bmesh.new()
        bm_hg = bmesh.new()
        back_y = max(chest_p.y + H * 0.14, lm["bbox_max"].y * 0.55 + H * 0.06)
        hz = chest_p.z + H * 0.10
        hr = H * 0.20
        if halo_kind == "thunder_ring":
            ring_pts = [Vector((cx + hr * math.cos(2*math.pi*k/28), back_y, hz + hr * math.sin(2*math.pi*k/28))) for k in range(28)]
            add_tube(bm_h, ring_pts, [H * 0.009] * 28, n_sides=10, closed=True)
            for k in range(0, 28, 4):
                p = ring_pts[k]
                add_ellipsoid(bm_hg, p, Vector((H * 0.022, H * 0.016, H * 0.022)), u_seg=12, v_seg=8)
        elif halo_kind == "solar_ribbon":
            # Celestial hagoromo plasma ribbon arching gracefully over shoulders!
            rib_ctrl = [
                Vector((cx - hr * 0.85, chest_p.y - H * 0.02, chest_p.z - H * 0.04)),
                Vector((cx - hr * 1.12, back_y - H * 0.02, hz + hr * 0.18)),
                Vector((cx,             back_y + H * 0.03, hz + hr * 0.92)),
                Vector((cx + hr * 1.12, back_y - H * 0.02, hz + hr * 0.18)),
                Vector((cx + hr * 0.85, chest_p.y - H * 0.02, chest_p.z - H * 0.04)),
            ]
            sm = catmull_rom(rib_ctrl, 5)
            ns = len(sm)
            rads = [H * (0.014 + 0.016 * math.sin(math.pi * i / (ns - 1))) for i in range(ns)]
            add_tube(bm_hg, sm, rads, n_sides=12, cap_ends=True, rx_scale=1.45, ry_scale=0.55)
        else:  # "star_crest" 4-point astral sovereign emblem behind upper back!
            ring_pts = [Vector((cx + hr * 0.72 * math.cos(2*math.pi*k/24), back_y, hz + hr * 0.72 * math.sin(2*math.pi*k/24))) for k in range(24)]
            add_tube(bm_h, ring_pts, [H * 0.008] * 24, n_sides=8, closed=True)
            for a_deg in (0, 90, 180, 270):
                ar = math.radians(a_deg)
                p0 = Vector((cx + hr * 0.45 * math.cos(ar), back_y, hz + hr * 0.45 * math.sin(ar)))
                p1 = Vector((cx + hr * 0.98 * math.cos(ar), back_y, hz + hr * 0.98 * math.sin(ar)))
                add_tube(bm_hg, [p0, p1], [H * 0.016, H * 0.003], n_sides=6, cap_ends=True)

        for nm_s, bm_s, mat_s in (
            (f"{prefix}_BackHaloGold", bm_h, gold_mat),
            (f"{prefix}_BackHaloGlow", bm_hg, glow_mat),
        ):
            if len(bm_s.faces) > 0:
                ho = create_mesh_in_armature(nm_s, bm_s, arm, mat_s, smooth=True)
                assign_single_bone_weight(ho, lm["chest_bone"])
                created.append(ho)
            else:
                bm_s.free()

    return created


# =============================================================================
# GLB Export & Cycles Viral Anime Key-Visual Portrait Renderer (512x640 JPEG)
# =============================================================================

def export_rigged_glb(arm: bpy.types.Object, out_glb: str) -> int:
    bpy.ops.outliner.orphans_purge(do_local_ids=True, do_linked_ids=True, do_recursive=True)
    for img in bpy.data.images:
        if img.size[0] > 1024 or img.size[1] > 1024:
            s = 1024.0 / max(img.size[0], img.size[1])
            img.scale(max(1, int(round(img.size[0] * s))), max(1, int(round(img.size[1] * s))))
            img.pack()

    if arm is not None:
        idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), (bpy.data.actions[0] if bpy.data.actions else None))
        arm.data.pose_position = "POSE"
        if idle_act is not None:
            if not arm.animation_data:
                arm.animation_data_create()
            arm.animation_data.action = idle_act
            bpy.context.scene.frame_set(int(idle_act.frame_range[0]))
    for act in bpy.data.actions:
        act.use_fake_user = True
    bpy.context.view_layer.update()

    os.makedirs(os.path.dirname(os.path.abspath(out_glb)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_glb,
        export_format="GLB",
        use_selection=False,
        export_yup=True,
        export_apply=False,
        export_animations=True,
        export_skins=True,
        export_animation_mode="ACTIONS",
        export_nla_strips=False,
        export_image_format="WEBP",
        export_image_quality=90,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_draco_generic_quantization=12,
    )
    return os.path.getsize(out_glb)


def setup_cycles_inverted_hull_outlines() -> None:
    for obj in bpy.data.objects:
        if obj.type == "MESH" and "outline" in obj.name.lower():
            obj.visible_shadow = False
            obj.visible_diffuse = False
            obj.visible_glossy = False
            obj.visible_transmission = False

    for mat in bpy.data.materials:
        if "outline" not in mat.name.lower() or not mat.use_nodes:
            continue
        nt = mat.node_tree
        bsdf = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
        col = tuple(bsdf.inputs["Base Color"].default_value) if bsdf else hex_lin("#141020")
        nt.nodes.clear()
        out = nt.nodes.new("ShaderNodeOutputMaterial")
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        em = nt.nodes.new("ShaderNodeEmission")
        em.inputs["Color"].default_value = col
        em.inputs["Strength"].default_value = 1.0
        tr = nt.nodes.new("ShaderNodeBsdfTransparent")
        mix = nt.nodes.new("ShaderNodeMixShader")
        nt.links.new(geo.outputs["Backfacing"], mix.inputs["Fac"])
        nt.links.new(em.outputs["Emission"], mix.inputs[1])
        nt.links.new(tr.outputs["BSDF"], mix.inputs[2])
        nt.links.new(mix.outputs["Shader"], out.inputs["Surface"])


def render_viral_anime_portrait(
    glb_path: str,
    portrait_path: str,
    accent_hex: str = "#ef4444",
    secondary_hex: str = "#38bdf8",
    samples: int = 24,
    work_dir: str | None = None,
) -> None:
    """Render a charismatic 3D Anime Key-Visual 512x640 JPEG portrait in Cycles from `glb_path`."""
    wdir = work_dir or tempfile.mkdtemp(prefix="orig_port_")
    os.makedirs(wdir, exist_ok=True)
    os.makedirs(os.path.dirname(os.path.abspath(portrait_path)), exist_ok=True)

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=glb_path)
    for o in list(bpy.data.objects):
        if o.type == "MESH" and o.name.startswith("Icosphere"):
            bpy.data.objects.remove(o, do_unlink=True)

    setup_cycles_inverted_hull_outlines()

    sc = bpy.context.scene
    arm = next((o for o in bpy.data.objects if o.type == "ARMATURE"), None)
    if arm is not None and bpy.data.actions:
        idle_act = next((a for a in bpy.data.actions if "idle" in a.name.lower()), bpy.data.actions[0])
        if not arm.animation_data:
            arm.animation_data_create()
        arm.animation_data.action = idle_act
        sc.frame_set(int(0.5 * (idle_act.frame_range[0] + idle_act.frame_range[1])))
    bpy.context.view_layer.update()

    dg = bpy.context.evaluated_depsgraph_get()
    meshes = [o for o in sc.objects if o.type == "MESH" and "outline" not in o.name.lower()]
    pts: list[Vector] = []
    for o in meshes:
        ev = o.evaluated_get(dg)
        me = ev.to_mesh()
        mw = ev.matrix_world
        pts.extend(mw @ v.co for v in me.vertices)
        ev.to_mesh_clear()

    mn = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    mx = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    W_char = max(0.2, mx.x - mn.x)
    D_char = max(0.2, mx.y - mn.y)
    H_char = max(0.25, mx.z - mn.z)
    cx, cy = 0.5 * (mn.x + mx.x), 0.5 * (mn.y + mx.y)

    # Smart framing: detect dragons/quadrupeds (long depth/width relative to height) vs humanoid heroes!
    is_beast_wide = (D_char > H_char * 1.15) or (W_char > H_char * 1.25)
    if is_beast_wide:
        span = max(W_char, D_char, H_char)
        tgt = Vector((cx, cy, mn.z + H_char * 0.54))
        dist = span * 1.38
        loc = Vector((tgt.x - dist * 0.52, tgt.y - dist * 0.88, tgt.z + H_char * 0.14))
        lens = 48.0
    else:
        # Focus upper 52% heroic bust (head + hair/crown + shoulders + weapon!) with headroom above mx.z!
        upper_pts = [p for p in pts if p.z >= mn.z + H_char * 0.58]
        ux = sum(p.x for p in upper_pts) / len(upper_pts) if upper_pts else cx
        uy = sum(p.y for p in upper_pts) / len(upper_pts) if upper_pts else cy
        # Target sits ~22% below top of hair/crown so head, face, shoulders & chest emblem fill the 4:5 card!
        tgt = Vector((0.65 * ux + 0.35 * cx, 0.65 * uy + 0.35 * cy, mx.z - H_char * 0.23))
        bust_span = max(H_char * 0.56, min(W_char * 0.72, H_char * 0.85))
        dist = bust_span * 1.56
        loc = Vector((tgt.x - dist * 0.22, tgt.y - dist * 0.98, tgt.z + H_char * 0.015))
        lens = 56.0

    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 3
    sc.cycles.diffuse_bounces = 1
    sc.cycles.glossy_bounces = 1
    sc.cycles.transparent_max_bounces = 6
    sc.render.film_transparent = True
    sc.render.resolution_x = 768
    sc.render.resolution_y = 960
    sc.view_settings.view_transform = "Standard"
    sc.view_settings.look = "None"
    sc.view_settings.exposure = -0.20

    world = bpy.data.worlds.new("ViralStudio")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (0.20, 0.24, 0.34, 1.0)
    bg.inputs[1].default_value = 0.34
    sc.world = world

    ar, ag, ab = hex_srgb(accent_hex)
    sr, sg, sb = hex_srgb(secondary_hex)

    def add_light(nm: str, lpos: Vector, energy: float, sz: float, col: tuple[float, float, float]):
        ld = bpy.data.lights.new(nm, type="AREA")
        ld.energy = energy
        ld.size = sz
        ld.color = col
        lo = bpy.data.objects.new(nm, ld)
        sc.collection.objects.link(lo)
        lo.location = lpos
        lo.rotation_euler = (tgt - lpos).to_track_quat("-Z", "Y").to_euler()

    scale_e = max(0.8, (dist / 2.2) ** 2)
    add_light("Key",     tgt + Vector((-dist * 0.75, -dist * 1.15, H_char * 0.45)), 195.0 * scale_e, dist * 0.85, (1.00, 0.96, 0.91))
    add_light("Fill",    tgt + Vector(( dist * 0.95, -dist * 0.85, H_char * 0.12)),  92.0 * scale_e, dist * 1.05, (0.78 + 0.22 * sr, 0.86 + 0.14 * sg, 1.00))
    add_light("RimWarm", tgt + Vector(( dist * 0.65,  dist * 0.95, H_char * 0.42)), 210.0 * scale_e, dist * 0.65, (0.45 + 0.55 * ar, 0.40 + 0.60 * ag, 0.40 + 0.60 * ab))
    add_light("RimCool", tgt + Vector((-dist * 0.70,  dist * 0.85, H_char * 0.32)), 165.0 * scale_e, dist * 0.65, (0.45 + 0.55 * sr, 0.50 + 0.50 * sg, 0.55 + 0.45 * sb))

    cam_d = bpy.data.cameras.new("PortraitCam")
    cam_d.lens = lens
    cam = bpy.data.objects.new("PortraitCam", cam_d)
    sc.collection.objects.link(cam)
    sc.camera = cam
    cam.location = loc
    cam.rotation_euler = (tgt - loc).to_track_quat("-Z", "Y").to_euler()

    rgba_png = os.path.join(wdir, "portrait_fg.png")
    sc.render.filepath = rgba_png
    bpy.ops.render.render(write_still=True)

    ar255 = hex_rgb255(accent_hex)
    sr255 = hex_rgb255(secondary_hex)
    seed_val = sum(ord(c) for c in os.path.basename(portrait_path))

    run_pil(f"""
import math, os, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageEnhance

PW, PH = 768, 960
ar, ag, ab = {ar255[0]}, {ar255[1]}, {ar255[2]}
sr, sg, sb = {sr255[0]}, {sr255[1]}, {sr255[2]}

yy, xx = np.mgrid[0:PH, 0:PW].astype(np.float32)
nx = (xx - PW * 0.50) / (PW * 0.56)
ny = (yy - PH * 0.42) / (PH * 0.56)
dist = np.sqrt(nx*nx + ny*ny)
ang = np.arctan2(ny, nx)

# Deep rich midnight-cosmos base + elemental radial core glow
core = np.exp(-dist**1.45 * 1.35)
r_bg = 12.0 + (0.42 * ar + 0.18 * sr) * core
g_bg = 14.0 + (0.42 * ag + 0.18 * sg) * core
b_bg = 26.0 + (0.42 * ab + 0.24 * sb) * core

# Dynamic Shonen sunburst anime speed-rays
rays1 = (0.5 + 0.5 * np.sin(ang * 14.0 + 0.45)) ** 3.2
rays2 = (0.5 + 0.5 * np.cos(ang * 9.0 - 0.70)) ** 2.8
ray_mask = np.exp(-((dist - 0.48) / 0.58) ** 2) * (1.0 - np.exp(-(dist / 0.15) ** 2))
side_t = np.clip((nx + 0.35 - ny * 0.30) * 0.85, 0.0, 1.0)

r_bg += ray_mask * (rays1 * (ar * 0.55 * side_t + sr * 0.35 * (1.0 - side_t)) + rays2 * ar * 0.22)
g_bg += ray_mask * (rays1 * (ag * 0.55 * side_t + sg * 0.35 * (1.0 - side_t)) + rays2 * ag * 0.22)
b_bg += ray_mask * (rays1 * (ab * 0.55 * side_t + sb * 0.35 * (1.0 - side_t)) + rays2 * ab * 0.22)

bg_img = Image.fromarray(np.clip(np.stack([r_bg, g_bg, b_bg], axis=-1), 0, 255).astype(np.uint8), "RGB").convert("RGBA")

# Diagonal anime energy streaks & glowing elemental sparks
rng = random.Random({seed_val})
fx = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
fxd = ImageDraw.Draw(fx)
for _ in range(9):
    x0 = rng.randint(-80, PW + 80)
    y0 = rng.randint(60, PH - 40)
    dx = rng.randint(90, 210) * (1 if rng.random() < 0.5 else -1)
    dy = -abs(dx) * rng.uniform(0.75, 1.25)
    c_st = (ar, ag, ab, rng.randint(45, 95)) if rng.random() < 0.55 else (sr, sg, sb, rng.randint(45, 95))
    fxd.line([(x0, y0), (x0 + dx, y0 + dy)], fill=c_st, width=rng.randint(2, 5))
for _ in range(42):
    sx, sy = rng.randint(24, PW - 24), rng.randint(24, PH - 48)
    rad = rng.uniform(1.8, 5.2)
    al = rng.randint(95, 225)
    col = (min(255, ar + 45), min(255, ag + 45), min(255, ab + 45), al) if rng.random() < 0.58 else (min(255, sr + 45), min(255, sg + 45), min(255, sb + 45), al)
    fxd.ellipse([(sx - rad, sy - rad), (sx + rad, sy + rad)], fill=col)
bg_img = Image.alpha_composite(bg_img, fx.filter(ImageFilter.GaussianBlur(1.3)))

fg = Image.open({rgba_png!r}).convert("RGBA").resize((PW, PH), Image.LANCZOS)
# Smart auto-crop/re-center if character silhouette is slightly low or small in frame!
alpha_np = np.array(fg.split()[3])
ys, xs = np.where(alpha_np > 16)
if len(ys) > 100:
    y_min, y_max = int(ys.min()), int(ys.max())
    x_min, x_max = int(xs.min()), int(xs.max())
    # Ensure top of hair/crown sits comfortably around 4%..10% from top of card!
    if y_min > int(PH * 0.16) or y_min < int(PH * 0.01):
        shift_y = int(PH * 0.06) - y_min
        shift_x = int(PW * 0.50 - 0.5 * (x_min + x_max))
        shifted = Image.new("RGBA", (PW, PH), (0, 0, 0, 0))
        shifted.paste(fg, (max(-PW//4, min(PW//4, shift_x)), shift_y))
        fg = shifted

alpha_ch = fg.split()[3]
rim = Image.new("RGBA", (PW, PH), (min(255, int(ar*0.7 + sr*0.3 + 40)), min(255, int(ag*0.7 + sg*0.3 + 40)), min(255, int(ab*0.7 + sb*0.3 + 40)), 0))
rim.putalpha(alpha_ch.filter(ImageFilter.GaussianBlur(14)).point(lambda p: int(p * 0.46)))
bg_img = Image.alpha_composite(bg_img, rim)

fg_rgb = ImageEnhance.Contrast(fg.convert("RGB")).enhance(1.06)
fg_rgb = ImageEnhance.Color(fg_rgb).enhance(1.10)
fg_rgb = ImageEnhance.Sharpness(fg_rgb).enhance(1.14)
fg_pol = fg_rgb.convert("RGBA")
fg_pol.putalpha(alpha_ch)
bg_img = Image.alpha_composite(bg_img, fg_pol)

# Cinematic outer vignette + subtle lower card-title gradient
v_arr = np.array(bg_img.convert("RGB"), dtype=np.float32)
vig = 1.0 - np.clip((dist - 0.60) / 0.85, 0.0, 1.0) ** 1.8 * 0.40
bot = 1.0 - np.clip((yy / PH - 0.82) / 0.18, 0.0, 1.0) ** 1.5 * 0.36
v_arr *= (vig * bot)[:, :, None]

final_p = Image.fromarray(np.clip(v_arr, 0, 255).astype(np.uint8), "RGB").resize((512, 640), Image.LANCZOS)
final_p.save({portrait_path!r}, format="JPEG", quality=92, optimize=True)
""")


# =============================================================================
# Donor Sculpted V-Jaw Anime Head Extractor & Multi-Model QA Grid Helper
# =============================================================================

def extract_law_sculpted_head(work_dir: str) -> tuple[dict, str]:
    """Extract `law_surgeon` sculpted sharp V-jaw anime face topology (earrings removed)."""
    os.makedirs(work_dir, exist_ok=True)
    law_png = os.path.join(work_dir, "donor_law_src.png")

    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=LAW_DONOR_GLB)
    for o in bpy.data.objects:
        if o.type == "ARMATURE":
            o.data.pose_position = "REST"
    bpy.context.view_layer.update()

    img_l = next(i for i in bpy.data.images if i.size[0] > 0)
    img_l.filepath_raw = law_png
    img_l.file_format = "PNG"
    img_l.save()

    o10 = bpy.data.objects["Object_10"]
    mw = o10.matrix_world
    bm = bmesh.new()
    bm.from_mesh(o10.data)
    uv_layer = bm.loops.layers.uv.active

    del_faces = [f for f in bm.faces if any(lp[uv_layer].uv.x > 0.60 for lp in f.loops)]
    if del_faces:
        bmesh.ops.delete(bm, geom=del_faces, context="FACES")
    loose = [v for v in bm.verts if not v.link_faces]
    if loose:
        bmesh.ops.delete(bm, geom=loose, context="VERTS")

    bm.verts.ensure_lookup_table()
    verts_w = [mw @ v.co for v in bm.verts]
    faces, face_uvs = [], []
    for f in bm.faces:
        faces.append([v.index for v in f.verts])
        fuv = []
        for lp in f.loops:
            u, v = lp[uv_layer].uv.x, lp[uv_layer].uv.y
            fuv.append(((u - LAW_U0) / (LAW_U1 - LAW_U0), (v - LAW_V0) / (LAW_V1 - LAW_V0)))
        face_uvs.append(fuv)
    bm.free()

    mn = Vector((min(p.x for p in verts_w), min(p.y for p in verts_w), min(p.z for p in verts_w)))
    mx = Vector((max(p.x for p in verts_w), max(p.y for p in verts_w), max(p.z for p in verts_w)))
    return {"verts": verts_w, "faces": faces, "uvs": face_uvs, "min": mn, "max": mx}, law_png


def compose_portrait_qa_grid(portrait_paths: list[tuple[str, str]], out_grid_png: str, cols: int = 5) -> None:
    """Compose a contact sheet of rendered 512x640 portraits (`(label, path)`) for visual QA."""
    items_json = json.dumps(portrait_paths)
    run_pil(f"""
import json, math, os
from PIL import Image, ImageDraw

items = json.loads({items_json!r})
cols = max(1, {cols})
rows = max(1, math.ceil(len(items) / cols))
cw, ch = 256, 320
sheet = Image.new("RGB", (cols * (cw + 12) + 12, rows * (ch + 34) + 12), (14, 18, 28))
dr = ImageDraw.Draw(sheet)

for idx, (lbl, p) in enumerate(items):
    r, c = divmod(idx, cols)
    x0 = 12 + c * (cw + 12)
    y0 = 12 + r * (ch + 34)
    if os.path.exists(p):
        im = Image.open(p).convert("RGB").resize((cw, ch), Image.LANCZOS)
        sheet.paste(im, (x0, y0))
    dr.rectangle([(x0, y0 + ch), (x0 + cw, y0 + ch + 24)], fill=(20, 26, 40))
    dr.text((x0 + 6, y0 + ch + 6), lbl[:30], fill=(244, 247, 254))

os.makedirs(os.path.dirname(os.path.abspath({out_grid_png!r})), exist_ok=True)
sheet.save({out_grid_png!r})
print(f"[QA Grid] Saved {{len(items)}} portraits -> {out_grid_png!r}")
""")
