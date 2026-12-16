package qr.sain.myapp.data

import android.content.Context
import qr.sain.myapp.i18n.Translations
import qr.sain.myapp.model.AnalysisResult
import qr.sain.myapp.model.AppLanguage
import qr.sain.myapp.model.CheckCategory
import qr.sain.myapp.model.CheckStatus
import qr.sain.myapp.model.PayloadKind
import qr.sain.myapp.model.RedirectHop
import qr.sain.myapp.model.SecurityCheck
import qr.sain.myapp.model.ThemePreference
import qr.sain.myapp.model.VerdictLevel
import qr.sain.myapp.model.WifiDetails
import qr.sain.myapp.qr.QrCornerStyle
import qr.sain.myapp.qr.QrDotStyle
import qr.sain.myapp.qr.QrEccLevel
import qr.sain.myapp.qr.QrLogoMode
import qr.sain.myapp.qr.QrPreset
import qr.sain.myapp.qr.QrStudioEngine
import qr.sain.myapp.qr.QrStyleConfig
import org.json.JSONArray
import org.json.JSONObject

class HistoryStore(context: Context) {
    private val prefs = context.getSharedPreferences("qrsain_prefs_v1", Context.MODE_PRIVATE)

    fun loadLanguagePreference(): String {
        val savedPref = prefs.getString("lang_pref", null)
        if (savedPref == "auto") return "auto"
        AppLanguage.fromCode(savedPref)?.let { return it.code }
        val legacy = prefs.getString("lang", null)
        AppLanguage.fromCode(legacy)?.let { return it.code }
        return "auto"
    }

    fun saveLanguagePreference(pref: String) {
        val normalized = if (pref == "auto") "auto" else AppLanguage.fromCode(pref)?.code ?: "auto"
        prefs.edit().putString("lang_pref", normalized).apply()
    }

    fun resolveLanguage(pref: String): AppLanguage {
        if (pref == "auto") return AppLanguage.detectSystem()
        return AppLanguage.fromCode(pref) ?: AppLanguage.detectSystem()
    }

    fun loadLanguage(): AppLanguage = resolveLanguage(loadLanguagePreference())

    fun saveLanguage(lang: AppLanguage) {
        saveLanguagePreference(lang.code)
    }

    fun loadThemePreference(): ThemePreference {
        val saved = prefs.getString("theme_mode", null)
        return when (saved) {
            ThemePreference.AUTO.code -> ThemePreference.AUTO
            ThemePreference.LIGHT.code -> ThemePreference.LIGHT
            ThemePreference.DARK.code -> ThemePreference.DARK
            else -> if (prefs.contains("dark_theme")) {
                if (prefs.getBoolean("dark_theme", false)) ThemePreference.DARK else ThemePreference.LIGHT
            } else {
                ThemePreference.AUTO
            }
        }
    }

    fun saveThemePreference(pref: ThemePreference) {
        prefs.edit().putString("theme_mode", pref.code).apply()
    }

    fun loadReadingComfort(): Boolean = prefs.getBoolean("reading_comfort", false)

    fun saveReadingComfort(enabled: Boolean) {
        prefs.edit().putBoolean("reading_comfort", enabled).apply()
    }

    fun loadHistory(): List<AnalysisResult> {
        val raw = prefs.getString("history_json", null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    add(fromJson(arr.getJSONObject(i)))
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveHistory(items: List<AnalysisResult>) {
        val arr = JSONArray()
        items.take(30).forEach { arr.put(toJson(it)) }
        prefs.edit().putString("history_json", arr.toString()).apply()
    }

    fun buildCsv(items: List<AnalysisResult>, lang: AppLanguage): String {
        val header = Translations.get(lang).csvHeader
        val sb = StringBuilder(header).append('\n')
        for (item in items) {
            val row = listOf(
                item.analyzedAt,
                item.payloadKind.name.lowercase(),
                item.verdict.name.lowercase(),
                item.riskScore.toString(),
                item.finalHost.orEmpty(),
                item.finalUrl.orEmpty(),
                item.rawContent,
                item.summary
            ).joinToString(",") { cell ->
                val firstChar = cell.firstOrNull()
                val safeCell = if (firstChar == '=' || firstChar == '+' || firstChar == '-' || firstChar == '@' || firstChar == '\t' || firstChar == '\r') {
                    "'$cell"
                } else {
                    cell
                }
                "\"${safeCell.replace("\"", "\"\"")}\""
            }
            sb.append(row).append('\n')
        }
        return sb.toString()
    }

