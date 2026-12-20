"""Grounded, multilingual assistant retrieval for FogShield."""
import re
from typing import Any, Dict, List, Optional

ASSISTANT_KNOWLEDGE_BASE: Dict[str, Dict[str, Any]] = {
    "visibility": {
        "en": "Visibility tiers are research indicators: below 50 m is severe, below 200 m is dense, and below 500 m is moderate. Open-Meteo visibility is a model estimate, not an official road-closure order.",
        "hi": "दृश्यता स्तर शोध संकेत हैं: 50 मीटर से कम गंभीर, 200 मीटर से कम घना और 500 मीटर से कम मध्यम कोहरा है। Open-Meteo का आंकड़ा मॉडल अनुमान है, आधिकारिक सड़क-बंदी आदेश नहीं।",
        "hinglish": "Visibility tiers yahan research indicators hain: 50 m se kam severe, 200 m se kam dense, aur 500 m se kam moderate fog. Open-Meteo model estimate deta hai, official road-closure order nahi.",
        "sources": ["https://open-meteo.com/", "https://mausam.imd.gov.in/"],
    },
    "imd": {
        "en": "Official fog warnings and district advisories are published by IMD Mausam. FogShield does not have an automated live IMD warning feed, so please check the official portal for current notices.",
        "hi": "आधिकारिक कोहरा चेतावनियां और जिला परामर्श IMD Mausam जारी करता है। FogShield में स्वचालित लाइव IMD चेतावनी फ़ीड नहीं है; ताज़ा सूचना के लिए आधिकारिक पोर्टल देखें।",
        "hinglish": "Official fog warnings aur district advisories IMD Mausam publish karta hai. FogShield ka live IMD feed connected nahi hai, isliye current notices ke liye official portal check karein.",
        "sources": ["https://mausam.imd.gov.in/"],
    },
    "morth": {
        "en": "The MoRTH research series is incomplete: 2012–2013 are missing, 2014–2015 are partial, later entries are preliminary, and 2026 is pending. Missing values are left blank rather than estimated.",
        "hi": "MoRTH शोध श्रृंखला अधूरी है: 2012–2013 अनुपलब्ध, 2014–2015 आंशिक, बाद के आंकड़े प्रारंभिक और 2026 लंबित है। अनुपलब्ध मानों का अनुमान नहीं लगाया गया है।",
        "hinglish": "MoRTH research series complete nahi hai: 2012–2013 missing, 2014–2015 partial, baad ke records preliminary, aur 2026 pending hai. Missing values estimate karke nahi bhare gaye.",
        "sources": ["https://morth.nic.in/"],
    },
    "privacy": {
        "en": "Journey briefs are stored on your device rather than listed from an unauthenticated server. You can clear the app’s local SQLite data in Settings & Privacy.",
        "hi": "यात्रा ब्रीफ बिना प्रमाणीकरण वाले सर्वर पर सूचीबद्ध नहीं होते; वे आपके डिवाइस पर रखे जाते हैं। Settings & Privacy में स्थानीय SQLite डेटा साफ़ किया जा सकता है।",
        "hinglish": "Journey briefs aapke device par store hote hain, kisi public server list mein nahi. Settings & Privacy se local SQLite data kabhi bhi clear kar sakte hain.",
        "sources": ["https://nhai.gov.in/"],
    },
    "highways": {
        "en": "FogShield lists selected northern India corridors, including Yamuna Expressway, Agra–Lucknow Expressway, NH-27, NH-19, and NH-44. Map markers are approximate corridor references, not verified crash locations.",
        "hi": "FogShield उत्तर भारत के कुछ मार्ग दिखाता है, जैसे यमुना एक्सप्रेसवे, आगरा–लखनऊ एक्सप्रेसवे, NH-27, NH-19 और NH-44। मानचित्र के बिंदु अनुमानित कॉरिडोर संदर्भ हैं, सत्यापित दुर्घटना-स्थल नहीं।",
        "hinglish": "FogShield kuch northern India corridors list karta hai—Yamuna Expressway, Agra–Lucknow Expressway, NH-27, NH-19 aur NH-44. Map markers approximate corridor references hain, verified crash locations nahi.",
        "sources": ["https://nhai.gov.in/"],
    },
    "replay": {
        "en": "Replay is a retrospective, qualitative view of historical case studies for research and learning. It does not predict incidents or claim that a particular outcome could have been prevented.",
        "hi": "Replay शोध और सीखने के लिए पुराने मामलों का गुणात्मक, पिछला विश्लेषण है। यह घटनाओं की भविष्यवाणी या दुर्घटना रोकने का दावा नहीं करता।",
        "hinglish": "Replay historical case studies ka retrospective, qualitative view hai—research aur learning ke liye. Yeh incidents predict ya crash prevention claim nahi karta.",
        "sources": ["https://morth.nic.in/"],
    },
    "competitors": {
        "en": "FogShield is a supplementary planning tool. It does not replace IMD Mausam, NHAI, Rajmargyatra, iRAD/eDAR, or navigation services.",
        "hi": "FogShield यात्रा योजना में सहायक है; यह IMD Mausam, NHAI, Rajmargyatra, iRAD/eDAR या नेविगेशन सेवाओं का विकल्प नहीं है।",
        "hinglish": "FogShield trip planning mein ek supplementary tool hai. Yeh IMD Mausam, NHAI, Rajmargyatra, iRAD/eDAR ya navigation services ko replace nahi karta.",
        "sources": ["https://mausam.imd.gov.in/", "https://nhai.gov.in/", "https://irad.parivahan.gov.in/"],
    },
    "emergency": {
        "en": "For a highway emergency in India, call 1033 (NHAI Highway Helpline) or 112 (National Emergency Helpline). FogShield cannot contact or dispatch emergency services.",
        "hi": "भारत में राजमार्ग आपात स्थिति में 1033 (NHAI हेल्पलाइन) या 112 (राष्ट्रीय आपात हेल्पलाइन) पर कॉल करें। FogShield आपातकालीन सेवाओं से संपर्क नहीं कर सकता।",
        "hinglish": "India mein highway emergency ho to 1033 (NHAI) ya 112 (National Emergency Helpline) par call karein. FogShield emergency services ko dispatch nahi kar sakta.",
        "sources": ["https://nhai.gov.in/"],
    },
    "ml": {
        "en": "FogShield does not currently report crash-probability model metrics. Exposure-normalized training data is not sufficient, so the risk research fallback is transparent and rule-based.",
        "hi": "FogShield अभी दुर्घटना-संभावना मॉडल के मेट्रिक्स नहीं दिखाता। पर्याप्त exposure-normalized प्रशिक्षण डेटा उपलब्ध नहीं है, इसलिए शोध फ़ॉलबैक पारदर्शी नियम-आधारित है।",
        "hinglish": "FogShield abhi crash-probability model metrics report nahi karta. Exposure-normalized training data kaafi nahi hai, isliye research fallback transparent rule-based hai.",
        "sources": ["https://morth.nic.in/"],
    },
}

