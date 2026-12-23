#!/usr/bin/env python3
"""Build the blog card / banner images that use the brown-panel layout.

  tools/blog-banners/banner.html?b=<slug>  ->  assets/blog/<slug>-banner.jpg (social sharing)
                                              assets/blog/<slug>-banner.webp (blog cards and post heroes)
Photos come from tools/blog-banners/src/. Add a slug to BANNERS here and in banner.html.
"""
import pathlib, shutil, subprocess, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools' / 'blog-banners'
OUT = ROOT / 'assets' / 'blog'
BANNERS = ['how-to-choose-skill-education-partner', 'teacher-readiness-skill-education']


def main():
    chrome = shutil.which('chromium') or shutil.which('google-chrome') or shutil.which('chromium-browser')
    with tempfile.TemporaryDirectory() as tmp:
        for slug in BANNERS:
            png = pathlib.Path(tmp) / f'{slug}.png'
            subprocess.run([chrome, '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
                            '--allow-file-access-from-files', '--window-size=1600,900', '--virtual-time-budget=8000',
                            f'--screenshot={png}', (SRC / 'banner.html').as_uri() + f'?b={slug}'],
                           check=True, capture_output=True)
            jpg, webp = OUT / f'{slug}-banner.jpg', OUT / f'{slug}-banner.webp'
            subprocess.run(['magick', str(png), '-strip', '-interlace', 'Plane', '-quality', '84', str(jpg)], check=True)
            subprocess.run(['magick', str(png), '-strip', '-quality', '80', '-define', 'webp:method=6', str(webp)], check=True)
            for f in (jpg, webp):
                print('wrote', f.relative_to(ROOT), f'({f.stat().st_size // 1024} KB)')


if __name__ == '__main__':
    main()
