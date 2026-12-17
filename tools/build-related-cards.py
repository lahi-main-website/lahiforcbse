#!/usr/bin/env python3
"""Rebuild the "Keep reading" cards and the sticky "Up next" card on every blog post.

Card details (banner, author, read time, title, summary) are read from the blog listing
(blog/index.html), so re-run this after adding a post or editing a listing card:

    python3 tools/build-related-cards.py

Which posts each article links to is kept as it is: the script reads the current
links in each post's "Keep reading" grid and "Up next" card and only rebuilds their markup.
"""
import html
import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parent.parent
BLOG = ROOT / 'blog'
ARROW = ('<svg width="16" height="16" viewBox="0 0 256 256" aria-hidden="true"><line x1="40" y1="128" x2="216" y2="128" '
         'fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="24"></line>'
         '<polyline points="144 56 216 128 144 200" fill="none" stroke="currentColor" stroke-linecap="round" '
         'stroke-linejoin="round" stroke-width="24"></polyline></svg>')


def text(fragment):
    return html.unescape(re.sub(r'<[^>]+>', '', fragment)).strip()


def listing_cards():
    """slug -> card details, from the blog listing."""
    src = (BLOG / 'index.html').read_text()
    cards = {}
    for m in re.finditer(r'<a class="blog-card" href="\./([a-z0-9-]+)/".*?</a>\s*(?=<a class="blog-card"|</div>)', src, re.S):
        block, slug = m.group(0), m.group(1)
        top = re.search(r'<div class="blog-card-top">(.*?)</div>', block, re.S).group(1)
        meta = [text(s) for s in re.findall(r'<span(?! class="blog-card-sep")[^>]*>(.*?)</span>', top, re.S)]
        cards[slug] = {
            'title': text(re.search(r'<h2 class="blog-card-title">(.*?)</h2>', block, re.S).group(1)),
            'excerpt': text(re.search(r'<p class="blog-card-excerpt">(.*?)</p>', block, re.S).group(1)),
            'author': meta[0] if meta else '',
            'read': meta[1] if len(meta) > 1 else '',
        }
    return cards


def related_card(slug, c):
    e = html.escape
    return (f'<a class="related-card" href="../{slug}/">'
            f'<span class="related-media"><img src="../../assets/blog/{slug}-banner.webp" alt="" width="1600" height="900" loading="lazy" decoding="async"></span>'
            f'<span class="related-body">'
            f'<span class="related-meta">{e(c["author"])}<span class="related-dot" aria-hidden="true"></span>{e(c["read"])}</span>'
            f'<span class="related-title">{e(c["title"])}</span>'
            f'<span class="related-excerpt">{e(c["excerpt"])}</span>'
            f'<span class="related-cta">Read article<span class="related-arrow">{ARROW}</span></span>'
            f'</span></a>')


def nudge(slug, c, related_id):
    e = html.escape
    return (f'<div class="next-nudge" id="next-nudge" data-related="{related_id}" hidden>\n'
            f'    <a class="next-nudge-link" href="../{slug}/">\n'
            f'      <span class="next-nudge-thumb"><img src="../../assets/blog/{slug}-banner.webp" alt="" width="1600" height="900" loading="lazy" decoding="async"></span>\n'
            f'      <span class="next-nudge-text">\n'
            f'        <span class="next-nudge-label">Up next<span class="next-nudge-read">{e(c["read"])}</span></span>\n'
            f'        <span class="next-nudge-title">{e(c["title"])}</span>\n'
            f'      </span>\n'
            f'    </a>\n'
            f'    <button class="next-nudge-close" type="button" aria-label="Dismiss">&times;</button>\n'
            f'  </div>')


def main():
    cards = listing_cards()
    for page in sorted(BLOG.glob('*/index.html')):
        src = page.read_text()
        if '<div class="related-grid">' not in src:
            continue
        if 'class="related-head"' not in src:
            heading_old = re.search(r'<h2 class="related-heading">.*?</h2>', src, re.S).group(0)
            heading_new = ('<div class="related-head"><h2 class="related-heading">Keep reading</h2>'
                           '<a class="related-all" href="../">All articles' + ARROW + '</a></div>')
            src = src.replace(heading_old, heading_new, 1)
        # find the grid only after the heading change, so its position is current
        grid = re.search(r'<div class="related-grid">(.*?)</div>\s*</div>\s*</section>', src, re.S)
        slugs = re.findall(r'class="related-card" href="\.\./([a-z0-9-]+)/"', grid.group(1))
        new_grid = '<div class="related-grid">' + ''.join(related_card(s, cards[s]) for s in slugs)
        src = src[:grid.start()] + new_grid + src[grid.start() + len('<div class="related-grid">') + len(grid.group(1)):]

        n = re.search(r'<div class="next-nudge" id="next-nudge" data-related="([^"]*)" hidden>.*?</div>(?=\s*<footer)', src, re.S)
        if n:
            nslug = re.search(r'class="next-nudge-link" href="\.\./([a-z0-9-]+)/"', n.group(0)).group(1)
            src = src[:n.start()] + nudge(nslug, cards[nslug], n.group(1)) + src[n.end():]
        page.write_text(src)
        print('updated', page.relative_to(ROOT), '->', ', '.join(slugs))


if __name__ == '__main__':
    main()
