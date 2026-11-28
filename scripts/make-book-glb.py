#!/usr/bin/env python3
"""
make-book-glb.py - turn 3 book images (front, spine, back) into a .glb model
for the shelf, in the same style as old-goriot.glb, guaranteed not to flicker.

Usage:
    python3 scripts/make-book-glb.py \
        --front  front.jpg \
        --spine  spine.jpg \
        --back   back.jpg  \
        --out    public/models/my-book.glb
    (or: npm run book-model -- --front ... --spine ... --back ... --out ...)

Optional:
    --edge-color "#161616"   colour of the top/bottom/right page edges
                             (default matches Old Goriot's dark edges)

Only the Python standard library is needed. Images must be JPEG or PNG
(the only formats every glTF viewer supports).

------------------------------------------------------------------------------
WHY BOOK MODELS FLICKER, AND HOW THIS SCRIPT PREVENTS IT
------------------------------------------------------------------------------
The shelf camera sits ~2200 units away. At that distance the GPU's depth
buffer cannot tell which of two surfaces is in front when they are almost in
the same place. If two faces are parallel, overlap on screen and are very
close together, they "z-fight": pixels from each surface win at random, and
the result shimmers whenever the book moves (e.g. on hover, which also
nudges the neighbouring books).

The old Troilus model flickered because it had a solid "pages" box whose
front, back and left faces sat 0.2% of the book's height behind the cover,
the back cover and the spine images, covering exactly the same area.

This script builds the book as a hollow box with exactly six faces:
    front cover, back cover, spine, top edge, bottom edge, right edge
Every face lies on its own plane; neighbouring faces only touch at their
edges. Nothing sits behind or on top of anything else, so there is nothing
to z-fight. The check_no_zfighting() function below verifies this for every
model before it is written, and the script refuses to save a model that
fails it.

Rules (if you ever edit this script or make a model by hand):
  1. Never put a solid box (pages block) behind the cover images.
  2. No two parallel faces may overlap closer than MIN_GAP (1% of height).
  3. Leave out clearcoat, normal maps and roughness maps; plain image
     materials like Old Goriot's are all the shelf needs.
------------------------------------------------------------------------------
"""
import argparse
import json
import struct
import sys

HEIGHT = 7.0          # model units; the app rescales every book to the shelf height anyway
MIN_GAP = HEIGHT * 0.01
MIN_THICKNESS = HEIGHT * 0.015


# ---------------------------------------------------------------- images ----
def image_info(path):
    """Return (bytes, mime, width, height) for a JPEG or PNG file."""
    data = open(path, "rb").read()
    if data[:8] == b"\x89PNG\r\n\x1a\n":
        w, h = struct.unpack(">II", data[16:24])
        return data, "image/png", w, h
    if data[:2] == b"\xff\xd8":
        i = 2
        while i < len(data):
            if data[i] != 0xFF:
                i += 1
                continue
            marker = data[i + 1]
            if marker in (0xD8, 0x01) or 0xD0 <= marker <= 0xD7:
                i += 2
                continue
            seg_len = struct.unpack(">H", data[i + 2:i + 4])[0]
            if 0xC0 <= marker <= 0xCF and marker not in (0xC4, 0xC8, 0xCC):
                h, w = struct.unpack(">HH", data[i + 5:i + 9])
                return data, "image/jpeg", w, h
            i += 2 + seg_len
        sys.exit(f"Could not read the size of JPEG {path}")
    sys.exit(f"{path} is not a JPEG or PNG. Convert it first (e.g. `sips -s format jpeg in.webp --out out.jpg`).")


# ---------------------------------------------------------- geometry --------
def quad(origin, u, v):
    """4 corners: origin, origin+u, origin+u+v, origin+v. Faces direction u x v."""
    o = origin
    return [
        tuple(o[i] for i in range(3)),
        tuple(o[i] + u[i] for i in range(3)),
        tuple(o[i] + u[i] + v[i] for i in range(3)),
        tuple(o[i] + v[i] for i in range(3)),
    ]


