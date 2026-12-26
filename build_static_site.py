import re
import sys
from pathlib import Path


ROOT = Path(__file__).resolve().parent
APP_ROOT = ROOT / "group-no1"
STATIC_ROOT = APP_ROOT / "app" / "static"
sys.path.insert(0, str(APP_ROOT))

from app import create_app
from app.extensions import db
from app.models import Item


def write_page(client, route: str, output: Path) -> None:
    response = client.get(route)
    if response.status_code != 200:
        raise RuntimeError(f"Static export failed for {route}: HTTP {response.status_code}")

    html = response.get_data(as_text=True)
    html = re.sub(
        r'onclick="openItemModal\((\d+)\)"',
        r'data-static-item-id="\1"',
        html,
    )
    html = re.sub(
        r'<input type="hidden" name="csrf_token" value="[^"]*">',
        "",
        html,
    )
    html = html.replace(
        "</head>",
        '    <meta name="static-preview" content="true">\n</head>',
    )
    html = html.replace(
        "</body>",
        '    <script src="/static/js/static-preview.js"></script>\n</body>',
    )

    destination = STATIC_ROOT / output
    destination.parent.mkdir(parents=True, exist_ok=True)
    destination.write_text(html, encoding="utf-8")
    print(f"Exported {route} -> {output.as_posix()}")


def main() -> None:
    app = create_app("development")
    with app.app_context():
        db.create_all()
        item_ids = [
            item_id
            for (item_id,) in db.session.query(Item.id)
            .filter_by(moderation_status="approved")
            .order_by(Item.date_found.desc(), Item.created_at.desc())
            .all()
        ]

    client = app.test_client()
    pages = [
        ("/", Path("index.html")),
        ("/search", Path("search/index.html")),
        ("/search", Path("items/index.html")),
        ("/items/report", Path("items/report/index.html")),
        ("/login", Path("login/index.html")),
        ("/register", Path("register/index.html")),
        ("/about", Path("about/index.html")),
        ("/terms", Path("terms/index.html")),
        ("/privacy", Path("privacy/index.html")),
    ]
    pages.extend(
        (f"/items/{item_id}", Path("items") / str(item_id) / "index.html")
        for item_id in item_ids
    )

    for route, output in pages:
        write_page(client, route, output)


if __name__ == "__main__":
    main()
