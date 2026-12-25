import re

SUPPORTED_LANGUAGES = {
    "en": "English",
    "ta": "Tamil",
    "hi": "Hindi",
    "es": "Spanish",
    "fr": "French",
}

_SPANISH_MARKERS = {
    "hola", "gracias", "por", "favor", "qué", "como", "cómo", "está", "buenos", "días",
    "necesito", "ayuda", "documento", "puede", "puedes", "hacer", "español", "sobre",
}
_FRENCH_MARKERS = {
    "bonjour", "merci", "s'il", "vous", "plaît", "comment", "est-ce", "avec", "pour",
    "besoin", "aide", "français", "pouvez", "salut", "quel", "quelle", "aujourd'hui",
}


def detect_language(text: str) -> str:
    """Detect language among English (en), Tamil (ta), Hindi (hi), Spanish (es), and French (fr)."""
    if not text:
        return "en"

    # Script-based detection for Tamil and Hindi (Devanagari)
    if re.search(r"[\u0B80-\u0BFF]", text):
        return "ta"
    if re.search(r"[\u0900-\u097F]", text):
        return "hi"

    tokens = set(re.findall(r"[a-zA-Záéíóúüñàâçèêëîïôûù]+", text.lower()))
    es_hits = len(tokens & _SPANISH_MARKERS) + len(re.findall(r"[¿¡ñ]", text.lower()))
    fr_hits = len(tokens & _FRENCH_MARKERS) + len(re.findall(r"[çœæàâèêëîïôûù]", text.lower()))

    if es_hits > fr_hits and es_hits >= 1:
        return "es"
    if fr_hits > es_hits and fr_hits >= 1:
        return "fr"
    return "en"


def get_language_name(code: str) -> str:
    return SUPPORTED_LANGUAGES.get(code, "English")
