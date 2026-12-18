#!/usr/bin/env python3
"""Write the FAQs from faq-data.json into index.html so search engines and AI crawlers can read them.

Updates three marked blocks in index.html:
  <!-- FAQ-SCHEMA:START --> … <!-- FAQ-SCHEMA:END -->   FAQPage JSON-LD in <head>
  <!-- FAQ-CATS:START -->   … <!-- FAQ-CATS:END -->     category filter buttons
  <!-- FAQ-LIST:START -->   … <!-- FAQ-LIST:END -->     the question/answer accordion

Run after editing faq-data.json:   python3 tools/build-faq.py
"""
import html, json, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
DEFAULT_CATEGORY = 'Skill Labs'  # must match `currentCat` in script.js
ARROW = ('<svg class="direction-icon toggle-arrow-icon" viewBox="0 0 256 256" aria-hidden="true" focusable="false">'
         '<use href="#direction-arrow-down"></use></svg>')


def esc(text):
    return html.escape(str(text or '').strip(), quote=True)


def replace_block(source, name, content, indent):
    pattern = re.compile(r'([ \t]*)<!-- %s:START -->.*?<!-- %s:END -->' % (name, name), re.S)
    if not pattern.search(source):
        sys.exit(f'Marker {name}:START/END not found in index.html')
    block = f'{indent}<!-- {name}:START -->\n{content}\n{indent}<!-- {name}:END -->'
    return pattern.sub(lambda m: block, source, count=1)


def main():
    faqs = json.loads((ROOT / 'faq-data.json').read_text(encoding='utf-8'))
    active = [f for f in faqs if str(f.get('status', '')).strip().lower() in ('', 'active')
              and f.get('question') and f.get('answer')]

    categories = []
    for f in active:
        cat = str(f.get('category', '')).strip()
        if cat and cat not in categories:
            categories.append(cat)

    schema = {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        'mainEntity': [{
            '@type': 'Question',
            'name': str(f['question']).strip(),
            'acceptedAnswer': {'@type': 'Answer', 'text': str(f['answer']).strip()},
        } for f in active],
    }
    schema_html = ('    <script type="application/ld+json">'
                   + json.dumps(schema, ensure_ascii=False).replace('</', '<\\/')
                   + '</script>')

    cat_buttons = []
    for cat in ['All'] + categories:
        on = cat == DEFAULT_CATEGORY
        cat_buttons.append(
            f'              <button class="faq-cat{" active" if on else ""}" data-cat="{esc(cat)}" role="tab" '
            f'aria-controls="faq-list" aria-selected="{"true" if on else "false"}">{esc(cat)}</button>')

    items = []
    for i, f in enumerate(active):
        items.append(
            f'          <div class="faq-item" id="faq-item-{i}" data-faq-category="{esc(f.get("category"))}">\n'
            f'            <button class="faq-q-btn" id="faq-question-{i}" aria-expanded="false" aria-controls="faq-answer-{i}">'
            f'<span class="faq-q-cat-badge">{esc(f.get("category"))}</span>'
            f'<span class="faq-q-text">{esc(f["question"])}</span>'
            f'<span class="faq-q-arrow" aria-hidden="true">{ARROW}</span></button>\n'
            f'            <div class="faq-answer" id="faq-answer-{i}" role="region" aria-labelledby="faq-question-{i}">'
            f'<div class="faq-answer-inner">{esc(f["answer"])}</div></div>\n'
            f'          </div>')

    path = ROOT / 'index.html'
    source = path.read_text(encoding='utf-8')
    source = replace_block(source, 'FAQ-SCHEMA', schema_html, '    ')
    source = replace_block(source, 'FAQ-CATS', '\n'.join(cat_buttons), '              ')
    source = replace_block(source, 'FAQ-LIST', '\n'.join(items), '          ')
    path.write_text(source, encoding='utf-8')
    print(f'Wrote {len(active)} FAQs in {len(categories)} categories into index.html')


if __name__ == '__main__':
    main()