ALIASES = {
    "visibility": ("visibility", "fog", "mist", "दृश्यता", "कोहरा", "धुंध", "low vis"),
    "imd": ("imd", "warning", "alert", "advisory", "चेतावनी", "मौसम विभाग", "mausam"),
    "morth": ("morth", "accident", "crash", "fatalit", "दुर्घटना", "हादसा", "मृत्यु"),
    "privacy": ("privacy", "sqlite", "data storage", "गोपनीयता", "डेटा"),
    "highways": ("highway", "corridor", "expressway", "nh-27", "nh-19", "nh-44", "मार्ग", "राजमार्ग", "map", "marker", "coordinate", "hotspot", "location"),
    "replay": ("replay", "case study", "historical", "timeline", "इतिहास", "पुराना मामला"),
    "competitors": ("competitor", "replace", "alternative", "comparison", "विकल्प", "तुलना"),
    "emergency": ("emergency", "helpline", "1033", "112", "आपात", "मदद"),
    "ml": ("model", "machine learning", "accuracy", "prediction", "metrics", "एआई", "सटीकता"),
}
HINGLISH_WORDS = ("kya", "kaise", "hai", "hain", "batao", "mujhe", "mera", "meri", "ko", "ka", "ki")
FOLLOW_UP = re.compile(r"\b(it|that|this|more|also|and|what about|tell me more|explain|aur|iska|uska|yeh|woh|aur batao)\b", re.I)
GREETINGS = re.compile(r"^\s*(hi|hello|hey|namaste|नमस्ते|नमस्कार)[!. ]*$", re.I)


