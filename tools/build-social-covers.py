#!/usr/bin/env python3
"""Render the 1200x630 social preview covers (og:image) with headless Chrome.

Needs: chromium (or google-chrome) and ImageMagick (`magick`). Run from the repo root:
    python3 tools/build-social-covers.py
"""
import pathlib, shutil, subprocess, tempfile, urllib.parse

ROOT = pathlib.Path(__file__).resolve().parent.parent
TEMPLATE = ROOT / 'tools/social/cover.html'
OUT = ROOT / 'assets/social'
COVERS = {
    'home-cover.jpg': dict(
        kicker='LAHI for Schools',
        title='Helping Private Schools Plan and Implement Skill Education',
        points='Composite Skill Lab setup|Teacher capacity building|Implementation and monitoring|Karigar and Skills on Wheels',
        photo='../../assets/students-composite-skill-lab-experiment.webp', pos='center'),
    'blog-cover.jpg': dict(
        kicker='The LAHI Blog',
        title='Practical Guides on Skill Education for Schools',
        points='Composite Skill Labs|Teacher readiness|NEP 2020 and CBSE implementation',
        photo='../../assets/teacher-capacity-building-training.webp', pos='center'),
    'readiness-assessment-cover.jpg': dict(
        kicker='Composite Skill Lab Readiness Assessment',
        title='Is Your School Ready for a Composite Skill Lab?',
        points='A few quick questions|Space, students and skill areas|Budget planning guidance',
        photo='../../assets/students-hands-on-activity-karigar.webp', pos='center'),
    'csl-cover.jpg': dict(
        kicker='Composite Skill Lab Guide',
        title='The Complete Guide for CBSE Schools (2026–27)',
        points='Mandatory by 22 August 2027|Subjects, room and equipment|Safety, cost and timeline',
        photo='../../assets/csl/csl-students-healthcare-zone.webp', pos='center'),
}

def main():
    chrome = shutil.which('chromium') or shutil.which('google-chrome') or shutil.which('chromium-browser')
    if not chrome: raise SystemExit('Chromium/Chrome not found')
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        for name, params in COVERS.items():
            png = pathlib.Path(tmp) / (name + '.png')
            url = TEMPLATE.as_uri() + '?' + urllib.parse.urlencode(params)
            subprocess.run([chrome, '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
                            '--allow-file-access-from-files', '--window-size=1200,630',
                            '--virtual-time-budget=5000', f'--screenshot={png}', url],
                           check=True, capture_output=True)
            subprocess.run(['magick', str(png), '-strip', '-quality', '86', '-interlace', 'JPEG',
                            str(OUT / name)], check=True)
            print('wrote', (OUT / name).relative_to(ROOT))

if __name__ == '__main__':
    main()
