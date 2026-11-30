# 3D models

Bundled 3D assets (GLB). Currently this is the customisable Siggi avatar. The
same model is used for the Siggi figures in the AR view and for the walking
Siggi on the map.

## What goes here

**`siggi.glb`**: a single "atlas" GLB. The base body and all accessory meshes
live in one file, in the same model space. The current file contains every
accessory node listed in the table below.

> The GLB is bundled statically via `require('@/assets/models/siggi.glb')`
> (`src/modules/siggi/appearance/siggi-model.tsx`); if the file is missing,
> bundling fails. The app renders primitive placeholders (sphere head,
> cylinder torso, cone hat, ring glasses) only when loading the model fails at
> runtime; while it is loading, the area stays empty. A new GLB can be dropped
> in without code changes: replace this file and check the node names against
> `src/data/siggi-cosmetics.ts`. New nodes need a matching `cosmeticItems`
> entry, otherwise they cannot be selected.

`metro.config.js` must list `glb` in `assetExts`, otherwise the `require` does
not resolve.

## Node naming convention (what the code expects)

The app shows and hides accessories by **node name** (hidden by default; the
exception is `hair`, whose `kind: 'default'` item owns the base hair tuft
`hairTuft`) and recolours the shirt through a **material slot**. For this to
work, the meshes in the GLB must be named as follows:

| Element           | Node / material name                       | Slot        |
|-------------------|--------------------------------------------|-------------|
| Torso (shirt)     | Material `shirt` (or `torso_shirt`)        | `shirt`     |
| Hat variant       | `acc_hat_<id>`                             | `hat`       |
| Glasses variant   | `acc_glasses_<id>`                         | `glasses`   |
| Horns variant     | `acc_horns_<id>`                           | `horns`     |
| Hair (default)    | `hairTuft` (base body)                     | `hair`      |
| Hair variant      | `acc_hair_<id>`                            | `hair`      |
| Scarf             | `acc_scarf`                                | `shoulders` |
| Cape              | `acc_cape`                                 | `shoulders` |

`<id>` is the name part of the item id in `src/data/siggi-cosmetics.ts`
(e.g. `acc_hat_top` for `hat-top`); the item's `nodeName` field is what
counts. All accessory nodes are **visible** in the GLB itself; the app decides
at runtime what is equipped. Every node with the `acc_` prefix or with a
`nodeName` from `cosmeticItems` stays hidden while its item is not equipped.

Other names the code relies on: the limb groups `legL`, `legR`, `armL`,
`armR`, `tail` (walk animation, `walk-cycle.ts`) and the base horns, which are
hidden as soon as a hat or alternative horns are worn (`BASE_HORN_NODES` in
`src/modules/siggi/appearance/cosmetics.ts`).

## Source and preparation

1. Model the base Siggi and the accessories and export them as **GLB** (not
   OBJ: GLB carries the scene graph, named nodes and embedded textures in one
   file).
2. The **Blender prep script** `tools/blender/prep-siggi.py` conforms node
   names and material slots and decimates the mesh if it exceeds the mobile
   polygon budget. It runs locally in Blender:
   `blender --background --python tools/blender/prep-siggi.py -- <input.glb>`.
3. Save the result here as `siggi.glb`.

Embedded textures are decoded by a custom GLTFLoader plugin
(`siggi-model.tsx`), because data-URI textures do not load in React Native
otherwise.
