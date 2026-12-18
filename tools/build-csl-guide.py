#!/usr/bin/env python3
"""Build the downloadable Composite Skill Lab PDFs from the templates in tools/csl-guide/.

  guide.html     -> assets/downloads/composite-skill-lab-equipment-signage-safety-guide.pdf
  checklist.html -> assets/downloads/composite-skill-lab-setup-checklist.pdf
  plus page thumbnails of the guide for the Composite Skill Lab page -> assets/csl/csl-guide-page-N.webp

Run after editing a template:   python3 tools/build-csl-guide.py
"""
import pathlib, shutil, subprocess, tempfile

ROOT = pathlib.Path(__file__).resolve().parent.parent
SRC = ROOT / 'tools' / 'csl-guide'
OUT = ROOT / 'assets' / 'downloads'
PDFS = {
    'guide.html': 'composite-skill-lab-equipment-signage-safety-guide.pdf',
    'checklist.html': 'composite-skill-lab-setup-checklist.pdf',
}


def main():
    chrome = shutil.which('chromium') or shutil.which('google-chrome') or shutil.which('chromium-browser')
    if not chrome:
        raise SystemExit('Chromium/Chrome not found')
    OUT.mkdir(parents=True, exist_ok=True)
    for template, name in PDFS.items():
        out = OUT / name
        subprocess.run([chrome, '--headless', '--disable-gpu', '--no-sandbox', '--allow-file-access-from-files',
                        '--virtual-time-budget=8000', '--no-pdf-header-footer',
                        f'--print-to-pdf={out}', (SRC / template).as_uri()],
                       check=True, capture_output=True)
        print('wrote', out.relative_to(ROOT), f'({out.stat().st_size // 1024} KB)')
    thumbnails(OUT / PDFS['guide.html'])


def thumbnails(pdf):
    """Page previews for the Composite Skill Lab page, drawn from tools/csl-guide/preview.html:
    real header, title and photos, with the text shown as wavy lines so the content stays in the PDF."""
    chrome = shutil.which('chromium') or shutil.which('google-chrome') or shutil.which('chromium-browser')
    pages = int(subprocess.run(['pdfinfo', str(pdf)], capture_output=True, text=True, check=True)
                .stdout.split('Pages:')[1].split()[0])
    with tempfile.TemporaryDirectory() as tmp:
        for n in range(1, pages + 1):
            png = pathlib.Path(tmp) / f'p{n}.png'
            subprocess.run([chrome, '--headless', '--disable-gpu', '--no-sandbox', '--hide-scrollbars',
                            '--allow-file-access-from-files', '--force-device-scale-factor=1.5',
                            '--window-size=496,702', '--virtual-time-budget=6000', f'--screenshot={png}',
                            (SRC / 'preview.html').as_uri() + f'?page={n}'], check=True, capture_output=True)
            dest = ROOT / 'assets' / 'csl' / f'csl-guide-page-{n}.webp'
            subprocess.run(['magick', str(png), '-strip', '-quality', '86', '-define', 'webp:method=6', str(dest)], check=True)
            print('wrote', dest.relative_to(ROOT))

if __name__ == '__main__':
    main()
