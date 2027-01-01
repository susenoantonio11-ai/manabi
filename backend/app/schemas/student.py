from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class StudentLoginRequest(BaseModel):
    student_id: str = Field(min_length=3, max_length=20)
    password: str = Field(min_length=1, max_length=128)
    remember: bool = True
    captcha: str | None = Field(default=None, max_length=2048)


class StudentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    student_id: str
    full_name: str
    target_level: str
    created_at: datetime
    last_login_at: datetime | None


class StudentStatus(BaseModel):
    """enrolled: akun sudah punya Student ID. signed_in: sesi Student Portal aktif.
    access: boleh membuka fitur belajar (signed_in + enrollment aktif, atau admin)."""
    enrolled: bool
    signed_in: bool
    has_active_enrollment: bool = False
    access: bool
    student: StudentOut | None = None


class StudentEmailOut(BaseModel):
    sent_to: str
