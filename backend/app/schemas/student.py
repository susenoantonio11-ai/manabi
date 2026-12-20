from datetime import datetime
from typing import Literal

from pydantic import BaseModel, ConfigDict, Field, field_validator


class StudentEnrollRequest(BaseModel):
    full_name: str = Field(min_length=1, max_length=120)
    target_level: Literal["N5", "N4", "N3", "N2", "N1"]
    password: str = Field(min_length=8, max_length=128)

    @field_validator("full_name")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = " ".join(v.split())
        if not v:
            raise ValueError("Nama tidak boleh kosong")
        return v

    @field_validator("password")
    @classmethod
    def _strength(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password portal harus mengandung huruf dan angka")
        return v


class StudentLoginRequest(BaseModel):
    student_id: str = Field(min_length=3, max_length=20)
    password: str = Field(min_length=1, max_length=128)
    remember: bool = True


class StudentOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    student_id: str
    full_name: str
    target_level: str
    created_at: datetime
    last_login_at: datetime | None


class StudentStatus(BaseModel):
    """enrolled: akun sudah punya Student ID. signed_in: sesi Student Portal aktif.
    access: boleh membuka fitur belajar (signed_in, atau admin)."""
    enrolled: bool
    signed_in: bool
    access: bool
    student: StudentOut | None = None


class StudentEnrolledOut(StudentOut):
    """email_to: alamat (disamarkan) tujuan email Student ID, None bila email pengirim belum diatur."""
    email_to: str | None = None


class StudentEmailOut(BaseModel):
    sent_to: str
