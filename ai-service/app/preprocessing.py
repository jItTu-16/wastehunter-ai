import cv2
import numpy as np

from app.config import get_settings


def decode_image(image_bytes: bytes) -> np.ndarray:
    array = np.frombuffer(image_bytes, dtype=np.uint8)
    image = cv2.imdecode(array, cv2.IMREAD_COLOR)
    if image is None:
        raise ValueError("Could not decode image bytes — file is not a valid image.")
    return image


def resize_to_max_dim(image: np.ndarray, max_dim: int) -> np.ndarray:
    height, width = image.shape[:2]
    longest_edge = max(height, width)
    if longest_edge <= max_dim:
        return image

    scale = max_dim / longest_edge
    new_size = (int(width * scale), int(height * scale))
    return cv2.resize(image, new_size, interpolation=cv2.INTER_AREA)


def denoise(image: np.ndarray) -> np.ndarray:
    return cv2.fastNlMeansDenoisingColored(image, None, h=6, hColor=6, templateWindowSize=7, searchWindowSize=21)


def preprocess(image_bytes: bytes) -> np.ndarray:
    """Decode -> resize -> denoise. Returns a BGR uint8 array ready for detection/analysis."""
    settings = get_settings()
    image = decode_image(image_bytes)
    image = resize_to_max_dim(image, settings.max_image_dim)
    image = denoise(image)
    return image
