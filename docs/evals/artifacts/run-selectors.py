"""Run identical synthetic recording fixtures on a selected source tree in Chromium."""
import argparse
import hashlib
from html.parser import HTMLParser
import json
from pathlib import Path
import shutil
import subprocess
import tempfile


class ReportParser(HTMLParser):
    def __init__(self):
        super().__init__()
        self.active = False
        self.parts = []

    def handle_starttag(self, tag, attrs):
        if tag == 'pre' and dict(attrs).get('id') == 'results':
            self.active = True

    def handle_endtag(self, tag):
        if tag == 'pre':
            self.active = False

    def handle_data(self, data):
        if self.active:
            self.parts.append(data)


parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('source', type=Path)
parser.add_argument('--browser', required=True)
args = parser.parse_args()
files = ['src/contentScript/recorder.js', 'src/contentScript/selector.js', 'src/render/types/actions.js']
fixture = Path(__file__).with_name('selector-fixtures.html')
with tempfile.TemporaryDirectory() as temp:
    root = Path(temp)
    for filename in files:
        dest = root / filename
        dest.parent.mkdir(parents=True, exist_ok=True)
        shutil.copyfile(args.source / filename, dest)
    page = root / fixture.name
    shutil.copyfile(fixture, page)
    run = subprocess.run([args.browser, '--headless', '--disable-background-networking',
                          '--no-first-run', '--allow-file-access-from-files',
                          '--user-data-dir=' + str(root / 'profile'),
                          '--dump-dom', page.as_uri()], capture_output=True, text=True, timeout=60, check=True)
    html = ReportParser()
    html.feed(run.stdout)
    cases = json.loads(''.join(html.parts))
    passed = sum(row['pass'] for row in cases)
    print(json.dumps({
        'browser': subprocess.check_output([args.browser, '--version'], text=True).strip(),
        'sha256': {name: hashlib.sha256(path.read_bytes()).hexdigest() for name, path in [
            (fixture.name, fixture), (Path(__file__).name, Path(__file__)),
            *((name, root / name) for name in files)]},
        'passed': passed, 'total': len(cases), 'cases': cases,
    }, indent=2, ensure_ascii=False))
    raise SystemExit(0 if passed == len(cases) else 1)
