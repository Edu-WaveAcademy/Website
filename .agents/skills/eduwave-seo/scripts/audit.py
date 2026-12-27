"""Inspect Eduwave's published HTML or a local release with Python 3."""

import argparse
from collections import Counter
from html.parser import HTMLParser
import json
from pathlib import Path
import re
from urllib.error import HTTPError, URLError
from urllib.parse import urljoin, urlsplit
from urllib.request import Request, urlopen
from urllib.robotparser import RobotFileParser
from xml.etree import ElementTree


class Page(HTMLParser):
    def __init__(self, html):
        super().__init__()
        self.title = ''
        self.headings = 0
        self.meta = {}
        self.canonicals = []
        self.links = []
        self.structured_data = []
        self.in_title = False
        self.in_json = False
        self.feed(html)
        self.close()

    def handle_starttag(self, tag, attrs):
        attributes = dict(attrs)
        if tag == 'title':
            self.in_title = True
        elif tag == 'h1':
            self.headings += 1
        elif tag == 'meta' and attributes.get('name'):
            self.meta[attributes['name'].lower()] = attributes.get('content', '')
        elif tag == 'link' and 'canonical' in attributes.get('rel', '').lower().split():
            self.canonicals.append(attributes.get('href', ''))
        elif tag == 'a' and attributes.get('href'):
            self.links.append(attributes['href'])
        elif tag == 'script' and attributes.get('type') == 'application/ld+json':
            self.in_json = True
            self.structured_data.append('')

    def handle_endtag(self, tag):
        if tag == 'title':
            self.in_title = False
        elif tag == 'script':
            self.in_json = False

    def handle_data(self, data):
        if self.in_title:
            self.title += data
        if self.in_json:
            self.structured_data[-1] += data


def inspect(origin, read):
    findings = []
    robots_status, robots, _ = read('/robots.txt')
    sitemap_status, sitemap, _ = read('/sitemap.xml')
    print(f'robots.txt: {robots_status} | sitemap.xml: {sitemap_status}')
    policy = RobotFileParser()
    if robots_status == 200:
        policy.parse(robots.splitlines())
        if origin + '/sitemap.xml' not in (policy.site_maps() or []):
            findings.append('robots.txt does not advertise the canonical sitemap')
        for agent in ('Googlebot', 'Bingbot', 'OAI-SearchBot', 'GPTBot'):
            access = 'allowed' if policy.can_fetch(agent, origin + '/') else 'blocked'
            print(f'robots.txt homepage access for {agent}: {access}')
    else:
        findings.append(f'robots.txt returned {robots_status}')

    routes = ['/']
    if sitemap_status == 200:
        try:
            xml = ElementTree.fromstring(sitemap)
            ns = {'s': 'http://www.sitemaps.org/schemas/sitemap/0.9'}
            urls = [loc.text or '' for loc in xml.findall('s:url/s:loc', ns)]
            if origin + '/' not in urls:
                findings.append('sitemap does not list the homepage')
            if len(urls) != len(set(urls)):
                findings.append('sitemap contains duplicate URLs')
            for url in urls[:50]:
                parts = urlsplit(url)
                if not url.startswith(origin + '/') or parts.query or parts.fragment:
                    findings.append(f'non-canonical sitemap URL: {url}')
                elif parts.path not in routes:
                    routes.append(parts.path)
            if len(urls) > 50:
                print('Sitemap audit limited to the first 50 entries.')
        except ElementTree.ParseError:
            findings.append('sitemap.xml is invalid XML')
    else:
        findings.append(f'sitemap.xml returned {sitemap_status}')

    titles = Counter()
    descriptions = Counter()
    graph = {}
    pdfs = set()
    for route in routes:
        status, html, header_robots = read(route)
        print(f'{status} {route}', end='')
        if status != 200:
            print()
            findings.append(f'{route}: sitemap page returned {status}')
            continue
        page = Page(html)
        title = ' '.join(page.title.split())
        description = ' '.join(page.meta.get('description', '').split())
        print(f' | {title}')
        titles[title] += 1
        descriptions[description] += 1
        expected = origin + route
        index_rules = [page.meta.get('robots', ''), page.meta.get('googlebot', ''), header_robots]
        checks = [
            (bool(title), 'missing title'),
            (bool(description), 'missing description'),
            (page.headings == 1, f'{page.headings} H1 headings'),
            (page.canonicals == [expected], f'expected self-canonical {expected}'),
            (not re.search(r'\b(?:noindex|none)\b', ' '.join(index_rules), re.I), 'indexing directive found'),
            (robots_status != 200 or policy.can_fetch('Googlebot', expected), 'robots.txt blocks Googlebot'),
            (bool(page.structured_data), 'missing JSON-LD'),
        ]
        findings.extend(f'{route}: {reason}' for passed, reason in checks if not passed)
        for block in page.structured_data:
            try:
                json.loads(block)
            except json.JSONDecodeError:
                findings.append(f'{route}: invalid JSON-LD')
        targets = {urljoin(expected, href) for href in page.links}
        internal_paths = {urlsplit(url).path for url in targets if url.startswith(origin + '/')}
        graph[route] = set(routes) & internal_paths
        pdfs.update(p for p in internal_paths if p.lower().endswith('.pdf'))

    reached = set()
    queue = ['/']
    while queue:
        route = queue.pop()
        if route not in reached:
            reached.add(route)
            queue.extend(graph.get(route, ()))
    findings.extend(f'{route}: no static link path from homepage' for route in routes if route not in reached)
    for label, counts in [('title', titles), ('description', descriptions)]:
        findings.extend(f'duplicate {label}: {text}' for text, count in counts.items() if text and count > 1)
    for pdf in sorted(pdfs):
        status, signature, _ = read(pdf, 5)
        if status not in (200, 206) or signature != '%PDF-':
            findings.append(f'{pdf}: PDF link did not return a PDF ({status})')

    print(f'{len(graph)} HTML pages, {len(pdfs)} static PDF links, {len(findings)} findings.')
    for finding in findings:
        print(f'- {finding}')
    return bool(findings)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    targets = parser.add_mutually_exclusive_group(required=True)
    targets.add_argument('--dist', type=Path)
    targets.add_argument('--url')
    args = parser.parse_args()
    origin = args.url.rstrip('/') if args.url else 'https://eduwaveacademy.in'
    if args.url:
        parts = urlsplit(origin)
        if parts.scheme not in ('http', 'https') or not parts.netloc or parts.path or parts.query or parts.fragment:
            parser.error('--url must be an HTTP(S) origin without a path, query or fragment')

        def read(route, limit=1_000_000):
            headers = {'User-Agent': 'EduwaveSEOAudit/1.0'}
            if limit == 5:
                headers['Range'] = 'bytes=0-4'
            try:
                with urlopen(Request(origin + route, headers=headers), timeout=12) as response:
                    return response.status, response.read(limit).decode('utf-8', 'replace'), ', '.join(
                        response.headers.get_all('X-Robots-Tag', []))
            except HTTPError as error:
                return error.code, '', ''
            except (URLError, TimeoutError) as error:
                return str(error), '', ''
    else:
        root = args.dist.resolve()

        def read(route, limit=1_000_000):
            file = (root / route.lstrip('/')).resolve()
            if route.endswith('/'):
                file /= 'index.html'
            if not file.is_relative_to(root) or not file.is_file():
                return 404, '', ''
            with file.open('rb') as stream:
                return 200, stream.read(limit).decode('utf-8', 'replace'), ''

    return inspect(origin, read)


if __name__ == '__main__':
    raise SystemExit(main())