    private fun toJson(r: AnalysisResult): JSONObject = JSONObject().apply {
        put("id", r.id)
        put("analyzedAt", r.analyzedAt)
        put("rawContent", r.rawContent)
        put("payloadKind", r.payloadKind.name)
        put("verdict", r.verdict.name)
        put("riskScore", r.riskScore)
        put("summary", r.summary)
        put("recommendation", r.recommendation)
        put("initialUrl", r.initialUrl)
        put("finalUrl", r.finalUrl)
        put("finalHost", r.finalHost)
        put("registrableDomain", r.registrableDomain)
        put("domainAgeDays", r.domainAgeDays)
        put("domainCreatedAt", r.domainCreatedAt)
        put("registrar", r.registrar)
        put("wasShortened", r.wasShortened)
        put("redirectChain", JSONArray().apply {
            r.redirectChain.forEach { hop ->
                put(JSONObject().apply {
                    put("url", hop.url)
                    put("host", hop.host)
                    put("statusCode", hop.statusCode)
                })
            }
        })
        r.wifiDetails?.let { wifi ->
            put("wifiDetails", JSONObject().apply {
                put("ssid", wifi.ssid)
                put("encryption", wifi.encryption)
                put("hidden", wifi.hidden)
            })
        }
        put("checks", JSONArray().apply {
            r.checks.forEach { c ->
                put(JSONObject().apply {
                    put("id", c.id)
                    put("source", c.source)
                    put("category", c.category.name)
                    put("status", c.status.name)
                    put("title", c.title)
                    put("detail", c.detail)
                    put("latencyMs", c.latencyMs)
                })
            }
        })
        put("freeSourcesUsed", JSONArray(r.freeSourcesUsed))
    }

    private fun fromJson(o: JSONObject): AnalysisResult {
        val hops = buildList {
            val arr = o.optJSONArray("redirectChain") ?: JSONArray()
            for (i in 0 until arr.length()) {
                val h = arr.getJSONObject(i)
                add(RedirectHop(h.getString("url"), h.getString("host"), h.getInt("statusCode")))
            }
        }
        val wifiObj = o.optJSONObject("wifiDetails")
        val wifi = wifiObj?.let {
            WifiDetails(
                ssid = it.getString("ssid"),
                encryption = it.getString("encryption"),
                hidden = it.optBoolean("hidden", false)
            )
        }
        val checks = buildList {
            val arr = o.optJSONArray("checks") ?: JSONArray()
            for (i in 0 until arr.length()) {
                val c = arr.getJSONObject(i)
                add(
                    SecurityCheck(
                        id = c.getString("id"),
                        source = c.getString("source"),
                        category = CheckCategory.valueOf(c.getString("category")),
                        status = CheckStatus.valueOf(c.getString("status")),
                        title = c.getString("title"),
                        detail = c.getString("detail"),
                        latencyMs = if (c.has("latencyMs") && !c.isNull("latencyMs")) c.getLong("latencyMs") else null
                    )
                )
            }
        }
        val sources = buildList {
            val arr = o.optJSONArray("freeSourcesUsed") ?: JSONArray()
            for (i in 0 until arr.length()) add(arr.getString(i))
        }
        return AnalysisResult(
            id = o.getString("id"),
            analyzedAt = o.getString("analyzedAt"),
            rawContent = o.getString("rawContent"),
            payloadKind = PayloadKind.valueOf(o.getString("payloadKind")),
            verdict = VerdictLevel.valueOf(o.getString("verdict")),
            riskScore = o.getInt("riskScore"),
            summary = o.getString("summary"),
            recommendation = o.getString("recommendation"),
            initialUrl = o.optNullableString("initialUrl"),
            finalUrl = o.optNullableString("finalUrl"),
            finalHost = o.optNullableString("finalHost"),
            registrableDomain = o.optNullableString("registrableDomain"),
            domainAgeDays = if (o.has("domainAgeDays") && !o.isNull("domainAgeDays")) o.getInt("domainAgeDays") else null,
            domainCreatedAt = o.optNullableString("domainCreatedAt"),
            registrar = o.optNullableString("registrar"),
            wasShortened = o.optBoolean("wasShortened", false),
            redirectChain = hops,
            wifiDetails = wifi,
            checks = checks,
            freeSourcesUsed = sources
        )
    }

