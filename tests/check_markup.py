"""Offline structural validation for this static entry. Uses Python's standard library."""
from html.parser import HTMLParser
from pathlib import Path
import re
from xml.etree import ElementTree as ET

ROOT = Path(__file__).resolve().parent.parent
VOID = set("area base br col embed hr img input link meta param source track wbr".split())

TAGS = set("""html head meta title link script body header main nav button img div span small b
h1 h2 em strong br kbd i p section article label form input ol code footer noscript dialog canvas
svg symbol use circle path""".split())

class Validator(HTMLParser):
    def __init__(self):
        super().__init__()
        self.stack = []
        self.ids = set()
        self.refs = []
        self.assets = []
        self.count = 0
        self.doctype = False

    def handle_decl(self, decl):
        assert decl.lower() == 'doctype html'
        self.doctype = True

    def handle_starttag(self, tag, attrs):
        self.count += 1
        assert tag in TAGS, (self.getpos(), "unexpected element", tag)
        assert len(attrs) == len(dict(attrs)), ('duplicate attribute', tag)
        props = dict(attrs)
        if tag in {'html','head','body','main','header'}:
            assert tag not in self.stack
        if 'id' in props:
            assert props['id'] not in self.ids
            self.ids.add(props['id'])
        if tag == 'img':
            assert 'alt' in props
        if tag == 'button':
            assert 'button' not in self.stack
        for name in ('aria-labelledby','for'):
            if name in props:
                self.refs.extend(props[name].split())
        for name in ('src','href'):
            if name in props:
                uri = props[name]
                if uri.startswith('#'):
                    self.refs.append(uri[1:])
                else:
                    self.assets.append(uri)
        if tag not in VOID:
            self.stack.append(tag)

    def handle_endtag(self, tag):
        assert self.stack and self.stack[-1] == tag, (self.getpos(),tag,self.stack)
        self.stack.pop()

    def handle_startendtag(self, tag, attrs):
        self.handle_starttag(tag, attrs)
        if tag not in VOID:
            self.handle_endtag(tag)

check = Validator()
source = (ROOT / 'index.html').read_text(encoding='utf-8')
check.feed(source)
for fragment in re.findall(r'<svg\b[^>]*>.*?</svg>',source,re.S):
    ET.fromstring(fragment)
check.close()
assert check.doctype and not check.stack
assert all(i in check.ids for i in check.refs)
for src in check.assets:
    assert src.startswith('./') and (ROOT / src).resolve().is_relative_to(ROOT) and (ROOT / src).is_file()
for p in (ROOT/'src').glob('*.svg'):
    svg = ET.fromstring(p.read_bytes())
    keys = [n.attrib['id'] for n in svg.iter() if 'id' in n.attrib]
    assert len(keys)==len(set(keys))
    for n in svg.iter():
        for k,v in n.attrib.items():
            if k.endswith('href'):
                assert v.startswith('#') and v[1:] in keys
            for ref in re.findall(r'url\(#([^\)]+)\)',v):
                assert ref in keys
for p in (ROOT/'src').glob('*.js'):
    for src in re.findall(r"\bfrom ['\x22]([^'\x22]+)['\x22]",p.read_text(encoding='utf-8')):
        assert src.startswith('./') and (p.parent/src).is_file()
print(f'PASS: HTML doctype, {check.count} elements, {len(check.ids)} IDs, references, local assets, SVG XML and module paths')
