"""Akun Student Portal: Student ID + password portal, terpisah dari login akun MANABI.

Satu akun MANABI punya paling banyak satu Student ID. Tanpa login Student Portal, fitur belajar
(Manabi Studio, Academic, Tsunagu) terkunci, walaupun akunnya sudah login."""
import uuid
from datetime import datetime

import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.db.base import Base, TimestampMixin
from app.models.user import User

STUDENT_NUMBER_SEQ = sa.Sequence("student_number_seq", start=1)


class StudentAccount(TimestampMixin, Base):
    __tablename__ = "student_accounts"

    id: Mapped[uuid.UUID] = mapped_column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id: Mapped[uuid.UUID] = mapped_column(sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False, unique=True)
    student_id: Mapped[str] = mapped_column(sa.String(20), nullable=False, unique=True)
    full_name: Mapped[str] = mapped_column(sa.String(120), nullable=False)
    target_level: Mapped[str] = mapped_column(sa.String(2), nullable=False)
    password_hash: Mapped[str] = mapped_column(sa.String(255), nullable=False)
    is_active: Mapped[bool] = mapped_column(sa.Boolean, default=True, server_default=sa.true(), nullable=False)
    last_login_at: Mapped[datetime | None] = mapped_column(sa.DateTime(timezone=True))

    user: Mapped[User] = relationship()

    __table_args__ = (
        sa.CheckConstraint("target_level IN ('N5','N4','N3','N2','N1')", name="student_target_level_values"),
    )
