import uuid
from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator

from app.schemas.student import StudentOut

Level = Literal["N5", "N4", "N3", "N2", "N1"]


class PackageOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    name: str
    duration_days: int | None
    price_idr: int | None
    facilities: list
    is_paid: bool = False


class ProgramOut(BaseModel):
    slug: str
    category: str
    has_levels: bool
    packages: list[PackageOut]


class EnrollmentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    program: str
    level: str | None
    status: str
    price_idr: int | None
    package_id: uuid.UUID | None
    activated_at: datetime | None
    expires_at: datetime | None
    created_at: datetime


class EnrollRequest(BaseModel):
    program: str = Field(min_length=1, max_length=32)
    package_id: uuid.UUID | None = None
    level: Level | None = None
    # Data siswa: wajib bila akun belum punya Student ID (Student ID terbit bersama enrollment aktif pertama)
    full_name: str | None = Field(default=None, max_length=120)
    target_level: Level | None = None
    password: str | None = Field(default=None, max_length=128)

    @field_validator("full_name")
    @classmethod
    def _strip(cls, v: str | None) -> str | None:
        if v is None:
            return None
        v = " ".join(v.split())
        return v or None

    @field_validator("password")
    @classmethod
    def _strength(cls, v: str | None) -> str | None:
        if not v:
            return None
        if len(v) < 8 or not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password Student ID minimal 8 karakter dan mengandung huruf dan angka")
        return v


class EnrollResult(BaseModel):
    enrollment: EnrollmentOut
    created: bool
    student: StudentOut | None = None
    student_created: bool = False
    email_to: str | None = None


class MyEnrollments(BaseModel):
    enrollments: list[EnrollmentOut]
    student: StudentOut | None = None
    has_active: bool
