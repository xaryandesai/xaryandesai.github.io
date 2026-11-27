"""Export the reviewed static portfolio with a strict public-file boundary."""

from __future__ import annotations

import argparse
import base64
import hashlib
import html
import json
import re
import shutil
import tempfile
import xml.etree.ElementTree as ET
from datetime import date
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import unquote, urljoin, urlsplit

ROOT = Path(__file__).resolve().parent
ALLOWED = {
    ".html",
    ".css",
    ".js",
    ".svg",
    ".png",
    ".jpg",
    ".jpeg",
    ".webp",
    ".gif",
    ".ico",
    ".xml",
    ".txt",
    ".pdf",
    ".woff",
    ".woff2",
}
BOOTSTRAP = "document.documentElement.classList.add('js')"
DIGEST = base64.b64encode(hashlib.sha256(BOOTSTRAP.encode()).digest()).decode()
POLICY = (
    "default-src 'none'; "
    f"script-src 'self' 'sha256-{DIGEST}'; "
    "style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; "
    "connect-src 'none'; object-src 'none'; frame-src 'none'; base-uri 'none'; form-action 'none'"
)


class PageLinks(HTMLParser):
    """Check static references without treating page content as instructions."""

    def __init__(self) -> None:
        super().__init__()
        self.links: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        values = dict(attrs)
        if any(key.lower().startswith("on") for key in values):
            raise ValueError("Inline event handlers are not allowed")
        if tag in {"a", "link", "script", "img", "object"}:
            value = values.get("href") or values.get("src") or values.get("data")
            if value:
                self.links.append(value)


def check_source(source: Path) -> None:
    if not source.is_dir() or source.is_symlink():
        raise ValueError("Expected a real public site directory")
    for path in source.rglob("*"):
        if path.is_symlink() or any(
            part.startswith(".") for part in path.relative_to(source).parts
        ):
            raise ValueError(f"Hidden or symlinked public entry: {path.name}")
        if path.is_dir():
            continue
        if not path.is_file() or path.suffix.lower() not in ALLOWED:
            raise ValueError(f"Unapproved public asset: {path.name}")
        if path.suffix.lower() in {".html", ".css", ".js", ".svg", ".xml", ".txt"}:
            text = path.read_text()
            if re.search(
                r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|"
                r"AKIA[0-9A-Z]{16}|gh[pousr]_[A-Za-z0-9]{30,}",
                text,
            ):
                raise ValueError(f"Possible credential in public asset: {path.name}")
        if path.suffix == ".html":
            parser = PageLinks()
            parser.feed(path.read_text())
            for link in parser.links:
                parsed = urlsplit(link)
                if (
                    parsed.scheme in {"https", "http", "mailto", "tel", "data"}
                    or parsed.netloc
                    or not parsed.path
                ):
                    continue
                if parsed.scheme:
                    raise ValueError(f"Unsupported URL scheme in {path.name}")
                target = (
                    (source / unquote(parsed.path).lstrip("/"))
                    if parsed.path.startswith("/")
                    else (path.parent / unquote(parsed.path))
                )
                target = target.resolve()
                if not target.is_relative_to(source.resolve()):
                    raise ValueError(f"Local reference escapes public site: {path.name}")
                if target.is_dir():
                    target /= "index.html"
                if not target.is_file():
                    raise ValueError(f"Missing public reference in {path.name}: {link}")


def prepare(output: Path, url: str, as_of: date, *, source: Path = ROOT / "site") -> None:
    parsed = urlsplit(url)
    if (
        parsed.scheme != "https"
        or not parsed.hostname
        or parsed.username
        or parsed.password
        or parsed.query
        or parsed.fragment
    ):
        raise ValueError("Pages URL must be HTTPS with no credentials, query or fragment")
    base = url.rstrip("/") + "/"
    check_source(source)
    if output.is_symlink():
        raise ValueError("Refusing symlink output")
    output = output.resolve()
    if output != ROOT / "pages-dist":
        raise ValueError("Output must be the dedicated pages-dist directory")
    if output.exists() and not (output / ".pages-output").is_file():
        raise ValueError("Refusing to replace an unmarked output directory")
    urls: list[str] = []
    with tempfile.TemporaryDirectory(prefix=".pages-build-", dir=ROOT) as temporary:
        staging = Path(temporary)
        shutil.copytree(source, staging, dirs_exist_ok=True)
        for path in staging.rglob("*.html"):
            relative = path.relative_to(staging).as_posix()
            route = "" if relative == "index.html" else relative.removesuffix("index.html")
            canonical = urljoin(base, route)
            content = path.read_text()
            is_redirect = '<meta http-equiv="refresh"' in content
            if is_redirect:
                target = re.search(r'<link rel="canonical" href="([^"]+)"', content)
                if target is None:
                    raise ValueError(f"Redirect has no canonical destination: {relative}")
                canonical = target[1]
            content = re.sub(r'<link rel="canonical"[^>]*>', "", content)
            content = re.sub(r'<meta property="og:url"[^>]*>', "", content)
            content = re.sub(
                r'(<meta property="og:image" content=")[^"]*(")',
                lambda m: m[1] + urljoin(base, "og.png") + m[2],
                content,
            )
            head = (
                '<meta http-equiv="Content-Security-Policy" content="'
                + html.escape(POLICY, quote=True)
                + '\"><meta name="referrer" content="no-referrer">'
                + f'<link rel="canonical" href="{html.escape(canonical, quote=True)}">'
                + f'<meta property="og:url" content="{html.escape(canonical, quote=True)}">'
            )
            if relative == "index.html":
                person = {
                    "@context": "https://schema.org",
                    "@type": "Person",
                    "name": "Aryan Desai",
                    "url": base,
                    "image": urljoin(base, "art/portrait.png"),
                    "sameAs": [
                        "https://github.com/xaryandesai",
                        "https://www.linkedin.com/in/aryandesai/",
                        "https://x.com/ardesaiiiii",
                    ],
                }
                head += (
                    '<script type="application/ld+json">'
                    + json.dumps(person).replace("<", "\\u003c")
                    + "</script>"
                )
            content = content.replace("<head>", "<head>" + head, 1)
            path.write_text(content)
            if relative != "404.html" and not is_redirect:
                urls.append(canonical)
        (staging / "robots.txt").write_text(
            f"User-agent: *\nAllow: /\n\nSitemap: {urljoin(base, 'sitemap.xml')}\n"
        )
        ET.register_namespace("", "http://www.sitemaps.org/schemas/sitemap/0.9")
        sitemap = ET.Element("{http://www.sitemaps.org/schemas/sitemap/0.9}urlset")
        for address in sorted(urls):
            entry = ET.SubElement(sitemap, "url")
            ET.SubElement(entry, "loc").text = address
        ET.ElementTree(sitemap).write(
            staging / "sitemap.xml", encoding="utf-8", xml_declaration=True
        )
        (staging / ".nojekyll").touch()
        (staging / ".pages-output").write_text(f"Public website export: {as_of.isoformat()}\n")
        if output.exists():
            shutil.rmtree(output)
        shutil.copytree(staging, output)
    print(f"Prepared {len(urls)} public pages for {base}")


def main() -> None:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--url", required=True)
    parser.add_argument("--as-of", type=date.fromisoformat, default=date.today())
    args = parser.parse_args()
    prepare(ROOT / "pages-dist", args.url, args.as_of)


if __name__ == "__main__":
    main()
