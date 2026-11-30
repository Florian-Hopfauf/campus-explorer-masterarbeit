# Renames nodes/materials of a raw Siggi export to the names the app expects,
# decimates above MAX_TRIS and writes assets/models/siggi.glb:
#   blender --background --python tools/blender/prep-siggi.py -- <input.glb>

import bpy
import os
import sys

MAX_TRIS = 40000

# Raw export name -> name the app matches on.
OBJECT_RENAMES = {
    "body": "siggi_body",
    # Accessories follow acc_<slot>_<id>, e.g.:
    # "HatCap": "acc_hat_cap",
    # "GlassesRound": "acc_glasses_round",
}
MATERIAL_RENAMES = {
    "shirt": "torso_shirt",
}


def repo_root():
    return os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))


def parse_input_path():
    argv = sys.argv
    if "--" not in argv:
        raise SystemExit("Usage: blender --background --python prep-siggi.py -- <input.glb>")
    after = argv[argv.index("--") + 1 :]
    if not after:
        raise SystemExit("No input file given after `--`.")
    return os.path.abspath(after[0])


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def total_tris():
    total = 0
    for obj in bpy.data.objects:
        if obj.type == "MESH":
            total += sum(len(p.vertices) - 2 for p in obj.data.polygons)
    return total


def main():
    input_path = parse_input_path()
    out_path = os.path.join(repo_root(), "assets", "models", "siggi.glb")

    clear_scene()
    bpy.ops.import_scene.gltf(filepath=input_path)

    for obj in bpy.data.objects:
        if obj.name in OBJECT_RENAMES:
            obj.name = OBJECT_RENAMES[obj.name]

    for mat in bpy.data.materials:
        if mat.name in MATERIAL_RENAMES:
            mat.name = MATERIAL_RENAMES[mat.name]

    tris = total_tris()
    if tris > MAX_TRIS:
        ratio = MAX_TRIS / float(tris)
        print("[prep-siggi] %d tris > budget %d; decimating to ~%.2f" % (tris, MAX_TRIS, ratio))
        for obj in bpy.data.objects:
            if obj.type == "MESH":
                mod = obj.modifiers.new(name="prep_decimate", type="DECIMATE")
                mod.ratio = ratio
                bpy.context.view_layer.objects.active = obj
                bpy.ops.object.modifier_apply(modifier=mod.name)
    else:
        print("[prep-siggi] %d tris within budget %d; no decimation" % (tris, MAX_TRIS))

    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB")
    print("[prep-siggi] exported %s" % out_path)


if __name__ == "__main__":
    main()