def _detect_domain(topic: str) -> Optional[str]:
    normalized = topic.casefold()
    if any(term in normalized for term in ("map", "marker", "coordinate", "hotspot", "location")):
        return "highways"
    for domain, aliases in ALIASES.items():
        if any(alias in normalized for alias in aliases):
            return domain
    return None


def answer_topic(
    topic: str,
    language: str = "en",
    conversation: Optional[List[Dict[str, Any]]] = None,
) -> Dict[str, Any]:
    text = (topic or "").strip()
    turns = conversation or []
    is_hi_script = bool(re.search(r"[\u0900-\u097f]", text))
    is_hinglish = not is_hi_script and any(
        re.search(rf"\b{re.escape(word)}\b", text.casefold()) for word in HINGLISH_WORDS
    )
    style = "hinglish" if is_hinglish else "hi" if language.casefold().startswith("hi") or is_hi_script else "en"

    if GREETINGS.match(text):
        greeting = {
            "en": "Hi! I can help with fog visibility, official warnings, corridor information, historical cases, privacy, and emergency contacts. What would you like to know?",
            "hi": "नमस्ते! मैं कोहरे की दृश्यता, आधिकारिक चेतावनियों, मार्गों, पुराने मामलों, गोपनीयता और आपातकालीन संपर्कों के बारे में बता सकता हूँ। आप क्या जानना चाहेंगे?",
            "hinglish": "Namaste! Main fog visibility, official warnings, corridors, historical cases, privacy aur emergency contacts ke baare mein bata sakta hoon. Aap kya jaan-na chahenge?",
        }[style]
        return {"domain": "greeting", "explanation": greeting, "sources": [], "response_mode": "rule-based"}

    domain_key = _detect_domain(text)
    if domain_key is None and turns and FOLLOW_UP.search(text):
        previous_domain = str(turns[-1].get("domain") or "")
        domain_key = previous_domain if previous_domain in ASSISTANT_KNOWLEDGE_BASE else None
    if domain_key is None:
        prompt = {
            "en": "I can help with fog visibility, IMD warnings, MoRTH accident data, highway corridors, Replay case studies, privacy, emergency contacts, and model status. Which one should we explore?",
            "hi": "मैं दृश्यता, IMD चेतावनियों, MoRTH दुर्घटना डेटा, राजमार्गों, Replay मामलों, गोपनीयता, आपातकालीन संपर्क और मॉडल स्थिति में मदद कर सकता हूँ। आप किस विषय पर पूछना चाहेंगे?",
            "hinglish": "Main visibility, IMD warnings, MoRTH accident data, corridors, Replay cases, privacy, emergency contacts aur model status mein help kar sakta hoon. Kis topic se shuru karein?",
        }[style]
        return {"domain": "unsupported", "explanation": prompt, "sources": [], "response_mode": "rule-based"}

    entry = ASSISTANT_KNOWLEDGE_BASE[domain_key]
    answer = entry[style]
    if domain_key != "emergency":
        follow_up = {
            "en": "Would you like me to explain how this appears in FogShield?",
            "hi": "क्या आप जानना चाहेंगे कि यह FogShield में कैसे दिखता है?",
            "hinglish": "Kya aap jaan-na chahenge ki yeh FogShield mein kaise dikhta hai?",
        }[style]
        answer = f"{answer}\n\n{follow_up}"
    return {
        "domain": domain_key,
        "explanation": answer,
        "sources": list(entry["sources"]),
        "response_mode": "rule-based",
    }
