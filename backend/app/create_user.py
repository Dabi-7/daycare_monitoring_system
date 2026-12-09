import argparse
import getpass
import sys

from fastapi import HTTPException
from pydantic import ValidationError

from app.database.connection import SessionLocal
from app.models import UserRole
from app.schemas.user import UserCreate
from app.services.rbac_service import seed_rbac
from app.services.user_service import create_user


def main() -> None:
    parser = argparse.ArgumentParser(description="Create a WatchNest user")
    parser.add_argument("username")
    parser.add_argument("full_name")
    group = parser.add_mutually_exclusive_group()
    group.add_argument("--admin", action="store_true")
    group.add_argument("--super-admin", action="store_true")
    args = parser.parse_args()

    password = getpass.getpass("Password (min 8 characters): ")
    if password != getpass.getpass("Repeat password: "):
        sys.exit("Passwords do not match")

    role = (
        UserRole.SUPER_ADMIN
        if args.super_admin
        else UserRole.ADMIN
        if args.admin
        else UserRole.CAREGIVER
    )
    try:
        data = UserCreate(username=args.username, full_name=args.full_name, password=password, role=role)
    except ValidationError as exc:
        sys.exit(str(exc))

    with SessionLocal() as db:
        seed_rbac(db)
        try:
            user = create_user(db, data)
        except HTTPException as exc:
            sys.exit(exc.detail)
    print(f"Created {user.role} '{user.username}' (id {user.id})")


if __name__ == "__main__":
    main()
