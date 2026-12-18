"""Build the offline game with only Python's standard library."""
import base64
from pathlib import Path
import re
import sys
root=Path(__file__).resolve().parent
out=Path(sys.argv[1]) if len(sys.argv)>1 else root/'docs'/'index.html'
out.parent.mkdir(parents=True, exist_ok=True)
html=(root/'index.html').read_text(encoding='utf-8')
license_text=(root/'LICENSE.txt').read_text(encoding='utf-8')
def include(m):
    text=(root/m[1]).read_text(encoding='utf-8')
    if m[1]=='sea.js':
        text=text.replace('sky.webp','data:image/webp;base64,'+base64.b64encode((root/'sky.webp').read_bytes()).decode())
    if m[1]=='light.js':
        uri='data:image/webp;base64,'+base64.b64encode((root/'sprites.webp').read_bytes()).decode()
        if text.count('sprites.webp')!=1:
            raise RuntimeError('Expected one sprite atlas URL')
        text=text.replace('sprites.webp',uri)
    if '</script' in text.lower():
        raise RuntimeError("Escape embedded script end tags in "+m[1])
    return '<script>\n'+text+'\n</script>'
html=re.sub('<script src="([^"]+)"></script>',include,html)
html=html.replace('<title>', '<!--\n'+license_text+'\n-->\n<title>',1)
out.write_text(html,encoding='utf-8')
print(out)
