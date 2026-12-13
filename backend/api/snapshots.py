"""Local, server-owned SQLite snapshots. No client-supplied SQL or file paths."""

import hashlib, hmac, secrets, sqlite3, re
from contextlib import closing
from graphlib import TopologicalSorter
from pathlib import Path
from django.conf import settings
from django.db import connection, transaction
from django.utils import timezone as tz
from .operations import check


def folder():
    root = Path(getattr(settings, "BACKUP_ROOT", settings.BASE_DIR / "private-backups"))
    root.mkdir(exist_ok=True, mode=0o700)
    return root


def catalog():
    return [
        dict(name=p.name, bytes=p.stat().st_size)
        for p in sorted(folder().glob("*.sqlite3"), reverse=True)
        if p.with_suffix(".sig").exists()
    ]


def signature(p):
    mac = hmac.new(settings.SECRET_KEY.encode(), p.name.encode(), hashlib.sha256)
    with p.open("rb") as f:
        for chunk in iter(lambda: f.read(1048576), b""):
            mac.update(chunk)
    return mac.hexdigest()


def snapshot():
    name = tz.localtime().strftime("%Y%m%d-%H%M%S-") + secrets.token_hex(5) + ".sqlite3"
    p = folder() / name
    connection.ensure_connection()
    with closing(sqlite3.connect(p)) as dst:
        connection.connection.backup(dst)
    p.with_suffix(".sig").write_text(signature(p))
    return name


def restore(name):
    check(
        isinstance(name, str)
        and re.fullmatch(r"\d{8}-\d{6}-[0-9a-f]{10}\.sqlite3", name),
        "Invalid backup name.",
    )
    p = folder() / name
    check(
        p.is_file()
        and not p.is_symlink()
        and p.with_suffix(".sig").is_file()
        and hmac.compare_digest(p.with_suffix(".sig").read_text(), signature(p)),
        "Unknown or modified backup.",
    )
    recovery = snapshot()
    with connection.cursor() as cur:
        cur.execute("ATTACH DATABASE %s AS saved", [str(p)])
        try:

            def schema(db):
                cur.execute(
                    f"SELECT name,sql FROM {db}.sqlite_master WHERE type='table' AND name NOT LIKE 'sqlite_%' ORDER BY name"
                )
                return dict(cur.fetchall())

            tables = schema("main")
            check(tables == schema("saved"), "This backup has a different schema.")
            deps = {}
            for table in tables:
                cur.execute(f'PRAGMA main.foreign_key_list("{table}")')
                deps[table] = {line[2] for line in cur.fetchall() if line[2] != table}
            ordered = list(TopologicalSorter(deps).static_order())
            with transaction.atomic():
                cur.execute("PRAGMA defer_foreign_keys=ON")
                for table in reversed(ordered):
                    cur.execute(f'DELETE FROM main."{table}"')
                for table in ordered:
                    if table == "django_session" or table.startswith(
                        "token_blacklist_"
                    ):
                        continue
                    cur.execute(
                        f'INSERT INTO main."{table}" SELECT * FROM saved."{table}"'
                    )
                cur.execute("PRAGMA main.foreign_key_check")
                check(not cur.fetchall(), "Inconsistent snapshot. Restore cancelled.")
                from .models import Settings

                Settings.objects.update(epoch=secrets.token_hex(12))
        finally:
            cur.execute("DETACH DATABASE saved")
    return recovery
