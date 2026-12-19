"""Verify the built Pages gallery from a CI-only pair of image fixtures."""
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote
import sys

page = Path(sys.argv[1] if len(sys.argv) > 1 else "_site/gallery/index.html")
class Gallery(HTMLParser):
    def __init__(self):
        super().__init__()
        self.images = []
        self.meta = []
        self.count = 0
        self.doctypes = 0
        self.html_count = 0
    def handle_decl(self, decl):
        if decl.lower().startswith('doctype html'): self.doctypes += 1
    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        if tag == 'html': self.html_count += 1
        if tag == 'button' and a.get('class') == 'photo-open': self.count += 1
        if tag == 'img' and ('../assets/photos/' in a.get('src','') or '../assets/gallery-uploads/' in a.get('src','')):
            self.images.append(a)
    def handle_data(self, data):
        self.meta.append(data.strip())
text = page.read_text(encoding='utf-8')
assert '{%' not in text and '{{' not in text, 'unprocessed Jekyll syntax'
p = Gallery(); p.feed(text)
expected = ['21988.jpg','21996.jpg','21997.jpg','21998.jpg','22010.jpg','22013.jpg']
assert [x['src'].split('/')[-1] for x in p.images[:6]] == expected
assert p.doctypes == 1 and p.html_count == 1, 'unintended layout wrapping'
assert p.count == len(p.images) == 8, (p.count,len(p.images))
additions = [unquote(x['src'].split('/')[-1]) for x in p.images[6:]]
assert additions == ['2026-12-19 <写真>&#.JPG','2026-12-19 海の写真.jpg'], additions
assert any('08 PHOTOS' in d for d in p.meta)
assert '01 / 08' in p.meta and '08 / 08' in p.meta
assert '&lt;写真&gt;&amp;#' in text, 'unsafe file name escaping'
assert all((page.parent.parent/'assets/gallery-uploads'/f).is_file() for f in additions)
print('PASS: Jekyll renders 6 unchanged originals and 2 added photos, excludes other files, handles URL and HTML escaping, correct counts, no layout wrapper.')
