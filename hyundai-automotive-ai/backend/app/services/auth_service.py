from sqlalchemy.orm import Session

from app.core.security import (
    create_access_token,
    hash_password,
    validate_email_format,
    validate_password_strength,
    verify_password,
)
from app.models.user import User
from app.schemas.auth import LoginRequest, RegisterRequest


def register_user(db: Session, payload: RegisterRequest) -> tuple[User, str]:
    email = payload.email.strip().lower()
    full_name = payload.full_name.strip()

    if len(full_name) < 2:
        raise ValueError("Full name must be at least 2 characters.")
    if not validate_email_format(email):
        raise ValueError("Please provide a valid email address.")
    pwd_err = validate_password_strength(payload.password)
    if pwd_err:
        raise ValueError(pwd_err)
    if payload.password != payload.confirm_password:
        raise ValueError("Passwords do not match.")

    existing = db.query(User).filter(User.email == email).first()
    if existing:
        raise PermissionError("An account with this email already exists.")

    user = User(
        full_name=full_name,
        email=email,
        password_hash=hash_password(payload.password),
    )
    db.add(user)
    db.commit()
    db.refresh(user)

    token = create_access_token({"sub": str(user.id), "email": user.email})
    return user, token


def authenticate_user(db: Session, payload: LoginRequest) -> tuple[User, str]:
    email = payload.email.strip().lower()
    user = db.query(User).filter(User.email == email).first()
    if not user or not verify_password(payload.password, user.password_hash):
        raise ValueError("Invalid email or password.")

    token = create_access_token({"sub": str(user.id), "email": user.email})
    return user, token
