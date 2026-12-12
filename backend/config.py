"""Ayarlar: backend/.env veya ortam değişkenleri. Boş anahtar → mock mod."""

from pathlib import Path

from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=Path(__file__).parent / ".env", extra="ignore")

    anthropic_api_key: str = ""
    model_simple: str = "claude-haiku-5-5"
    model_complex: str = "claude-sonnet-5-5"
    # Sunucu İETT araçları (G37): telefon veriyi kendisi gönderdiği için kapalı. IETT_SERVER_TOOLS=1 açar.
    iett_server_tools: bool = False
    elevenlabs_api_key: str = ""
    elevenlabs_voice_id: str = "KAGDtM2gzDrjWlUp2KNe"  # Deniz (PROJECT.md K17)
    elevenlabs_model: str = "eleven_flash_v2_5"
    livekit_url: str = ""
    livekit_api_key: str = ""
    livekit_api_secret: str = ""
    desk_pin: str = ""
    cors_origins: str = "*"
    seed_demo_data: str = "1"

    @property
    def ai_mock(self) -> bool:
        return not self.anthropic_api_key

    @property
    def livekit_mock(self) -> bool:
        return not (self.livekit_url and self.livekit_api_key and self.livekit_api_secret)

    @property
    def desk_enabled(self) -> bool:
        return len(self.desk_pin) >= 4

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip().rstrip("/") for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
