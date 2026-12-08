import argparse
import getpass
import sys

from fastapi import HTTPException
from pydantic import ValidationError

from app.database.connection import SessionLocal
from app.schemas.user import UserCreate
from app.services.user_service import create_user


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a WatchNest user")
    parser.add_argument("username")
    parser.add_argument("full_name")
    parser.add_argument("--admin", action="store_true")
    args = parser.parse_args()

    password = getpass.getpass("Password (min 8 characters): ")
    if password != getpass.getpass("Repeat password: "):
        sys.exit("Passwords do not match")
    try:
        data = UserCreate(username=args.username, full_name=args.full_name, password=password,
                          role="admin" if args.admin else "caregiver")
    except ValidationError as exc:
        sys.exit(str(exc))
    with SessionLocal() as db:
        try:
            user = create_user(db, data)
        except HTTPException as exc:
            sys.exit(exc.detail)
    print(f"Created {user.role} '{user.username}' (id {user.id})")


if __name__ == "__main__":
    main()