def build_faces(W, T):
    """
    Book layout (same as old-goriot.glb): cover faces +z, spine faces -x,
    bottom at y=0. Covers are W wide, H tall; the book is T thick.
    """
    H = HEIGHT
    hw = W / 2
    zf, zb = T / 2, -T / 2      # front and back cover planes
    return {
        #                origin           u (across)         v (up/along)
        "front_cover": quad((-hw, 0, zf), (W, 0, 0),         (0, H, 0)),
        "back_cover":  quad((hw, 0, zb),  (-W, 0, 0),        (0, H, 0)),
        "spine":       quad((-hw, 0, zb), (0, 0, T),         (0, H, 0)),
        "top_edge":    quad((-hw, H, zb), (0, 0, T),         (W, 0, 0)),
        "bottom_edge": quad((-hw, 0, zb), (W, 0, 0),         (0, 0, T)),
        "right_edge":  quad((hw, 0, zb),  (0, H, 0),         (0, 0, T)),
    }


def check_no_zfighting(faces):
    """Fail if any two parallel faces overlap on screen and are closer than MIN_GAP."""
    def plane(pts):
        for axis in range(3):
            if max(p[axis] for p in pts) - min(p[axis] for p in pts) < 1e-9:
                others = [a for a in range(3) if a != axis]
                rect = [(min(p[a] for p in pts), max(p[a] for p in pts)) for a in others]
                return axis, pts[0][axis], rect
        sys.exit("Internal error: face is not axis-aligned")

    planes = {name: plane(pts) for name, pts in faces.items()}
    names = list(planes)
    problems = []
    for i, a in enumerate(names):
        for b in names[i + 1:]:
            axa, ca, ra = planes[a]
            axb, cb, rb = planes[b]
            if axa != axb:
                continue  # perpendicular faces can't z-fight
            overlap = all(min(ra[k][1], rb[k][1]) - max(ra[k][0], rb[k][0]) > 1e-9 for k in range(2))
            if overlap and abs(ca - cb) < MIN_GAP:
                problems.append(f"{a} and {b} are only {abs(ca - cb):.5f} apart")
    if problems:
        sys.exit("Refusing to write a model that would flicker:\n  " + "\n  ".join(problems))


