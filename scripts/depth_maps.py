"""Estimate a depth map for every interior photo so the cabin can be rebuilt in 3D.

Uses Depth Anything V2 Small (Apache-2.0), ONNX build from huggingface.co/onnx-community/depth-anything-v2-small
  pip install onnxruntime numpy pillow
  python scripts/depth_maps.py path/to/model.onnx

Writes public/cars/<model>/depth/<photo>.png  (white = near, black = far).
"""
import sys
from pathlib import Path
import numpy as np
import onnxruntime as ort
from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
MEAN, STD = np.array([0.485, 0.456, 0.406]), np.array([0.229, 0.224, 0.225])


def main(model_path):
    session = ort.InferenceSession(model_path, providers=["CPUExecutionProvider"])
    photos = sorted((ROOT / "public" / "cars").glob("*/int-*.webp"))
    for n, photo in enumerate(photos, 1):
        out = photo.parent / "depth" / (photo.stem + ".png")
        if out.exists():
            continue
        im = Image.open(photo).convert("RGB")
        w = 742  # multiple of 14, as the model expects
        h = max(14, round(w * im.height / im.width / 14) * 14)
        x = (np.asarray(im.resize((w, h), Image.BICUBIC), dtype=np.float32) / 255 - MEAN) / STD
        disparity = session.run(None, {"pixel_values": x.transpose(2, 0, 1)[None].astype(np.float32)})[0][0]
        lo, hi = np.percentile(disparity, [1, 99.5])
        d = np.clip((disparity - lo) / max(hi - lo, 1e-6), 0, 1)
        depth = Image.fromarray((d * 255).astype(np.uint8)).resize((512, round(512 * im.height / im.width)), Image.BICUBIC)
        out.parent.mkdir(exist_ok=True)
        depth.filter(ImageFilter.GaussianBlur(1.2)).save(out, optimize=True)
        print(f"{n}/{len(photos)} {photo.parent.name}/{photo.name}")


if __name__ == "__main__":
    main(sys.argv[1])
