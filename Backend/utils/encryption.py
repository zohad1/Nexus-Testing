"""
NEXUS Encryption Utility
Encrypts and decrypts sensitive data like API keys.
Uses Fernet symmetric encryption from cryptography library.
"""
import os
import base64
from cryptography.fernet import Fernet
from cryptography.hazmat.primitives import hashes
from cryptography.hazmat.primitives.kdf.pbkdf2 import PBKDF2HMAC


def get_encryption_key() -> bytes:
    """
    Get or generate the encryption key.
    Uses SECRET_KEY from config as the base.
    """
    from config import settings

    # Use SECRET_KEY as the password for key derivation
    password = settings.SECRET_KEY.encode()

    # Fixed salt derived from app name
    # In production use a proper random salt stored separately
    salt = b"nexus_api_key_salt_2026"

    kdf = PBKDF2HMAC(
        algorithm  = hashes.SHA256(),
        length     = 32,
        salt       = salt,
        iterations = 100000,
    )
    key = base64.urlsafe_b64encode(kdf.derive(password))
    return key


def encrypt_value(plain_text: str) -> str:
    """
    Encrypt a plain text string.
    Returns encrypted string safe to store in database.
    """
    if not plain_text:
        return ""

    key    = get_encryption_key()
    fernet = Fernet(key)
    token  = fernet.encrypt(plain_text.encode())
    return token.decode()


def decrypt_value(encrypted_text: str) -> str:
    """
    Decrypt an encrypted string.
    Returns the original plain text.
    Raises exception if decryption fails.
    """
    if not encrypted_text:
        return ""

    key    = get_encryption_key()
    fernet = Fernet(key)
    plain  = fernet.decrypt(encrypted_text.encode())
    return plain.decode()


def mask_api_key(api_key: str) -> str:
    """
    Mask an API key for display.
    Shows first 6 and last 4 characters only.
    Example: ABCDEF...WXYZ
    """
    if not api_key or len(api_key) < 12:
        return "****"
    return f"{api_key[:6]}...{api_key[-4:]}"
