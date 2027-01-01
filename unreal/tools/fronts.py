# The eight building fronts as pictures of their own, and which part of each is window. python3 fronts.py (needs Pillow)
import os
from PIL import Image
here = os.path.dirname(os.path.abspath(__file__)); out = here + '/../Plugins/Rearbound/Import/Textures/'
a = Image.open(here + '/../../assets/facades.webp').convert('RGB'); b = Image.open(here + '/../../assets/panes.png').convert('L')
w, h, W, H = a.width // 4, a.height // 2, b.width // 4, b.height // 2
for i in range(8):
    x, y = i % 4, i >> 2
    a.crop((x * w, y * h, x * w + w, y * h + h)).resize((1024, 1024), 3).save(out + f'facade-{i}.jpg', quality=90)
    b.crop((x * W, y * H, x * W + W, y * H + H)).resize((512, 512), 3).save(out + f'panes-{i}.png')
