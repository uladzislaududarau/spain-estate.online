"""Шапка окна «Все объекты»: размытая стена карточек из реальных фото и данных пяти объектов сайта.

Запуск из корня репозитория: python3 site/tools/make-all-objects-wall.py
Результат: site/shared/media/all-objects/wall-{600,1200}.webp
"""
import json
import random
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

ROOT = Path(__file__).resolve().parents[1]
MEDIA = ROOT / 'shared' / 'media'
FONTS = ROOT / 'shared' / 'fonts'
OUT = MEDIA / 'all-objects'

# Подписи берутся из site/shared/data.mjs (тип · город · площадь).
OBJECTS = {
    'nature-resort': ('Nature Resort', 'Апартаменты · Сан-Мигель · от 65 м²'),
    'horizon-ii': ('Horizon II Resort', 'Бунгало · Сан-Мигель · 65–86 м²'),
    'coronella-living': ('Coronella Living', 'Бунгало · Торревьеха · от 84 м²'),
    'villas-de-la-sal': ('Villas de la Sal', 'Вилла · Сан-Мигель · 107 м²'),
    'tm-tower': ('TM Tower', 'Апартаменты · Бенидорм · от 75 м²'),
}
INK = (17, 18, 15)
CARD = (27, 28, 24)
BONE = (239, 233, 222)
MUTE = (163, 157, 145)


def font(name, size, weight=None):
    pair = {}
    for subset in ('latin', 'cyrillic'):
        f = ImageFont.truetype(str(FONTS / f'{name}-{subset}-normal.woff2'), size)
        if weight:
            try:
                f.set_variation_by_axes([weight])
            except Exception:
                pass
        pair[subset] = f
    return pair


def text(draw, xy, value, fonts, fill):
    """Кириллица и латиница лежат в разных файлах шрифта: рисуем по кускам."""
    x, y = xy
    run, cyr = '', None
    def flush(run, is_cyr, x):
        if not run:
            return x
        f = fonts['cyrillic' if is_cyr else 'latin']
        draw.text((x, y), run, font=f, fill=fill)
        return x + draw.textlength(run, font=f)
    for ch in value:
        is_cyr = 0x0400 <= ord(ch) <= 0x04FF
        if cyr is None or is_cyr == cyr or ch == ' ':
            run += ch
            cyr = is_cyr if ch != ' ' else cyr
        else:
            x = flush(run, cyr, x)
            run, cyr = ch, is_cyr
    flush(run, cyr, x)


def cover(img, w, h, pos=(0.5, 0.5)):
    scale = max(w / img.width, h / img.height)
    img = img.resize((round(img.width * scale), round(img.height * scale)), Image.LANCZOS)
    left = round((img.width - w) * pos[0])
    top = round((img.height - h) * pos[1])
    return img.crop((left, top, left + w, top + h))


def main():
    sizes = json.loads((ROOT / 'shared' / 'media.json').read_text())
    photos = []
    for key, dims in sizes.items():
        slug = key.split('/')[0]
        width = max(map(int, dims))
        photos.append((slug, Image.open(MEDIA / f'{key}-{width}.webp').convert('RGB')))
    rng = random.Random(7)
    rng.shuffle(photos)

    title_font = font('sofia-sans-extra-condensed', 30, 700)
    meta_font = font('golos-text', 15)
    cw, ch, gap = 300, 232, 20
    cols, rows = 14, 9
    canvas = Image.new('RGB', (cols * (cw + gap) + 400, rows * (ch + gap) + 400), INK)
    draw = ImageDraw.Draw(canvas)
    i = 0
    for r in range(rows):
        for c in range(cols):
            slug, photo = photos[i % len(photos)]
            i += 1
            name, meta = OBJECTS[slug]
            x = 200 + c * (cw + gap) + (r % 2) * (cw // 2)
            y = 200 + r * (ch + gap)
            draw.rectangle((x, y, x + cw, y + ch), fill=CARD, outline=(60, 60, 55), width=2)
            text(draw, (x + 16, y + 14), name.upper(), title_font, BONE)
            text(draw, (x + 16, y + 50), meta, meta_font, MUTE)
            canvas.paste(cover(photo, cw - 4, ch - 82), (x + 2, y + 80))

    # Лёгкий наклон стены, затем кадр по центру, размытие и затемнение.
    wall = canvas.rotate(-7, resample=Image.BICUBIC, fillcolor=INK)
    # Мелкие карточки в большом количестве: в кадр попадает 6–7 колонок.
    scale = 0.56
    wall = wall.resize((round(wall.width * scale), round(wall.height * scale)), Image.LANCZOS)
    W, H = 1200, 450
    left = (wall.width - W) // 2
    top = (wall.height - H) // 2
    frame = wall.crop((left, top, left + W, top + H)).filter(ImageFilter.GaussianBlur(2.4))
    shade = Image.new('L', (W, H))
    sd = ImageDraw.Draw(shade)
    for k in range(H):
        # сильнее к низу, где начинается текст окна
        sd.line((0, k, W, k), fill=int(80 + 95 * (k / H) ** 1.6))
    frame = Image.composite(Image.new('RGB', (W, H), INK), frame, shade)

    OUT.mkdir(parents=True, exist_ok=True)
    frame.save(OUT / 'wall-1200.webp', 'WEBP', quality=80, method=6)
    frame.resize((600, 225), Image.LANCZOS).save(OUT / 'wall-600.webp', 'WEBP', quality=80, method=6)
    print('ok', [p.stat().st_size for p in sorted(OUT.glob('*.webp'))])


if __name__ == '__main__':
    main()
