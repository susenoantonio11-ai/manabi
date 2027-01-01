import uuid
from datetime import date, datetime

from pydantic import BaseModel, ConfigDict, EmailStr, Field, field_validator

from app.models.enums import UserRole


class RegisterRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=10, max_length=128)
    display_name: str = Field(min_length=1, max_length=80)
    captcha: str | None = Field(default=None, max_length=2048, description="Tanda centang Turnstile (docs/235)")

    @field_validator("password")
    @classmethod
    def _strength(cls, v: str) -> str:
        if not any(c.isalpha() for c in v) or not any(c.isdigit() for c in v):
            raise ValueError("Password harus mengandung huruf dan angka")
        return v

    @field_validator("display_name")
    @classmethod
    def _strip(cls, v: str) -> str:
        v = v.strip()
        if not v:
            raise ValueError("Nama tidak boleh kosong")
        return v


class LoginRequest(BaseModel):
    email: EmailStr
    password: str = Field(min_length=1, max_length=128)
    # False = cookie sesi (hilang saat browser ditutup). Default True agar klien lama tetap sama perilakunya.
    remember: bool = True
    captcha: str | None = Field(default=None, max_length=2048)


class SecondStepRequest(BaseModel):
    ticket: str = Field(min_length=1, max_length=1024)
    code: str = Field(min_length=6, max_length=20)
    remember: bool = True


class LoginOptions(BaseModel):
    captcha: str | None = Field(description="Site key Turnstile, kosong = tanpa centang")
    reset_email: bool = Field(description="Tautan atur ulang kata sandi bisa dikirim ke email")


class ResetRequest(BaseModel):
    identifier: str = Field(min_length=3, max_length=254, description="Email akun atau ID Siswa")
    captcha: str | None = Field(default=None, max_length=2048)


class ResetPassword(BaseModel):
    token: str = Field(min_length=20, max_length=100)
    new: str = Field(min_length=10, max_length=128)

    _new = field_validator("new")(lambda v: RegisterRequest._strength(v))


class TotpStatus(BaseModel):
    on: bool
    backup_left: int


class TotpBegin(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class TotpSetup(BaseModel):
    secret: str
    qr: str


class TotpConfirm(BaseModel):
    code: str = Field(min_length=6, max_length=20)


class TotpBackup(BaseModel):
    codes: list[str]


class TotpOff(TotpBegin, TotpConfirm):
    pass


class AccountUpdate(BaseModel):
    """Nama boleh diganti langsung. Mengganti email meminta kata sandi, karena email dipakai untuk masuk."""
    display_name: str | None = Field(default=None, min_length=1, max_length=80)
    email: EmailStr | None = None
    password: str | None = Field(default=None, max_length=128)

    _name = field_validator("display_name")(lambda v: v if v is None else RegisterRequest._strip(v))


class PasswordChange(BaseModel):
    current: str = Field(min_length=1, max_length=128)
    new: str = Field(min_length=10, max_length=128)

    _new = field_validator("new")(lambda v: RegisterRequest._strength(v))


class DeviceOut(BaseModel):
    id: uuid.UUID
    user_agent: str
    active_at: datetime
    current: bool


class ViewIn(BaseModel):
    on: bool


class AccountDelete(BaseModel):
    password: str = Field(min_length=1, max_length=128)


class UserSettingsOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    ui_language: str
    theme: str
    show_furigana: bool
    daily_question_target: int
    timezone: str
    target_exam_date: date | None
    target_jlpt_level: int | None = None


class UserSettingsUpdate(BaseModel):
    ui_language: str | None = Field(default=None, pattern="^(id|en)$")
    theme: str | None = Field(default=None, pattern="^(light|dark|system)$")
    show_furigana: bool | None = None
    daily_question_target: int | None = Field(default=None, ge=1, le=500)
    timezone: str | None = Field(default=None, max_length=64)
    target_exam_date: date | None = None
    target_jlpt_level: int | None = Field(default=None, ge=1, le=5)

    @field_validator("timezone")
    @classmethod
    def _tz(cls, v: str | None) -> str | None:
        if v is None:
            return v
        from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
        try:
            ZoneInfo(v)
        except (ZoneInfoNotFoundError, ValueError) as e:
            raise ValueError("Zona waktu tidak dikenal") from e
        return v


class UserOut(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: uuid.UUID
    email: EmailStr
    display_name: str
    role: UserRole
    viewing: bool = Field(default=False, description="Akun official yang sedang melihat situs sebagai siswa")
    is_demo: bool
    created_at: datetime
    settings: UserSettingsOut | None = None
