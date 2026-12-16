package qr.sain.myapp.model

import java.util.Locale

enum class AppLanguage(
    val code: String,
    val nativeName: String,
    val shortCode: String,
    val isRtl: Boolean,
    val intlTag: String
) {
    FR("fr", "Français", "FR", false, "fr-FR"),
    EN("en", "English", "EN", false, "en-US"),
    ES("es", "Español", "ES", false, "es-ES"),
    DE("de", "Deutsch", "DE", false, "de-DE"),
    IT("it", "Italiano", "IT", false, "it-IT"),
    PT("pt", "Português", "PT", false, "pt-BR"),
    NL("nl", "Nederlands", "NL", false, "nl-NL"),
    PL("pl", "Polski", "PL", false, "pl-PL"),
    UK("uk", "Українська", "UK", false, "uk-UA"),
    RU("ru", "Русский", "RU", false, "ru-RU"),
    TR("tr", "Türkçe", "TR", false, "tr-TR"),
    AR("ar", "العربية", "AR", true, "ar-SA"),
    UR("ur", "اردو", "UR", true, "ur-PK"),
    HI("hi", "हिन्दी", "HI", false, "hi-IN"),
    BN("bn", "বাংলা", "BN", false, "bn-BD"),
    KM("km", "ភាសាខ្មែរ", "KM", false, "km-KH"),
    TH("th", "ไทย", "TH", false, "th-TH"),
    VI("vi", "Tiếng Việt", "VI", false, "vi-VN"),
    ID("id", "Bahasa Indonesia", "ID", false, "id-ID"),
    MS("ms", "Bahasa Melayu", "MS", false, "ms-MY"),
    ZH("zh", "中文", "ZH", false, "zh-CN"),
    JA("ja", "日本語", "JA", false, "ja-JP"),
    KO("ko", "한국어", "KO", false, "ko-KR"),
    SW("sw", "Kiswahili", "SW", false, "sw-KE");

    companion object {
        fun fromCode(raw: String?): AppLanguage? {
            if (raw.isNullOrBlank()) return null
            val rawBase = raw.trim().lowercase(Locale.US).substringBefore('-').substringBefore('_')
            val base = if (rawBase == "in") "id" else rawBase
            return entries.firstOrNull { it.code == base }
        }

        fun detectSystem(): AppLanguage {
            val sysLang = Locale.getDefault().language
            return fromCode(sysLang) ?: EN
        }
    }
}

enum class ThemePreference(val code: String) {
    AUTO("auto"),
    LIGHT("light"),
    DARK("dark")
}

enum class VerdictLevel {
    SAFE,
    SUSPICIOUS,
    MALICIOUS
}

enum class CheckStatus {
    PASS,
    WARN,
    FAIL,
    UNAVAILABLE
}

enum class CheckCategory {
    THREAT_FEED,
    DNS,
    DOMAIN,
    REDIRECT,
    HEURISTIC,
    PAYLOAD
}

enum class PayloadKind {
    URL,
    WIFI,
    SMS,
    TEL,
    EMAIL,
    PAYMENT,
    INTENT,
    SCRIPT,
    VCARD,
    TEXT
}

data class SecurityCheck(
    val id: String,
    val source: String,
    val category: CheckCategory,
    val status: CheckStatus,
    val title: String,
    val detail: String,
    val latencyMs: Long? = null
)

data class RedirectHop(
    val url: String,
    val host: String,
    val statusCode: Int
)

data class WifiDetails(
    val ssid: String,
    val encryption: String,
    val hidden: Boolean
)

data class AnalysisResult(
    val id: String,
    val analyzedAt: String,
    val rawContent: String,
    val payloadKind: PayloadKind,
    val verdict: VerdictLevel,
    val riskScore: Int,
    val summary: String,
    val recommendation: String,
    val initialUrl: String? = null,
    val finalUrl: String? = null,
    val finalHost: String? = null,
    val registrableDomain: String? = null,
    val domainAgeDays: Int? = null,
    val domainCreatedAt: String? = null,
    val registrar: String? = null,
    val wasShortened: Boolean = false,
    val redirectChain: List<RedirectHop> = emptyList(),
    val wifiDetails: WifiDetails? = null,
    val checks: List<SecurityCheck> = emptyList(),
    val freeSourcesUsed: List<String> = emptyList()
)
