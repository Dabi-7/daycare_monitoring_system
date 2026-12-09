from datetime import datetime

from pydantic import BaseModel, ConfigDict, Field


class PermissionOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    code: str
    label: str
    category: str
    description: str
    super_admin_only: bool


class RolePermissionsOut(BaseModel):
    role: str
    label: str
    editable: bool
    permissions: list[str]


class RolesMatrixOut(BaseModel):
    permissions: list[PermissionOut]
    roles: list[RolePermissionsOut]


class RolePermissionsUpdate(BaseModel):
    permissions: list[str]


class AdminCreate(BaseModel):
    username: str = Field(..., min_length=3, max_length=50, pattern=r"^[A-Za-z0-9._-]+$")
    full_name: str = Field(..., min_length=1, max_length=100)
    password: str = Field(..., min_length=8, max_length=72)
    permissions: list[str] | None = None


class AdminUpdate(BaseModel):
    full_name: str | None = Field(None, min_length=1, max_length=100)
    password: str | None = Field(None, min_length=8, max_length=72)
    is_active: bool | None = None


class UserPermissionsUpdate(BaseModel):
    permissions: list[str]


class AdminDetailOut(BaseModel):
    id: int
    username: str
    full_name: str
    role: str
    is_active: bool
    created_at: datetime
    effective_permissions: list[str]
    granted_overrides: list[str]
    revoked_overrides: list[str]


class AuditLogOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: int
    actor_id: int | None
    actor_username: str | None
    action: str
    target_resource: str
    outcome: str
    details: str | None
    ip_address: str | None
    created_at: datetime


class PlatformOverviewOut(BaseModel):
    total_users: int
    super_admins: int
    admins: int
    caregivers: int
    active_users: int
    inactive_users: int
    total_jobs: int
    total_alerts: int
    open_alerts: int
    audit_events_total: int
    denied_attempts_24h: int
    system_config: dict
