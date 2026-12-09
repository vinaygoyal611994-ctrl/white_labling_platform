from sqlalchemy import Column, Integer, String, JSON, DateTime, ForeignKey, Text, Float, Boolean
from sqlalchemy.orm import relationship
from datetime import datetime
from app.core.database import Base


class Document(Base):
    __tablename__ = "documents"

    id = Column(Integer, primary_key=True, index=True)
    filename = Column(String(255))
    original_filename = Column(String(255))
    file_path = Column(String(500))
    file_size = Column(Integer)
    page_count = Column(Integer, default=0)
    status = Column(String(50), default="uploaded")  # uploaded, analyzing, ready, error
    doc_metadata = Column(JSON, default={})
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)

    pages = relationship("DocumentPage", back_populates="document", cascade="all, delete-orphan")
    elements = relationship("DocumentElement", back_populates="document", cascade="all, delete-orphan")
    edits = relationship("DocumentEdit", back_populates="document", cascade="all, delete-orphan")


class DocumentPage(Base):
    __tablename__ = "document_pages"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"))
    page_number = Column(Integer)
    width = Column(Float)
    height = Column(Float)
    thumbnail_path = Column(String(500), nullable=True)
    rotation = Column(Integer, default=0)

    document = relationship("Document", back_populates="pages")


class DocumentElement(Base):
    __tablename__ = "document_elements"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"))
    page_number = Column(Integer)
    element_type = Column(String(50))  # text, image, link
    bbox = Column(JSON)  # [x0, y0, x1, y1] in PDF points
    content = Column(Text, nullable=True)
    properties = Column(JSON, default={})
    is_editable = Column(Boolean, default=True)

    document = relationship("Document", back_populates="elements")


class DocumentEdit(Base):
    __tablename__ = "document_edits"

    id = Column(Integer, primary_key=True, index=True)
    document_id = Column(Integer, ForeignKey("documents.id"))
    operation = Column(String(50))  # text_edit, image_replace, add_header, add_footer, delete_element
    page_number = Column(Integer, nullable=True)
    element_id = Column(Integer, nullable=True)
    data = Column(JSON)
    created_at = Column(DateTime, default=datetime.utcnow)

    document = relationship("Document", back_populates="edits")


class BrandingProfile(Base):
    __tablename__ = "branding_profiles"

    id = Column(Integer, primary_key=True, index=True)
    name = Column(String(255))
    company_name = Column(String(255), nullable=True)
    logo_path = Column(String(500), nullable=True)
    website = Column(String(255), nullable=True)
    email = Column(String(255), nullable=True)
    phone = Column(String(100), nullable=True)
    primary_color = Column(String(20), default="#1a1a2e")
    secondary_color = Column(String(20), default="#16213e")
    header_config = Column(JSON, default={})
    footer_config = Column(JSON, default={})
    created_at = Column(DateTime, default=datetime.utcnow)
    updated_at = Column(DateTime, default=datetime.utcnow, onupdate=datetime.utcnow)