    private fun JSONObject.optNullableString(key: String): String? =
        if (isNull(key)) null else optString(key, "").ifEmpty { null }

    fun loadCustomQrPresets(): List<QrPreset> {
        val raw = prefs.getString("qr_studio_presets_v1", null) ?: return emptyList()
        return try {
            val arr = JSONArray(raw)
            buildList {
                for (i in 0 until arr.length()) {
                    val item = arr.optJSONObject(i) ?: continue
                    val id = item.optString("id", "").take(48)
                    val name = item.optString("name", "").take(32)
                    val cfg = item.optJSONObject("config") ?: continue
                    if (id.isEmpty() || name.isEmpty()) continue

                    val dotStyle = enumValueOrDefault(cfg.optString("dotStyle"), QrDotStyle.SQUARE)
                    val cornerStyle = enumValueOrDefault(cfg.optString("cornerStyle"), QrCornerStyle.SQUARE)
                    val ecc = enumValueOrDefault(cfg.optString("ecc"), QrEccLevel.M)
                    val logoMode = enumValueOrDefault(cfg.optString("logoMode"), QrLogoMode.NONE)
                    val rawLogoUri = cfg.optNullableString("customLogoDataUri")
                    val safeLogoUri = if (rawLogoUri != null && rawLogoUri.startsWith("data:image/") && rawLogoUri.length <= 512_000) {
                        rawLogoUri
                    } else {
                        null
                    }

                    add(
                        QrPreset(
                            id = id,
                            name = name,
                            config = QrStyleConfig(
                                fgColor = QrStudioEngine.normalizeHexColor(cfg.optString("fgColor"), "#0F172A"),
                                bgColor = QrStudioEngine.normalizeHexColor(cfg.optString("bgColor"), "#FFFFFF"),
                                transparentBg = cfg.optBoolean("transparentBg", false),
                                dotStyle = dotStyle,
                                cornerStyle = cornerStyle,
                                margin = cfg.optInt("margin", 2).coerceIn(1, 6),
                                ecc = ecc,
                                logoMode = if (logoMode == QrLogoMode.CUSTOM && safeLogoUri == null) QrLogoMode.NONE else logoMode,
                                customLogoDataUri = safeLogoUri,
                                logoScale = cfg.optDouble("logoScale", 0.22).toFloat().coerceIn(0.14f, 0.28f),
                                frameEnabled = cfg.optBoolean("frameEnabled", false),
                                frameText = cfg.optString("frameText", "QR Sain").take(32),
                                frameColor = QrStudioEngine.normalizeHexColor(cfg.optString("frameColor"), "#0F172A"),
                                frameTextColor = QrStudioEngine.normalizeHexColor(cfg.optString("frameTextColor"), "#FFFFFF")
                            )
                        )
                    )
                }
            }
        } catch (_: Exception) {
            emptyList()
        }
    }

    fun saveCustomQrPresets(presets: List<QrPreset>) {
        val arr = JSONArray()
        presets.take(12).forEach { preset ->
            val cfg = preset.config
            arr.put(
                JSONObject().apply {
                    put("id", preset.id.take(48))
                    put("name", preset.name.take(32))
                    put(
                        "config",
                        JSONObject().apply {
                            put("fgColor", cfg.fgColor)
                            put("bgColor", cfg.bgColor)
                            put("transparentBg", cfg.transparentBg)
                            put("dotStyle", cfg.dotStyle.name)
                            put("cornerStyle", cfg.cornerStyle.name)
                            put("margin", cfg.margin)
                            put("ecc", cfg.ecc.name)
                            put("logoMode", cfg.logoMode.name)
                            put("customLogoDataUri", cfg.customLogoDataUri)
                            put("logoScale", cfg.logoScale.toDouble())
                            put("frameEnabled", cfg.frameEnabled)
                            put("frameText", cfg.frameText.take(32))
                            put("frameColor", cfg.frameColor)
                            put("frameTextColor", cfg.frameTextColor)
                        }
                    )
                }
            )
        }
        prefs.edit().putString("qr_studio_presets_v1", arr.toString()).apply()
    }

    private inline fun <reified T : Enum<T>> enumValueOrDefault(raw: String, fallback: T): T =
        enumValues<T>().firstOrNull { it.name == raw } ?: fallback
}
