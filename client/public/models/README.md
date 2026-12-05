# Hero 3D Models — Asset Prep Guide

If you generate GLB models from the reference images using an image-to-3D tool, place them in this folder:
- `public/models/crumpled-paper.glb` (closed state)
- `public/models/paper-sheet.glb` (open state)
- `public/models/pen.glb` (optional prop)

## Preparation Steps
1. Use the black-background PNGs as input, request an **untextured or neutral** model, and export GLB (target **20k to 50k triangles**, max 60k).
2. In Blender:
   - Delete any baked lighting or colour texture (especially any stock watermark or Lorem Ipsum).
   - Remove stray fragments.
   - Set the origin to the centre (`Object > Set Origin > Origin to Geometry`).
   - Apply scale (`Ctrl+A > Scale`), face the sheet toward `+Z`, and make the crumple roughly `1` unit tall.
3. Compress with gltf-transform:
   ```bash
   npx @gltf-transform/cli optimize in.glb out.glb --compress draco --texture-compress webp --texture-size 1024
   ```
4. Check licences: do not ship models or textures that contain a stock watermark or someone else's text.

> When these `.glb` files are absent, BriefLoop automatically uses the procedural Voronoi `PaperSheet` fallback with zero console errors.
