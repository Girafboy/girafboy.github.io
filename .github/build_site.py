"""Build directly linkable pages with a shared header, footer and stylesheet."""

import json
import math
import os
import random
import re
from pathlib import Path
from urllib.request import urlopen


def markers(by_region):
    # Projected label points from Natural Earth 1:10m Admin 0 (public domain).
    points = json.loads(Path(__file__).with_name("places.json").read_text())
    dots = []
    for code, hits in by_region.items():
        if not re.fullmatch("[A-Z]{2}", code) or code not in points:
            continue
        if type(hits) is not int or not 0 < hits < 10**12:
            continue
        x, y = points[code]
        radius = min(11, 3.5 + math.log2(hits))
        dots.append((hits, f'<circle cx="{x}" cy="{y}" r="{radius:.1f}" '
                      f'data-region="{code}" data-hits="{hits}"><title>{code} ({hits})</title></circle>'))
    return "\n        ".join(dot for _, dot in sorted(dots, reverse=True))


THEOREM = ("A SQUARED", "PLUS B SQUARED", "EQUALS C SQUARED")


def scatter_position(x, y, tilt):
    # Keep the oracle and alphabet experiments aligned with the shredder output.
    sx = round(340 + (x - 885) * 1.47)
    sy = round(173 + (y - 190) * 1.1)
    return f"translate({sx}px,{sy}px) rotate({tilt}deg)"


def theorem_letters():
    # All three letter animations use the same shuffled layout.
    # Each space takes one column in the original sentence, but emits no letter.
    rng = random.Random(17)
    places = [(885 + (2 * i - count + 1) * 17 + rng.randint(-3, 3),
               132 + row * 39 + rng.randint(-5, 5), rng.randint(-29, 29))
              for row, count in enumerate((5, 8, 10, 11)) for i in range(count)]
    rng.shuffle(places)
    for row, line in enumerate(THEOREM, 1):
        for column, char in enumerate(line, 1):
            if char != " ":
                yield char, row, column, places.pop()
    assert not places


def loose_letters():
    letters = []
    for char, _, _, (x, y, tilt) in theorem_letters():
        # Three samples along a parabolic flight, starting at the outlet.
        dx, dy = x - 662, y - 167
        lift = 60 + (x % 65)
        flight = []
        for name, t in (("rise", .25), ("peak", .5), ("fall", .75)):
            px = round(662 + dx * t)
            py = round(167 + dy * t - 4 * lift * t * (1 - t))
            flight.append(f"--{name}:translate({px}px,{py}px) rotate({tilt + round(260 * (t - 1))}deg)")
        delay = (len(letters) * 17 + 3) % 35 * 52
        letters.append(
            f'<text class="loose-letter letter-{char}" y="10" style="{";".join(flight)};'
            f'--pile:translate({x}px,{y}px) rotate({tilt}deg);animation-delay:{delay}ms">{char}</text>')
    return "".join(letters)


def restored_letters():
    letters = []
    for char, row, column, place in theorem_letters():
        # C returns first. The other letters settle in reading order.
        delay = 0 if char == "C" else 1100 + len(letters) * 57
        letters.append(
            f'<text class="restored letter-{char}" y="11" '
            f'style="--scatter:{scatter_position(*place)};'
            f'--home:translate({17 + column * 38}px,{74 + row * 51}px);'
            f'animation-delay:{delay}ms">{char}</text>')
    return "".join(letters)


def alphabetical():
    letters = []
    ordered = sorted(theorem_letters(), key=lambda item: item[0])
    for index, (char, _, _, place) in enumerate(ordered):
        row, column = divmod(index, 17)
        letters.append(
            f'<text class="glyph" y="11" style="--scatter:{scatter_position(*place)};'
            f'--sorted:translate({31 + column * 38}px,{143 + row * 60}px)">{char}</text>')
    return '<svg viewBox="0 66 670 214" aria-hidden="true">' + "".join(letters) + '</svg>'


def inline_animation(match):
    if match[1] == "alphabetical":
        return alphabetical()
    svg = (Path("assets") / f"{match[1]}.svg").read_text(encoding="utf-8").rstrip()
    if match[1] == "library-motion":
        svg = svg.replace("<!-- loose-letters -->", loose_letters())
    if match[1] == "letter-recovery":
        svg = svg.replace("<!-- restored-letters -->", restored_letters())
    return svg


def build_pages(dots):
    layout = Path("layout.html").read_text(encoding="utf-8")
    css = Path("style.css").read_text(encoding="utf-8")
    layout = layout.replace('<link rel="stylesheet" href="/style.css">', f"<style>\n{css}\n</style>")
    layout = layout.replace("<!-- visitor-markers -->", dots)
    pages = {}

    for url in ("/", "/why-structure/", "/what-is-knowledge/"):
        source = Path(url.lstrip("/")) / "index.html"
        metadata, content = source.read_text(encoding="utf-8").split("  <!-- content -->\n")
        pages[url] = (metadata, re.sub(r"<!-- animation:([a-z-]+) -->", inline_animation, content))

    # Each URL works without JS. Keep the other views inert until navigation.
    for url, (metadata, content) in pages.items():
        alternates = [
            '  <template class="alternate">\n' + head + body + "  </template>"
            for route, (head, body) in pages.items() if route != url
        ]
        html = layout.replace("  <!-- metadata -->", metadata.rstrip())
        html = html.replace("    <!-- content -->", content.rstrip())
        html = html.replace("  <!-- alternate -->", "\n".join(alternates))
        link = f'<a href="{url}">'
        html = html.replace(link, f'<a href="{url}" aria-current="page">', 1)
        output = Path("public") / url.lstrip("/") / "index.html"
        output.parent.mkdir(parents=True, exist_ok=True)
        output.write_text(html, encoding="utf-8")


if __name__ == "__main__":
    url = "https://librecounter.org/girafboy.github.io/siteStats?days=30"
    try:
        with urlopen(url, timeout=15) as response:
            stats = json.load(response)
        dots = markers(stats["byCountry"]) if stats["total"] else ""
    except (OSError, ValueError, KeyError, AttributeError, TypeError):
        # Keep the last published map on refresh failures. A new homepage release
        # should still go live even when the analytics service is unavailable.
        if os.environ.get("GITHUB_EVENT_NAME") == "schedule":
            raise
        print("::warning::Regional counts unavailable, publishing the base map.")
        dots = ""
    build_pages(dots)
