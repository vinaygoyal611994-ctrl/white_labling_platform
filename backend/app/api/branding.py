import uuid
import base64
import io
from pathlib import Path
from typing import List

from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from sqlalchemy.orm import Session

from app.core.config import settings
from app.core.database import get_db
from app.models.document import BrandingProfile
from app.schemas.document import BrandingProfileCreate, BrandingProfileOut

router = APIRouter()


@router.post("", response_model=BrandingProfileOut)
def create_branding_profile(profile: BrandingProfileCreate, db: Session = Depends(get_db)):
    db_profile = BrandingProfile(**profile.model_dump())
    db.add(db_profile)
    db.commit()
    db.refresh(db_profile)
    return db_profile


@router.get("", response_model=List[BrandingProfileOut])
def list_branding_profiles(db: Session = Depends(get_db)):
    return db.query(BrandingProfile).order_by(BrandingProfile.created_at.desc()).all()


@router.get("/{profile_id}", response_model=BrandingProfileOut)
def get_branding_profile(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(BrandingProfile).filter(BrandingProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(404, "Profile not found")
    return profile


@router.put("/{profile_id}", response_model=BrandingProfileOut)
def update_branding_profile(
    profile_id: int, update: BrandingProfileCreate, db: Session = Depends(get_db)
):
    profile = db.query(BrandingProfile).filter(BrandingProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(404, "Profile not found")
    for key, value in update.model_dump().items():
        setattr(profile, key, value)
    db.commit()
    db.refresh(profile)
    return profile


@router.delete("/{profile_id}")
def delete_branding_profile(profile_id: int, db: Session = Depends(get_db)):
    profile = db.query(BrandingProfile).filter(BrandingProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(404, "Profile not found")
    db.delete(profile)
    db.commit()
    return {"detail": "Deleted"}


@router.post("/{profile_id}/logo")
async def upload_logo(
    profile_id: int,
    file: UploadFile = File(...),
    db: Session = Depends(get_db),
):
    profile = db.query(BrandingProfile).filter(BrandingProfile.id == profile_id).first()
    if not profile:
        raise HTTPException(404, "Profile not found")

    settings.logos_dir.mkdir(parents=True, exist_ok=True)
    ext = Path(file.filename).suffix.lower()
    if ext not in [".png", ".jpg", ".jpeg", ".svg", ".webp"]:
        raise HTTPException(400, "Unsupported image format")

    filename = f"logo_{profile_id}_{uuid.uuid4().hex}{ext}"
    logo_path = settings.logos_dir / filename
    contents = await file.read()
    logo_path.write_bytes(contents)

    profile.logo_path = str(logo_path)
    db.commit()
    db.refresh(profile)
    return {"logo_path": str(logo_path), "profile": BrandingProfileOut.model_validate(profile)}