# ---------------------------------------------------------------- glTF ------
def write_glb(out_path, faces, images, edge_rgb):
    buf = bytearray()
    buffer_views, accessors = [], []

    def push(data):
        while len(buf) % 4:
            buf.append(0)
        buffer_views.append({"buffer": 0, "byteOffset": len(buf), "byteLength": len(data)})
        buf.extend(data)
        return len(buffer_views) - 1

    def accessor(values, typ, comp, fmt, **extra):
        flat = [x for v in values for x in (v if isinstance(v, tuple) else (v,))]
        n = len(values[0]) if isinstance(values[0], tuple) else 1
        a = {"bufferView": push(struct.pack("<" + fmt * len(flat), *flat)),
             "componentType": comp, "count": len(values), "type": typ, **extra}
        if comp == 5126 or typ == "SCALAR":
            col = lambda k: [v[k] if isinstance(v, tuple) else v for v in values]
            a["min"] = [min(col(k)) for k in range(n)]
            a["max"] = [max(col(k)) for k in range(n)]
        accessors.append(a)
        return len(accessors) - 1

    indices = accessor([0, 1, 2, 0, 2, 3], "SCALAR", 5125, "I")
    uvs = accessor([(0.0, 1.0), (1.0, 1.0), (1.0, 0.0), (0.0, 0.0)], "VEC2", 5126, "f")
    edge_color = accessor([(*edge_rgb, 255)] * 4, "VEC4", 5121, "B", normalized=True)

    gl_images = [{"bufferView": push(data), "mimeType": mime} for data, mime in images]

    material_for = {"front_cover": 0, "spine": 1, "back_cover": 2}
    meshes, nodes = [], []
    for name, pts in faces.items():
        pos = accessor(pts, "VEC3", 5126, "f")
        if name in material_for:
            prim = {"attributes": {"POSITION": pos, "TEXCOORD_0": uvs},
                    "indices": indices, "mode": 4, "material": material_for[name]}
        else:  # page edges: vertex colour, no material (exactly like Old Goriot)
            prim = {"attributes": {"POSITION": pos, "COLOR_0": edge_color},
                    "indices": indices, "mode": 4}
        meshes.append({"name": name, "primitives": [prim]})
        nodes.append({"name": name, "mesh": len(meshes) - 1})

    def material(tex):
        return {"pbrMetallicRoughness": {"baseColorTexture": {"index": tex},
                                         "roughnessFactor": 0.75, "metallicFactor": 0.02},
                "doubleSided": True}

    while len(buf) % 4:
        buf.append(0)
    gltf = {
        "asset": {"version": "2.0", "generator": "book-showcase make-book-glb.py"},
        "scene": 0,
        "scenes": [{"nodes": list(range(len(nodes)))}],
        "nodes": nodes,
        "meshes": meshes,
        "materials": [material(0), material(1), material(2)],
        "textures": [{"source": 0}, {"source": 1}, {"source": 2}],
        "images": gl_images,
        "accessors": accessors,
        "bufferViews": buffer_views,
        "buffers": [{"byteLength": len(buf)}],
    }
    js = json.dumps(gltf, separators=(",", ":")).encode()
    while len(js) % 4:
        js += b" "
    total = 12 + 8 + len(js) + 8 + len(buf)
    with open(out_path, "wb") as f:
        f.write(struct.pack("<III", 0x46546C67, 2, total))
        f.write(struct.pack("<II", len(js), 0x4E4F534A) + js)
        f.write(struct.pack("<II", len(buf), 0x004E4942) + buf)
    return total


# ---------------------------------------------------------------- main ------
def main():
    p = argparse.ArgumentParser(description="Make a flicker-free book .glb from front/spine/back images.")
    p.add_argument("--front", required=True, help="front cover image (JPEG/PNG)")
    p.add_argument("--spine", required=True, help="spine image, standing upright (JPEG/PNG)")
    p.add_argument("--back", required=True, help="back cover image (JPEG/PNG)")
    p.add_argument("--out", required=True, help="output .glb, e.g. public/models/my-book.glb")
    p.add_argument("--edge-color", default="#161616", help="page edge colour (default #161616)")
    args = p.parse_args()

    front = image_info(args.front)
    spine = image_info(args.spine)
    back = image_info(args.back)

    # Book proportions come from the images, so nothing gets stretched
    W = HEIGHT * front[2] / front[3]
    T = HEIGHT * spine[2] / spine[3]
    if spine[2] > spine[3]:
        sys.exit("The spine image is wider than it is tall. Rotate it so the spine stands upright.")
    if T < MIN_THICKNESS:
        print(f"Note: spine image is very thin; using minimum thickness {MIN_THICKNESS:.3f}.")
        T = MIN_THICKNESS
    if abs(front[2] / front[3] - back[2] / back[3]) > 0.02:
        print("Warning: front and back images have different shapes; the back will be stretched to fit.")
    if abs(spine[3] / front[3] - 1) > 0.1:
        print("Note: spine and front heights differ; that's fine as long as both show the full book height.")

    edge = args.edge_color.lstrip("#")
    edge_rgb = tuple(int(edge[i:i + 2], 16) for i in (0, 2, 4))

    faces = build_faces(W, T)
    check_no_zfighting(faces)
    size = write_glb(args.out, faces,
                     [(front[0], front[1]), (spine[0], spine[1]), (back[0], back[1])], edge_rgb)
    print(f"Wrote {args.out} ({size / 1024:.0f} KB) - {W:.2f} x {HEIGHT:.2f} x {T:.2f}, no-flicker check passed.")


if __name__ == "__main__":
    main()
