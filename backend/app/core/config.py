from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    DATABASE_URL: str = "sqlite:///./pdf_platform.db"
    STORAGE_PATH: str = "./storage"
    MAX_UPLOAD_SIZE_MB: int = 50
    SECRET_KEY: str = "dev-secret-key-change-in-production"
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:3001"
    PORT: int = 8001

    @property
    def storage_path(self) -> Path:
        return Path(self.STORAGE_PATH)

    @property
    def uploads_dir(self) -> Path:
        return self.storage_path / "uploads"

    @property
    def exports_dir(self) -> Path:
        return self.storage_path / "exports"

    @property
    def thumbnails_dir(self) -> Path:
        return self.storage_path / "thumbnails"

    @property
    def logos_dir(self) -> Path:
        return self.storage_path / "logos"

    @property
    def max_upload_bytes(self) -> int:
        return self.MAX_UPLOAD_SIZE_MB * 1024 * 1024

    class Config:
        env_file = ".env"


settings = Settings()
