"""Puts drawn pictures side by side for a look:  python3 scripts/skill_icons/sheet.py OUT.jpg [ids or beginnings ...]"""
import json, os, sys, tempfile
from PIL import Image, ImageDraw

work = os.environ.get('ICON_WORK') or os.path.join(tempfile.gettempdir(), 'skill_icons')
out, only = sys.argv[1], sys.argv[2:]
jobs = [j for j in json.load(open(os.path.join(work, 'jobs.json'))) if not only or any(j['id'].startswith(w) for w in only)]
jobs = [j for j in jobs if os.path.exists(os.path.join(work, 'out', j['id'] + '.webp'))]
cols, cell = 10, 150
sheet = Image.new('RGB', (cols * (cell + 4), -(-len(jobs) // cols) * (cell + 30)), (10, 14, 28))
draw = ImageDraw.Draw(sheet)
for i, job in enumerate(jobs):
    x, y = i % cols * (cell + 4), i // cols * (cell + 30)
    sheet.paste(Image.open(os.path.join(work, 'out', job['id'] + '.webp')).convert('RGB').resize((cell, cell), Image.LANCZOS), (x, y))
    draw.text((x + 2, y + cell + 2), job['id'][-25:], fill=(255, 220, 130))
    draw.text((x + 2, y + cell + 14), job['name'].encode('ascii', 'replace').decode()[:25], fill=(200, 212, 235))
sheet.save(out, quality=90)
print(len(jobs), 'pictures', sheet.size)
