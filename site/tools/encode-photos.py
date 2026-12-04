"""Фото сайта: из увеличенных исходников (site/tools/upscale.swift, x4) в AVIF + WebP нужных ширин.

Запуск: python3 site/tools/encode-photos.py <папка с PNG вида slug--name.png>
Результат: site/shared/img/<slug>/<name>-<w>.avif|webp и манифест site/shared/img.json
AVIF q55 визуально не отличается от несжатого кадра; WebP — запасной формат для старых браузеров.
"""
import json
import sys
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

from PIL import Image, ImageFilter

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'shared' / 'img'
AVIF_WIDE = (480, 960, 1440, 1920, 2560)
WEBP_WIDE = (480, 960, 1440, 1920)
AVIF_TALL = (480, 960, 1440)
WEBP_TALL = (480, 960, 1440)
# Самые слабые исходники (кадры TM Tower из PDF 1024px и 720px): мягкая нерезкая маска поверх увеличения.
# Только усиливает контраст существующих краёв, ничего не добавляет.
SHARPEN = {'tm-tower/coast', 'tm-tower/terrace', 'tm-tower/tower-exterior'}


def encode(path):
    slug, name = path.stem.split('--')
    image = Image.open(path).convert('RGB')
    tall = image.height > image.width
    target = OUT / slug
    target.mkdir(parents=True, exist_ok=True)
    sizes = {}
    avif, webp = (AVIF_TALL, WEBP_TALL) if tall else (AVIF_WIDE, WEBP_WIDE)
    for width in sorted(set(avif) | set(webp)):
        height = round(image.height * width / image.width)
        frame = image.resize((width, height), Image.LANCZOS)
        if f'{slug}/{name}' in SHARPEN:
            frame = frame.filter(ImageFilter.UnsharpMask(radius=1.2, percent=70, threshold=2))
        if width in avif:
            frame.save(target / f'{name}-{width}.avif', 'AVIF', quality=55, speed=4)
        if width in webp:
            frame.save(target / f'{name}-{width}.webp', 'WEBP', quality=76, method=6)
        sizes[width] = height
    return f'{slug}/{name}', {'avif': list(avif), 'webp': list(webp), 'h': sizes}


def main():
    sources = sorted(Path(sys.argv[1]).glob('*--*.png'))
    if not sources:
        sys.exit('нет исходников slug--name.png')
    with ProcessPoolExecutor() as pool:
        manifest = dict(pool.map(encode, sources))
    (ROOT / 'shared' / 'img.json').write_text(json.dumps(dict(sorted(manifest.items())), indent=1))
    total = sum(f.stat().st_size for f in OUT.rglob('*') if f.is_file())
    print(f'{len(manifest)} фото, {total / 1048576:.1f} МБ всех вариантов')


if __name__ == '__main__':
    main()
