"""Management commands.

    python -m app.cli seed [--force]          load content files (only new slugs unless --force)
    python -m app.cli create-admin EMAIL      create an admin (asks for a password) or promote an existing user
"""

import argparse
import asyncio
import getpass
import sys

from sqlalchemy import func, select

from .db import SessionLocal
from .models import User
from .security import hash_password
from .services.content import seed


async def _seed(force: bool) -> None:
    async with SessionLocal() as db:
        print(await seed(db, force=force))


async def _create_admin(email: str, password: str | None, name: str) -> None:
    email = email.strip().lower()
    async with SessionLocal() as db:
        user = (await db.execute(select(User).where(func.lower(User.email) == email))).scalar_one_or_none()
        if user:
            user.role = "admin"
            if password:
                user.password_hash = hash_password(password)
            print(f"{email}: права администратора выданы")
        else:
            if not password:
                password = getpass.getpass("Пароль (не короче 8 символов): ")
            if len(password) < 8:
                sys.exit("Пароль слишком короткий")
            db.add(User(email=email, name=name or email.split("@")[0], password_hash=hash_password(password), role="admin"))
            print(f"{email}: администратор создан")
        await db.commit()


def main() -> None:
    p = argparse.ArgumentParser(prog="python -m app.cli")
    sub = p.add_subparsers(dest="cmd", required=True)
    s = sub.add_parser("seed")
    s.add_argument("--force", action="store_true", help="overwrite existing items with the files")
    a = sub.add_parser("create-admin")
    a.add_argument("email")
    a.add_argument("--password", help="omit to be asked interactively")
    a.add_argument("--name", default="")
    args = p.parse_args()
    if args.cmd == "seed":
        asyncio.run(_seed(args.force))
    else:
        asyncio.run(_create_admin(args.email, args.password, args.name))


if __name__ == "__main__":
    main()
