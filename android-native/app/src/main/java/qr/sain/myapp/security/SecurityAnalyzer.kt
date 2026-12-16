package qr.sain.myapp.security

import qr.sain.myapp.i18n.AnalyzerLocales
import qr.sain.myapp.model.AnalysisResult
import qr.sain.myapp.model.AppLanguage
import qr.sain.myapp.model.CheckCategory
import qr.sain.myapp.model.CheckStatus
import qr.sain.myapp.model.PayloadKind
import qr.sain.myapp.model.RedirectHop
import qr.sain.myapp.model.SecurityCheck
import qr.sain.myapp.model.VerdictLevel
import qr.sain.myapp.model.WifiDetails
import android.util.Base64
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.async
import kotlinx.coroutines.coroutineScope
import kotlinx.coroutines.withContext
import okhttp3.FormBody
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONArray
import org.json.JSONObject
import java.io.ByteArrayOutputStream
import java.net.Inet4Address
import java.net.Inet6Address
import java.net.InetAddress
import java.net.URLEncoder
import java.text.DateFormat
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.TimeZone
import java.util.UUID
import java.util.concurrent.TimeUnit
import kotlin.math.max
import kotlin.math.min

object SecurityAnalyzer {

    private val client: OkHttpClient = OkHttpClient.Builder()
        .followRedirects(false)
        .followSslRedirects(false)
        .connectTimeout(4, TimeUnit.SECONDS)
        .readTimeout(4, TimeUnit.SECONDS)
        .writeTimeout(4, TimeUnit.SECONDS)
        .build()

    private val apiClient: OkHttpClient = OkHttpClient.Builder()
        .followRedirects(true)
        .followSslRedirects(true)
        .connectTimeout(5, TimeUnit.SECONDS)
        .readTimeout(5, TimeUnit.SECONDS)
        .writeTimeout(5, TimeUnit.SECONDS)
        .build()

    private val dnsClient: OkHttpClient = OkHttpClient.Builder()
        .followRedirects(true)
        .followSslRedirects(true)
        .connectTimeout(2800, TimeUnit.MILLISECONDS)
        .readTimeout(2800, TimeUnit.MILLISECONDS)
        .callTimeout(3200, TimeUnit.MILLISECONDS)
        .build()

    private val shortenerDomains = setOf(
        "bit.ly", "tinyurl.com", "t.co", "ow.ly", "is.gd", "buff.ly",
        "qrco.de", "me-qr.com", "qr.ae", "rb.gy", "cutt.ly", "shorturl.at",
        "tiny.cc", "lnkd.in", "goo.gl", "rebrand.ly", "s.id", "clck.ru",
        "v.gd", "short.io", "bl.ink", "u.to"
    )

    private val riskyTlds = setOf(
        "zip", "mov", "xyz", "top", "click", "cfd", "tk", "ml", "ga",
        "cf", "gq", "work", "icu", "buzz", "loan", "rest", "quest",
        "sbs", "shop", "monster"
    )

    private val multiPartSuffixes = setOf(
        "co.uk", "org.uk", "gov.uk", "ac.uk", "com.au", "net.au", "org.au",
        "gouv.fr", "asso.fr", "com.br", "co.jp", "ne.jp", "or.jp",
        "com.mx", "com.cn", "co.in", "co.za"
    )

    private data class BrandRule(
        val name: String,
        val keywords: List<String>,
        val officialDomains: List<String>
    )

    private data class Quadruple<A, B, C, D>(
        val first: A,
        val second: B,
        val third: C,
        val fourth: D
    )

    private val protectedBrands = listOf(
        BrandRule("PayPal", listOf("paypal"), listOf("paypal.com", "paypal.fr", "paypal.me")),
        BrandRule("Ameli / Assurance Maladie", listOf("ameli", "carte-vitale", "cartevitale"), listOf("ameli.fr")),
        BrandRule("Impôts.gouv", listOf("impots", "dgfip"), listOf("impots.gouv.fr", "gouv.fr")),
        BrandRule("ANTAI / Amendes", listOf("antai", "amendes"), listOf("antai.gouv.fr", "amendes.gouv.fr")),
        BrandRule("FranceConnect", listOf("franceconnect"), listOf("franceconnect.gouv.fr")),
        BrandRule("CAF", listOf("caf-fr", "allocations-familiales"), listOf("caf.fr")),
        BrandRule("La Poste", listOf("laposte"), listOf("laposte.fr", "lapostemobile.fr")),
        BrandRule("Chronopost", listOf("chronopost"), listOf("chronopost.fr")),
        BrandRule("Colissimo", listOf("colissimo"), listOf("laposte.fr", "colissimo.fr")),
        BrandRule("DHL", listOf("dhl"), listOf("dhl.com", "dhl.fr")),
        BrandRule("UPS", listOf("ups-delivery", "ups-colis"), listOf("ups.com")),
        BrandRule("FedEx", listOf("fedex"), listOf("fedex.com")),
        BrandRule("Doctolib", listOf("doctolib"), listOf("doctolib.fr", "doctolib.com")),
        BrandRule("SNCF", listOf("sncf", "oui-sncf"), listOf("sncf.com", "sncf-connect.com")),
        BrandRule("Orange", listOf("orange-fr", "espace-orange"), listOf("orange.fr", "orange.com")),
        BrandRule("SFR", listOf("sfr-fr", "espace-sfr"), listOf("sfr.fr")),
        BrandRule("Free", listOf("free-mobile", "espace-free"), listOf("free.fr")),
        BrandRule("Bouygues", listOf("bouyguestelecom"), listOf("bouyguestelecom.fr")),
        BrandRule("BNP Paribas", listOf("bnpparibas", "mabanque-bnp"), listOf("bnpparibas", "mabanque.bnpparibas")),
        BrandRule("Société Générale", listOf("societegenerale", "sg-particuliers"), listOf("societegenerale.fr", "sg.fr")),
        BrandRule("Crédit Agricole", listOf("credit-agricole", "creditagricole"), listOf("credit-agricole.fr")),
        BrandRule("BoursoBank", listOf("boursorama", "boursobank"), listOf("boursobank.com", "boursorama.com")),
        BrandRule("Revolut", listOf("revolut"), listOf("revolut.com")),
        BrandRule("Amazon", listOf("amazon"), listOf("amazon.fr", "amazon.com", "amzn.to")),
        BrandRule("Apple", listOf("apple-id", "icloud", "apple-support"), listOf("apple.com", "icloud.com")),
        BrandRule("Microsoft", listOf("microsoft", "office365", "onedrive"), listOf("microsoft.com", "live.com", "office.com", "onedrive.com")),
        BrandRule("Google", listOf("google-security", "accounts-google"), listOf("google.com", "google.fr", "accounts.google.com", "goo.gl")),
        BrandRule("Netflix", listOf("netflix"), listOf("netflix.com")),
        BrandRule("Binance", listOf("binance"), listOf("binance.com")),
        BrandRule("Coinbase", listOf("coinbase"), listOf("coinbase.com")),
        BrandRule(
            "AT&T",
            listOf("att-rss", "att-help", "att-login", "att-support", "att-verify", "att-billing", "attbilling", "attlogin"),
            listOf("att.com", "att.net")
        )
    )

    private val phishingKeywords = listOf(
        "login", "signin", "verify", "verification", "confirm", "remboursement",
        "amende", "infraction", "colis", "livraison", "douane", "suspend",
        "suspended", "security", "securite", "mise-a-jour", "update",
        "billing", "facture", "wallet", "auth", "unlock", "urgent", "vital"
    )

    private fun JSONObject.optCleanString(key: String): String =
        if (isNull(key)) "" else optString(key, "").trim()

    private fun JSONArray.optCleanString(index: Int): String =
        if (isNull(index)) "" else optString(index, "").trim()

    private fun nowIso(): String {
        val sdf = SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss'Z'", Locale.US)
        sdf.timeZone = TimeZone.getTimeZone("UTC")
        return sdf.format(Date())
    }

    private fun isIpLiteral(host: String): Boolean {
        val clean = host.removePrefix("[").removeSuffix("]")
        val ipv4 = Regex("""^\d{1,3}(\.\d{1,3}){3}$""")
        return ipv4.matches(clean) || clean.contains(":")
    }

    private fun isPrivateOrReserved(addr: InetAddress): Boolean {
        if (addr.isAnyLocalAddress || addr.isLoopbackAddress || addr.isLinkLocalAddress ||
            addr.isSiteLocalAddress || addr.isMulticastAddress
        ) {
            return true
        }
        if (addr is Inet4Address) {
            val b = addr.address
            val first = b[0].toInt() and 0xFF
            val second = b[1].toInt() and 0xFF
            if (first == 0 || first == 10 || first == 127) return true
            if (first == 100 && second in 64..127) return true
            if (first == 169 && second == 254) return true
            if (first == 172 && second in 16..31) return true
            if (first == 192 && second == 168) return true
            if (first >= 224) return true
        }
        if (addr is Inet6Address) {
            val b = addr.address
            val w0 = ((b[0].toInt() and 0xFF) shl 8) or (b[1].toInt() and 0xFF)
            val w1 = ((b[2].toInt() and 0xFF) shl 8) or (b[3].toInt() and 0xFF)
            val w2 = ((b[4].toInt() and 0xFF) shl 8) or (b[5].toInt() and 0xFF)
            // fc00::/7 (ULA), fe80::/10 (link-local), fec0::/10 (site-local), ff00::/8 (multicast)
            if ((w0 and 0xFE00) == 0xFC00 || (w0 and 0xFFC0) == 0xFE80 || (w0 and 0xFFC0) == 0xFEC0 || (w0 and 0xFF00) == 0xFF00) {
                return true
            }
            // 64:ff9b::/96 NAT64 & 2002::/16 6to4 embedded IPv4 checks
            if (w0 == 0x0064 && w1 == 0xFF9B) {
                val embedded = InetAddress.getByAddress(byteArrayOf(b[12], b[13], b[14], b[15]))
                if (embedded is Inet4Address && isPrivateOrReserved(embedded)) return true
            }
            if (w0 == 0x2002) {
                val embedded = InetAddress.getByAddress(byteArrayOf(b[2], b[3], b[4], b[5]))
                if (embedded is Inet4Address && isPrivateOrReserved(embedded)) return true
            }
        }
        return false
    }

    private data class TargetSafety(
        val safe: Boolean,
        val reason: String? = null,
        val isNxDomain: Boolean = false
    )

    private fun assertPublicTarget(url: HttpUrl, lang: AppLanguage): TargetSafety {
        val msg = AnalyzerLocales.get(lang)
        if (url.scheme != "http" && url.scheme != "https") {
            return TargetSafety(
                safe = false,
                reason = msg.disallowedProtocol(url.scheme)
            )
        }
        val host = url.host.lowercase(Locale.US)
        if (host.isEmpty() || host == "localhost" || host.endsWith(".local") || host.endsWith(".internal")) {
            return TargetSafety(
                safe = false,
                reason = msg.localHostBlocked
            )
        }
        return try {
            val records = InetAddress.getAllByName(host)
            if (records.isEmpty()) {
                TargetSafety(
                    safe = false,
                    isNxDomain = true,
                    reason = msg.unableResolveDomain
                )
            } else if (records.any { isPrivateOrReserved(it) }) {
                TargetSafety(
                    safe = false,
                    reason = msg.domainResolvesPrivateIp
                )
            } else {
                TargetSafety(safe = true)
            }
        } catch (_: Exception) {
            TargetSafety(
                safe = false,
                isNxDomain = true,
                reason = msg.nxdomainDetail
            )
        }
    }

    private fun getRegistrableDomain(hostname: String): String {
        val clean = hostname.lowercase(Locale.US).trimEnd('.')
        if (isIpLiteral(clean)) return clean
        val parts = clean.split('.').filter { it.isNotEmpty() }
        if (parts.size <= 2) return clean
        val lastTwo = "${parts[parts.size - 2]}.${parts[parts.size - 1]}"
        return if (multiPartSuffixes.contains(lastTwo) && parts.size >= 3) {
            "${parts[parts.size - 3]}.$lastTwo"
        } else {
            lastTwo
        }
    }

    private fun normalizeLookalikes(input: String): String =
        input.lowercase(Locale.US)
            .replace('0', 'o')
            .replace('1', 'l')
            .replace('3', 'e')
            .replace('5', 's')
            .replace("rn", "m")
            .replace("vv", "w")

    private fun levenshtein(a: String, b: String): Int {
        val m = a.length
        val n = b.length
        val dp = Array(m + 1) { IntArray(n + 1) }
        for (i in 0..m) dp[i][0] = i
        for (j in 0..n) dp[0][j] = j
        for (i in 1..m) {
            for (j in 1..n) {
                val cost = if (a[i - 1] == b[j - 1]) 0 else 1
                dp[i][j] = min(min(dp[i - 1][j] + 1, dp[i][j - 1] + 1), dp[i - 1][j - 1] + cost)
            }
        }
        return dp[m][n]
    }

    private fun matchesOfficialDomain(host: String, officialDomains: List<String>): Boolean {
        val clean = host.lowercase(Locale.US)
        return officialDomains.any { d -> clean == d || clean.endsWith(".$d") }
    }

    private data class TraceResult(
        val finalUrl: HttpUrl,
        val hops: List<RedirectHop>,
        val blockedReason: String? = null,
        val isNxDomain: Boolean = false
    )

    private fun traceRedirectsSafely(initialUrl: HttpUrl, lang: AppLanguage): TraceResult {
        val hops = mutableListOf<RedirectHop>()
        var current = initialUrl

        for (i in 0 until 6) {
            val safety = assertPublicTarget(current, lang)
            if (!safety.safe) {
                return TraceResult(current, hops, safety.reason, safety.isNxDomain)
            }
            try {
                var req = Request.Builder()
                    .url(current)
                    .head()
                    .header("User-Agent", "QRSain-Android/1.0")
                    .build()
                var resp = client.newCall(req).execute()
                var code = resp.code
                if (code == 405 || code == 501) {
                    resp.close()
                    req = Request.Builder()
                        .url(current)
                        .get()
                        .header("User-Agent", "QRSain-Android/1.0")
                        .header("Range", "bytes=0-0")
                        .build()
                    resp = client.newCall(req).execute()
                    code = resp.code
                }
                val location = resp.header("Location")
                resp.close()

                hops.add(RedirectHop(current.toString(), current.host, code))
                if (code in 300..399 && !location.isNullOrBlank()) {
                    val next = current.resolve(location) ?: break
                    if (next.toString() == current.toString()) break
                    current = next
                    continue
                }
                break
            } catch (_: Exception) {
                break
            }
        }
        return TraceResult(current, hops)
    }

    private fun queryJsonWithStatus(url: String, headers: Map<String, String> = emptyMap()): Pair<Int, String?> {
        val builder = Request.Builder()
            .url(url)
            .get()
            .header("User-Agent", "QRSain-Android/2.0 (RDAP Security Lookup)")
        headers.forEach { (k, v) -> builder.header(k, v) }
        return apiClient.newCall(builder.build()).execute().use { resp ->
            resp.code to if (resp.isSuccessful) resp.body?.string() else null
        }
    }

    private fun queryJson(url: String, headers: Map<String, String> = emptyMap()): String? {
        return queryJsonWithStatus(url, headers).second
    }

    private fun queryDnsJson(url: String): JSONObject? {
        return try {
            val req = Request.Builder()
                .url(url)
                .get()
                .header("Accept", "application/dns-json")
                .header("User-Agent", "QRSain-Android/2.0 (DNS Security Lookup)")
                .build()
            dnsClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return null
                val body = resp.body?.string() ?: return null
                JSONObject(body)
            }
        } catch (_: Exception) {
            null
        }
    }

    private data class DnsWireResult(val rcode: Int, val ips: List<String>)

    private data class DnsLookupOutcome(
        val checks: List<SecurityCheck>,
        val scoreDelta: Int,
        val activeSources: List<String>
    )

    private fun buildDnsWireQuery(hostname: String): ByteArray? {
        val clean = hostname.trim().trimEnd('.')
        if (clean.isEmpty() || clean.length > 253) return null
        val out = ByteArrayOutputStream()
        out.write(byteArrayOf(0x12, 0x34, 0x01, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00))
        for (label in clean.split('.')) {
            val bytes = label.toByteArray(Charsets.US_ASCII)
            if (bytes.isEmpty() || bytes.size > 63) return null
            out.write(bytes.size)
            out.write(bytes)
        }
        out.write(byteArrayOf(0x00, 0x00, 0x01, 0x00, 0x01))
        return out.toByteArray()
    }

    private fun skipDnsWireName(buf: ByteArray, startOffset: Int): Int {
        var offset = startOffset
        var steps = 0
        while (offset < buf.size && steps < 128) {
            val len = buf[offset].toInt() and 0xFF
            if (len == 0) return offset + 1
            if ((len and 0xC0) == 0xC0) {
                return if (offset + 2 <= buf.size) offset + 2 else buf.size
            }
            offset += 1 + len
            steps++
        }
        return buf.size
    }

    private fun parseDnsWireResponse(buf: ByteArray): DnsWireResult? {
        if (buf.size < 12) return null
        val rcode = buf[3].toInt() and 0x0F
        val qdcount = ((buf[4].toInt() and 0xFF) shl 8) or (buf[5].toInt() and 0xFF)
        val ancount = ((buf[6].toInt() and 0xFF) shl 8) or (buf[7].toInt() and 0xFF)
        var offset = 12

        for (i in 0 until qdcount) {
            if (offset >= buf.size) break
            offset = skipDnsWireName(buf, offset)
            offset += 4
        }

        val ips = mutableListOf<String>()
        for (i in 0 until ancount) {
            if (offset + 10 > buf.size) break
            offset = skipDnsWireName(buf, offset)
            if (offset + 10 > buf.size) break
            val rtype = ((buf[offset].toInt() and 0xFF) shl 8) or (buf[offset + 1].toInt() and 0xFF)
            val rdlen = ((buf[offset + 8].toInt() and 0xFF) shl 8) or (buf[offset + 9].toInt() and 0xFF)
            offset += 10
            if (offset + rdlen > buf.size) break
            if (rtype == 1 && rdlen == 4) {
                val ip = "${buf[offset].toInt() and 0xFF}.${buf[offset + 1].toInt() and 0xFF}.${buf[offset + 2].toInt() and 0xFF}.${buf[offset + 3].toInt() and 0xFF}"
                ips.add(ip)
            } else if (rtype == 28 && rdlen == 16) {
                val allZero = (0 until 16).all { buf[offset + it].toInt() == 0 }
                if (allZero) ips.add("::")
            }
            offset += rdlen
        }
        return DnsWireResult(rcode, ips)
    }

    private fun queryDnsWire(endpoint: String, wireQuery: ByteArray): DnsWireResult? {
        return try {
            val encoded = Base64.encodeToString(wireQuery, Base64.URL_SAFE or Base64.NO_PADDING or Base64.NO_WRAP)
            val req = Request.Builder()
                .url("$endpoint?dns=$encoded")
                .get()
                .header("Accept", "application/dns-message")
                .header("User-Agent", "QRSain-Android/2.0 (DNS Security Lookup)")
                .build()
            dnsClient.newCall(req).execute().use { resp ->
                if (!resp.isSuccessful) return null
                val raw = resp.body?.bytes() ?: return null
                parseDnsWireResponse(raw)
            }
        } catch (_: Exception) {
            null
        }
    }

    private suspend fun checkSecurityDnsResolvers(
        hostname: String,
        lang: AppLanguage
    ): DnsLookupOutcome = coroutineScope {
        val msg = AnalyzerLocales.get(lang)
        val start = System.currentTimeMillis()
        val encoded = URLEncoder.encode(hostname, "UTF-8")
        val wireQuery = buildDnsWireQuery(hostname)

        val cfStdDef = async(Dispatchers.IO) {
            queryDnsJson("https://cloudflare-dns.com/dns-query?name=$encoded&type=A")
        }
        val googleStdDef = async(Dispatchers.IO) {
            queryDnsJson("https://dns.google/resolve?name=$encoded&type=A")
        }
        val cfSecDef = async(Dispatchers.IO) {
            queryDnsJson("https://security.cloudflare-dns.com/dns-query?name=$encoded&type=A")
        }
        val q9Def = async(Dispatchers.IO) {
            queryDnsJson("https://dns.quad9.net:5053/dns-query?name=$encoded&type=A")
        }
        val dns4euDef = async(Dispatchers.IO) {
            wireQuery?.let { queryDnsWire("https://protective.joindns4.eu/dns-query", it) }
        }
        val controldDef = async(Dispatchers.IO) {
            wireQuery?.let { queryDnsWire("https://freedns.controld.com/p1", it) }
        }

        val cfStdJson = cfStdDef.await()
        val googleStdJson = googleStdDef.await()
        val cfSecJson = cfSecDef.await()
        val q9Json = q9Def.await()
        val dns4euWire = dns4euDef.await()
        val controldWire = controldDef.await()

        val latency = System.currentTimeMillis() - start

        val stdIps = mutableSetOf<String>()
        listOfNotNull(cfStdJson, googleStdJson).forEach { stdObj ->
            val ans = stdObj.optJSONArray("Answer")
            if (ans != null) {
                for (i in 0 until ans.length()) {
                    val d = ans.getJSONObject(i).optCleanString("data")
                    if (d.isNotEmpty() && d != "0.0.0.0" && d != "::") stdIps.add(d)
                }
            }
        }
        val stdHasIp = stdIps.isNotEmpty()

        val checks = mutableListOf<SecurityCheck>()
        val activeSources = mutableListOf<String>()
        var scoreDelta = 0

        // 1. Cloudflare Security DNS (1.1.1.2)
        if (cfSecJson != null) {
            val ans = cfSecJson.optJSONArray("Answer")
            var blockedZero = false
            if (ans != null) {
                for (i in 0 until ans.length()) {
                    val d = ans.getJSONObject(i).optCleanString("data")
                    if (d == "0.0.0.0" || d == "::") blockedZero = true
                }
            }
            val blockedComment = (cfSecJson.optJSONArray("Comment")?.toString() ?: "").lowercase(Locale.US).contains("block")
            val blockedNx = stdHasIp && cfSecJson.optInt("Status", 0) == 3
            val blocked = blockedZero || blockedComment || blockedNx
            val sourceName = "Cloudflare Security DNS (1.1.1.2)"
            activeSources.add(sourceName)
            if (blocked) scoreDelta += 65
            checks.add(
                SecurityCheck(
                    id = "cloudflare-sec-dns",
                    source = sourceName,
                    category = CheckCategory.DNS,
                    status = if (blocked) CheckStatus.FAIL else CheckStatus.PASS,
                    title = if (blocked) msg.cfBlockedTitle else msg.cfPassTitle,
                    detail = if (blocked) msg.cfBlockedDetail(hostname) else msg.cfPassDetail(hostname),
                    latencyMs = latency
                )
            )
        }

        // 2. Quad9 Threat DNS (9.9.9.9)
        if (q9Json != null) {
            val ans = q9Json.optJSONArray("Answer")
            var q9HasIp = false
            if (ans != null) {
                for (i in 0 until ans.length()) {
                    val d = ans.getJSONObject(i).optCleanString("data")
                    if (d.isNotEmpty() && d != "0.0.0.0") q9HasIp = true
                }
            }
            val blocked = stdHasIp && (q9Json.optInt("Status", 0) == 3 || !q9HasIp)
            val sourceName = "Quad9 Threat DNS (9.9.9.9)"
            activeSources.add(sourceName)
            if (blocked) scoreDelta += 55
            checks.add(
                SecurityCheck(
                    id = "quad9-dns",
                    source = sourceName,
                    category = CheckCategory.DNS,
                    status = if (blocked) CheckStatus.FAIL else CheckStatus.PASS,
                    title = if (blocked) msg.q9BlockedTitle else msg.q9PassTitle,
                    detail = if (blocked) msg.q9BlockedDetail(hostname) else msg.q9PassDetail(hostname),
                    latencyMs = latency
                )
            )
        }

        // 3. DNS4EU Protective (EU)
        if (dns4euWire != null) {
            val hasZero = dns4euWire.ips.any { it == "0.0.0.0" || it == "::" }
            val hasSinkhole = dns4euWire.ips.contains("51.15.69.11") && !stdIps.contains("51.15.69.11")
            val hasValidIp = dns4euWire.ips.any { it != "0.0.0.0" && it != "::" && it != "51.15.69.11" }
            val blocked = hasZero || hasSinkhole || (stdHasIp && (dns4euWire.rcode == 3 || !hasValidIp))
            val sourceName = "DNS4EU Protective (EU)"
            activeSources.add(sourceName)
            if (blocked) scoreDelta += 60
            checks.add(
                SecurityCheck(
                    id = "dns4eu-dns",
                    source = sourceName,
                    category = CheckCategory.DNS,
                    status = if (blocked) CheckStatus.FAIL else CheckStatus.PASS,
                    title = (if (blocked) msg.q9BlockedTitle else msg.q9PassTitle).replace("Quad9", "DNS4EU"),
                    detail = (if (blocked) msg.q9BlockedDetail(hostname) else msg.q9PassDetail(hostname)).replace("Quad9", "DNS4EU"),
                    latencyMs = latency
                )
            )
        }

        // 4. Control D Malware DNS (p1)
        if (controldWire != null) {
            val hasZero = controldWire.ips.any { it == "0.0.0.0" || it == "::" }
            val hasValidIp = controldWire.ips.any { it != "0.0.0.0" && it != "::" }
            val blocked = hasZero || (stdHasIp && (controldWire.rcode == 3 || !hasValidIp))
            val sourceName = "Control D Malware DNS"
            activeSources.add(sourceName)
            if (blocked) scoreDelta += 55
            checks.add(
                SecurityCheck(
                    id = "controld-dns",
                    source = sourceName,
                    category = CheckCategory.DNS,
                    status = if (blocked) CheckStatus.FAIL else CheckStatus.PASS,
                    title = (if (blocked) msg.q9BlockedTitle else msg.q9PassTitle).replace("Quad9", "Control D"),
                    detail = (if (blocked) msg.q9BlockedDetail(hostname) else msg.q9PassDetail(hostname)).replace("Quad9", "Control D"),
                    latencyMs = latency
                )
            )
        }

        DnsLookupOutcome(checks = checks, scoreDelta = scoreDelta, activeSources = activeSources)
    }

    private fun checkUrlhaus(targetUrl: String, hostname: String, lang: AppLanguage): SecurityCheck {
        val msg = AnalyzerLocales.get(lang)
        val start = System.currentTimeMillis()
        return try {
            var urlObj: JSONObject? = null
            var hostObj: JSONObject? = null

            try {
                val req = Request.Builder()
                    .url("https://urlhaus-api.abuse.ch/v1/url/")
                    .post(FormBody.Builder().add("url", targetUrl).build())
                    .build()
                client.newCall(req).execute().use { r ->
                    if (r.isSuccessful) urlObj = r.body?.string()?.let { JSONObject(it) }
                }
            } catch (_: Exception) {}

            try {
                val req = Request.Builder()
                    .url("https://urlhaus-api.abuse.ch/v1/host/")
                    .post(FormBody.Builder().add("host", hostname).build())
                    .build()
                client.newCall(req).execute().use { r ->
                    if (r.isSuccessful) hostObj = r.body?.string()?.let { JSONObject(it) }
                }
            } catch (_: Exception) {}

            val latency = System.currentTimeMillis() - start

            val uObj = urlObj
            val hObj = hostObj
            if (uObj?.optCleanString("query_status") == "ok") {
                val threat = uObj.optCleanString("threat").ifEmpty { msg.urlhausThreatFallback }
                SecurityCheck(
                    id = "urlhaus",
                    source = "URLhaus (abuse.ch)",
                    category = CheckCategory.THREAT_FEED,
                    status = CheckStatus.FAIL,
                    title = msg.urlhausFailTitle,
                    detail = msg.urlhausFailDetail(threat),
                    latencyMs = latency
                )
            } else if (hObj?.optCleanString("query_status") == "ok" && hObj.optInt("url_count", 0) > 0) {
                val count = hObj.optInt("url_count", 0)
                SecurityCheck(
                    id = "urlhaus",
                    source = "URLhaus (abuse.ch)",
                    category = CheckCategory.THREAT_FEED,
                    status = CheckStatus.WARN,
                    title = msg.urlhausWarnTitle(count),
                    detail = msg.urlhausWarnDetail(hostname),
                    latencyMs = latency
                )
            } else if (uObj != null || hObj != null) {
                SecurityCheck(
                    id = "urlhaus",
                    source = "URLhaus (abuse.ch)",
                    category = CheckCategory.THREAT_FEED,
                    status = CheckStatus.PASS,
                    title = msg.urlhausPassTitle,
                    detail = msg.urlhausPassDetail,
                    latencyMs = latency
                )
            } else {
                SecurityCheck(
                    id = "urlhaus",
                    source = "URLhaus (abuse.ch)",
                    category = CheckCategory.THREAT_FEED,
                    status = CheckStatus.UNAVAILABLE,
                    title = msg.urlhausUnavailTitle,
                    detail = msg.urlhausUnavailDetail,
                    latencyMs = latency
                )
            }
        } catch (_: Exception) {
            SecurityCheck(
                id = "urlhaus",
                source = "URLhaus (abuse.ch)",
                category = CheckCategory.THREAT_FEED,
                status = CheckStatus.UNAVAILABLE,
                title = msg.urlhausTimeoutTitle,
                detail = msg.urlhausTimeoutDetail,
                latencyMs = System.currentTimeMillis() - start
            )
        }
    }

    @Volatile
    private var openPhishHosts: Set<String> = emptySet()

    @Volatile
    private var openPhishUrls: Set<String> = emptySet()

    @Volatile
    private var openPhishExpiresAt: Long = 0L
    private val openPhishLock = Any()

    private fun getOpenPhishFeed(): Pair<Set<String>, Set<String>> {
        val now = System.currentTimeMillis()
        if (openPhishExpiresAt > now && openPhishHosts.isNotEmpty()) {
            return openPhishHosts to openPhishUrls
        }
        synchronized(openPhishLock) {
            if (openPhishExpiresAt > System.currentTimeMillis() && openPhishHosts.isNotEmpty()) {
                return openPhishHosts to openPhishUrls
            }
            return try {
                val body = queryJson("https://openphish.com/feed.txt", emptyMap())
                    ?: return openPhishHosts to openPhishUrls
                val hosts = HashSet<String>()
                val urls = HashSet<String>()
                body.lineSequence().forEach { line ->
                    val trimmed = line.trim()
                    if (trimmed.isNotEmpty()) {
                        urls.add(trimmed.lowercase(Locale.US))
                        trimmed.toHttpUrlOrNull()?.host?.lowercase(Locale.US)?.let { hosts.add(it) }
                    }
                }
                if (hosts.isNotEmpty()) {
                    openPhishHosts = hosts
                    openPhishUrls = urls
                    openPhishExpiresAt = System.currentTimeMillis() + 15L * 60L * 1000L
                }
                openPhishHosts to openPhishUrls
            } catch (_: Exception) {
                openPhishHosts to openPhishUrls
            }
        }
    }

    private fun checkPhishStats(hostname: String, targetUrl: String, lang: AppLanguage): SecurityCheck {
        val msg = AnalyzerLocales.get(lang)
        val start = System.currentTimeMillis()
        return try {
            val cleanHost = hostname.replace(Regex("[^a-zA-Z0-9.-]"), "").lowercase(Locale.US)
            val (opHosts, opUrls) = getOpenPhishFeed()
            val opExact = opUrls.contains(targetUrl.lowercase(Locale.US))
            val opHost = opHosts.contains(cleanHost)
            if (opExact || opHost) {
                return SecurityCheck(
                    id = "phishstats",
                    source = "OpenPhish · PhishStats Public Feed",
                    category = CheckCategory.THREAT_FEED,
                    status = CheckStatus.FAIL,
                    title = if (opExact) msg.phishStatsFailUrlTitle else msg.phishStatsFailDomainTitle(1),
                    detail = msg.phishStatsFailDetail(cleanHost, "OpenPhish"),
                    latencyMs = System.currentTimeMillis() - start
                )
            }

            val encoded = URLEncoder.encode(cleanHost, "UTF-8")
            val apiUrl = "https://phishstats.info:2096/api/phishing?_where=(url,like,~$encoded~)&_size=5"
            val body = queryJson(apiUrl, mapOf("Accept" to "application/json"))
            val latency = System.currentTimeMillis() - start
            if (body == null) {
                return SecurityCheck(
                    id = "phishstats",
                    source = "PhishStats Public Feed",
                    category = CheckCategory.THREAT_FEED,
                    status = CheckStatus.UNAVAILABLE,
                    title = msg.phishStatsUnavailTitle,
                    detail = msg.phishStatsUnavailDetail,
                    latencyMs = latency
                )
            }
            val arr = JSONArray(body)
            if (arr.length() > 0) {
                var exact = false
                for (i in 0 until arr.length()) {
                    val u = arr.getJSONObject(i).optCleanString("url")
                    if (u.isNotEmpty() && targetUrl.startsWith(u)) exact = true
                }
                val score = arr.getJSONObject(0).optDouble("score", 0.0)
                SecurityCheck(
                    id = "phishstats",
                    source = "PhishStats Public Feed",
                    category = CheckCategory.THREAT_FEED,
                    status = CheckStatus.FAIL,
                    title = if (exact) msg.phishStatsFailUrlTitle else msg.phishStatsFailDomainTitle(arr.length()),
                    detail = msg.phishStatsFailDetail(cleanHost, score.toString()),
                    latencyMs = latency
                )
            } else {
                SecurityCheck(
                    id = "phishstats",
                    source = "PhishStats Public Feed · OpenPhish",
                    category = CheckCategory.THREAT_FEED,
                    status = CheckStatus.PASS,
                    title = msg.phishStatsPassTitle,
                    detail = msg.phishStatsPassDetail(cleanHost),
                    latencyMs = latency
                )
            }
        } catch (_: Exception) {
            SecurityCheck(
                id = "phishstats",
                source = "PhishStats Public Feed",
                category = CheckCategory.THREAT_FEED,
                status = CheckStatus.UNAVAILABLE,
                title = msg.phishStatsTimeoutTitle,
                detail = msg.phishStatsTimeoutDetail,
                latencyMs = System.currentTimeMillis() - start
            )
        }
    }

    private val staticRdapServers = mapOf(
        "com" to "https://rdap.verisign.com/com/v1/",
        "net" to "https://rdap.verisign.com/net/v1/",
        "org" to "https://rdap.publicinterestregistry.org/rdap/",
        "fr" to "https://rdap.nic.fr/",
        "re" to "https://rdap.nic.fr/",
        "yt" to "https://rdap.nic.fr/",
        "pm" to "https://rdap.nic.fr/",
        "wf" to "https://rdap.nic.fr/",
        "tf" to "https://rdap.nic.fr/",
        "xyz" to "https://rdap.centralnic.com/xyz/",
        "shop" to "https://rdap.gmoregistry.net/rdap/",
        "app" to "https://pubapi.registry.google/rdap/",
        "dev" to "https://pubapi.registry.google/rdap/",
        "page" to "https://pubapi.registry.google/rdap/",
        "ai" to "https://rdap.identitydigital.services/rdap/",
        "info" to "https://rdap.identitydigital.services/rdap/",
        "me" to "https://rdap.identitydigital.services/rdap/",
        "uk" to "https://rdap.nominet.uk/uk/",
        "nl" to "https://rdap.sidn.nl/",
        "ca" to "https://rdap.ca.fury.ca/rdap/",
        "au" to "https://rdap.auda.org.au/",
        "br" to "https://rdap.registro.br/",
        "jp" to "https://rdap.jprs.jp/rdap/"
    )

    @Volatile
    private var rdapBootstrapMap: Map<String, List<String>>? = null

    @Volatile
    private var rdapBootstrapExpiresAt: Long = 0L
    private val rdapBootstrapLock = Any()

    private fun getRdapBootstrapMap(): Map<String, List<String>> {
        val now = System.currentTimeMillis()
        val cached = rdapBootstrapMap
        if (cached != null && rdapBootstrapExpiresAt > now) {
            return cached
        }
        synchronized(rdapBootstrapLock) {
            val cachedInside = rdapBootstrapMap
            if (cachedInside != null && rdapBootstrapExpiresAt > System.currentTimeMillis()) {
                return cachedInside
            }
            return try {
                val body = queryJson("https://data.iana.org/rdap/dns.json", mapOf("Accept" to "application/json"))
                    ?: return cachedInside ?: emptyMap()
                val services = JSONObject(body).optJSONArray("services") ?: return cachedInside ?: emptyMap()
                val parsed = HashMap<String, List<String>>(services.length())
                for (i in 0 until services.length()) {
                    val entry = services.optJSONArray(i) ?: continue
                    val tlds = entry.optJSONArray(0) ?: continue
                    val urls = entry.optJSONArray(1) ?: continue
                    val httpsUrls = mutableListOf<String>()
                    val httpUrls = mutableListOf<String>()
                    for (u in 0 until urls.length()) {
                        val s = urls.optCleanString(u)
                        if (s.startsWith("https://")) httpsUrls.add(s)
                        else if (s.startsWith("http://")) httpUrls.add(s)
                    }
                    val ordered = httpsUrls + httpUrls
                    if (ordered.isEmpty()) continue
                    for (tIdx in 0 until tlds.length()) {
                        val tld = tlds.optCleanString(tIdx).lowercase(Locale.US)
                        if (tld.isNotEmpty()) parsed[tld] = ordered
                    }
                }
                if (parsed.isNotEmpty()) {
                    rdapBootstrapMap = parsed
                    rdapBootstrapExpiresAt = System.currentTimeMillis() + 24L * 60L * 60L * 1000L
                }
                parsed
            } catch (_: Exception) {
                cachedInside ?: emptyMap()
            }
        }
    }

    private data class RdapOutcome(
        val check: SecurityCheck,
        val domainAgeDays: Int? = null,
        val domainCreatedAt: String? = null,
        val registrar: String? = null
    )

    private fun parseIsoDateMillis(dateStr: String): Long? {
        var normalized = dateStr.trim()
        // Normalize fractional seconds (.24Z, .53349Z, .791135047Z) to 3 millisecond digits
        normalized = normalized.replace(Regex("""\.(\d+)""")) { m ->
            val frac = m.groupValues[1].padEnd(3, '0').take(3)
            ".$frac"
        }
        // Normalize timezone offsets like +00:00 or -05:00 to +0000 / -0500 for API 24 SimpleDateFormat
        if (normalized.endsWith("Z")) {
            normalized = normalized.dropLast(1) + "+0000"
        } else {
            normalized = normalized.replace(Regex("""([+-]\d{2}):(\d{2})$"""), "$1$2")
        }

        val patterns = listOf(
            "yyyy-MM-dd'T'HH:mm:ss.SSSZ",
            "yyyy-MM-dd'T'HH:mm:ssZ",
            "yyyy-MM-dd'T'HH:mm:ss.SSS",
            "yyyy-MM-dd'T'HH:mm:ss",
            "yyyy-MM-dd"
        )
        for (p in patterns) {
            try {
                val sdf = SimpleDateFormat(p, Locale.US)
                sdf.timeZone = TimeZone.getTimeZone("UTC")
                val d = sdf.parse(normalized)
                if (d != null) return d.time
            } catch (_: Exception) {}
        }
        return null
    }

    private fun extractRegistrationDate(obj: JSONObject): String? {
        val events = obj.optJSONArray("events") ?: return null
        for (i in 0 until events.length()) {
            val e = events.optJSONObject(i) ?: continue
            val action = e.optCleanString("eventAction").lowercase(Locale.US)
            if (action == "registration" || action == "registered") {
                val d = e.optCleanString("eventDate")
                if (d.isNotEmpty()) return d
            }
        }
        return null
    }

    private fun extractRegistrar(entities: JSONArray?): String? {
        if (entities == null) return null
        for (i in 0 until entities.length()) {
            val ent = entities.optJSONObject(i) ?: continue
            val rolesArr = ent.optJSONArray("roles")
            var isRegistrar = false
            if (rolesArr != null) {
                for (r in 0 until rolesArr.length()) {
                    if (rolesArr.optCleanString(r).equals("registrar", ignoreCase = true)) {
                        isRegistrar = true
                        break
                    }
                }
            }
            if (isRegistrar) {
                val vcard = ent.optJSONArray("vcardArray")?.optJSONArray(1)
                if (vcard != null) {
                    for (j in 0 until vcard.length()) {
                        val prop = vcard.optJSONArray(j)
                        if (prop != null && prop.optCleanString(0) == "fn") {
                            val name = prop.optCleanString(3)
                            if (name.isNotEmpty()) return name
                        }
                    }
                }
            }
            val nested = extractRegistrar(ent.optJSONArray("entities"))
            if (nested != null) return nested
        }
        return null
    }

    private fun checkRdapDomainAge(registrableDomain: String, lang: AppLanguage): RdapOutcome {
        val msg = AnalyzerLocales.get(lang)
        val start = System.currentTimeMillis()
        val sourceLabel = msg.rdapSourceLabel

        if (isIpLiteral(registrableDomain)) {
            return RdapOutcome(
                SecurityCheck(
                    id = "rdap",
                    source = sourceLabel,
                    category = CheckCategory.DOMAIN,
                    status = CheckStatus.WARN,
                    title = msg.rdapIpTitle,
                    detail = msg.rdapIpDetail,
                    latencyMs = 0
                )
            )
        }

        return try {
            val tld = registrableDomain.substringAfterLast('.', "").lowercase(Locale.US)
            val bootstrap = getRdapBootstrapMap()
            val candidates = LinkedHashSet<String>()
            bootstrap[tld]?.forEach { candidates.add(it) }
            staticRdapServers[tld]?.let { candidates.add(it) }
            candidates.add("https://rdap.org/")

            val encoded = URLEncoder.encode(registrableDomain, "UTF-8")
            var obj: JSONObject? = null
            var notFoundConfirmed = false

            for (base in candidates) {
                val normalizedBase = if (base.endsWith("/")) base else "$base/"
                val targetUrl = "${normalizedBase}domain/$encoded"
                val isAggregatorFallback = normalizedBase.startsWith("https://rdap.org/")
                try {
                    val (code, body) = queryJsonWithStatus(
                        targetUrl,
                        mapOf("Accept" to "application/rdap+json, application/json")
                    )
                    if (code == 200 && body != null) {
                        obj = JSONObject(body)
                        break
                    }
                    if (code == 404 && !isAggregatorFallback) {
                        notFoundConfirmed = true
                        break
                    }
                } catch (_: Exception) {
                    // Try next candidate RDAP server
                }
            }

            if (notFoundConfirmed) {
                return RdapOutcome(
                    SecurityCheck(
                        id = "rdap",
                        source = sourceLabel,
                        category = CheckCategory.DOMAIN,
                        status = CheckStatus.WARN,
                        title = msg.rdapUnregisteredTitle,
                        detail = msg.rdapUnregisteredDetail(tld, registrableDomain),
                        latencyMs = System.currentTimeMillis() - start
                    )
                )
            }

            if (obj == null) {
                return RdapOutcome(
                    SecurityCheck(
                        id = "rdap",
                        source = sourceLabel,
                        category = CheckCategory.DOMAIN,
                        status = CheckStatus.UNAVAILABLE,
                        title = msg.rdapUnavailableTitle,
                        detail = msg.rdapUnavailableDetail(registrableDomain),
                        latencyMs = System.currentTimeMillis() - start
                    )
                )
            }

            var regDateStr = extractRegistrationDate(obj)
            var registrar = extractRegistrar(obj.optJSONArray("entities"))

            if (regDateStr == null) {
                val links = obj.optJSONArray("links")
                if (links != null) {
                    for (i in 0 until links.length()) {
                        val link = links.optJSONObject(i) ?: continue
                        val rel = link.optCleanString("rel")
                        val href = link.optCleanString("href")
                        val type = link.optCleanString("type")
                        if (rel == "related" && href.startsWith("https://") && (type.isEmpty() || type.contains("rdap"))) {
                            val parsedHref = href.toHttpUrlOrNull()
                            if (parsedHref != null && assertPublicTarget(parsedHref, lang).safe) {
                                try {
                                    val (_, relBody) = queryJsonWithStatus(href, mapOf("Accept" to "application/rdap+json, application/json"))
                                    if (relBody != null) {
                                        val relObj = JSONObject(relBody)
                                        regDateStr = extractRegistrationDate(relObj) ?: regDateStr
                                        registrar = registrar ?: extractRegistrar(relObj.optJSONArray("entities"))
                                        if (regDateStr != null) break
                                    }
                                } catch (_: Exception) {}
                            }
                        }
                    }
                }
            }

            val latency = System.currentTimeMillis() - start
            val createdMs = regDateStr?.let { parseIsoDateMillis(it) }
                ?: return RdapOutcome(
                    SecurityCheck(
                        id = "rdap",
                        source = sourceLabel,
                        category = CheckCategory.DOMAIN,
                        status = CheckStatus.UNAVAILABLE,
                        title = msg.rdapMissingDateTitle,
                        detail = msg.rdapMissingDateDetail(registrableDomain),
                        latencyMs = latency
                    ),
                    registrar = registrar
                )

            val ageDays = max(0, ((System.currentTimeMillis() - createdMs) / 86_400_000L).toInt())
            val dateFmt = DateFormat.getDateInstance(DateFormat.SHORT, Locale.forLanguageTag(lang.intlTag))
            val formattedDate = dateFmt.format(Date(createdMs))

            val check = when {
                ageDays < 30 -> SecurityCheck(
                    id = "rdap",
                    source = sourceLabel,
                    category = CheckCategory.DOMAIN,
                    status = CheckStatus.FAIL,
                    title = msg.rdapBrandNewTitle(ageDays),
                    detail = msg.rdapBrandNewDetail(formattedDate),
                    latencyMs = latency
                )
                ageDays < 180 -> SecurityCheck(
                    id = "rdap",
                    source = sourceLabel,
                    category = CheckCategory.DOMAIN,
                    status = CheckStatus.WARN,
                    title = msg.rdapYoungTitle(ageDays),
                    detail = msg.rdapYoungDetail(formattedDate, registrar),
                    latencyMs = latency
                )
                else -> {
                    val years = ageDays / 365
                    val ageText = if (years >= 1) msg.rdapYearsWord(years) else msg.rdapDaysWord(ageDays)
                    SecurityCheck(
                        id = "rdap",
                        source = sourceLabel,
                        category = CheckCategory.DOMAIN,
                        status = CheckStatus.PASS,
                        title = msg.rdapEstablishedTitle(ageText),
                        detail = msg.rdapEstablishedDetail(formattedDate, registrar),
                        latencyMs = latency
                    )
                }
            }

            RdapOutcome(check, ageDays, regDateStr, registrar)
        } catch (_: Exception) {
            RdapOutcome(
                SecurityCheck(
                    id = "rdap",
                    source = sourceLabel,
                    category = CheckCategory.DOMAIN,
                    status = CheckStatus.UNAVAILABLE,
                    title = msg.rdapErrorTitle,
                    detail = msg.rdapErrorDetail(registrableDomain),
                    latencyMs = System.currentTimeMillis() - start
                )
            )
        }
    }

    private fun runHeuristicChecks(
        url: HttpUrl,
        wasShortened: Boolean,
        lang: AppLanguage
    ): Pair<List<SecurityCheck>, Int> {
        val msg = AnalyzerLocales.get(lang)
        val checks = mutableListOf<SecurityCheck>()
        var scoreDelta = 0
        val localSource = msg.localAnalyzerSource
        val host = url.host.lowercase(Locale.US)
        val fullLower = url.toString().lowercase(Locale.US)
        val registrable = getRegistrableDomain(host)
        val tld = registrable.substringAfterLast('.', "")

        if (url.scheme == "http") {
            scoreDelta += 16
            checks.add(
                SecurityCheck(
                    id = "https-check",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.WARN,
                    title = msg.httpWarnTitle,
                    detail = msg.httpWarnDetail
                )
            )
        } else {
            checks.add(
                SecurityCheck(
                    id = "https-check",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.PASS,
                    title = msg.httpsPassTitle,
                    detail = msg.httpsPassDetail
                )
            )
        }

        if (url.username.isNotEmpty() || url.password.isNotEmpty()) {
            scoreDelta += 38
            checks.add(
                SecurityCheck(
                    id = "userinfo-trick",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.FAIL,
                    title = msg.userinfoTitle,
                    detail = msg.userinfoDetail
                )
            )
        }

        if (isIpLiteral(host)) {
            scoreDelta += 32
            checks.add(
                SecurityCheck(
                    id = "ip-literal",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.FAIL,
                    title = msg.ipLiteralTitle,
                    detail = msg.ipLiteralDetail(host)
                )
            )
        }

        if (host.contains("xn--") || host.any { it.code < 0x20 || it.code > 0x7e }) {
            scoreDelta += 30
            checks.add(
                SecurityCheck(
                    id = "homograph",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.FAIL,
                    title = msg.homographTitle,
                    detail = msg.homographDetail
                )
            )
        }

        val sld = registrable.substringBefore('.')
        val normalizedSld = normalizeLookalikes(sld).replace("-", "")
        val impersonated = mutableListOf<String>()
        val pathLower = url.encodedPath.lowercase(Locale.US)

        for (brand in protectedBrands) {
            if (matchesOfficialDomain(host, brand.officialDomains)) continue
            val keywordMatch = brand.keywords.any { kw -> host.contains(kw) || pathLower.contains(kw) }
            val lookalikeMatch = brand.keywords.any { kw ->
                val cleanKw = kw.replace("-", "")
                if (cleanKw.length < 5) return@any false
                normalizedSld.contains(cleanKw) || levenshtein(normalizedSld, cleanKw) <= 1
            }
            if (keywordMatch || lookalikeMatch) impersonated.add(brand.name)
        }

        if (impersonated.isNotEmpty()) {
            scoreDelta += 42
            checks.add(
                SecurityCheck(
                    id = "brand-impersonation",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.FAIL,
                    title = msg.brandImpersonationTitle(impersonated.take(2).joinToString(", ")),
                    detail = msg.brandImpersonationDetail(impersonated.first(), registrable)
                )
            )
        } else {
            checks.add(
                SecurityCheck(
                    id = "brand-impersonation",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.PASS,
                    title = msg.noBrandTitle,
                    detail = msg.noBrandDetail
                )
            )
        }

        if (riskyTlds.contains(tld)) {
            scoreDelta += 16
            checks.add(
                SecurityCheck(
                    id = "risky-tld",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.WARN,
                    title = msg.riskyTldTitle(tld),
                    detail = msg.riskyTldDetail(tld)
                )
            )
        }

        val matchedKeywords = phishingKeywords.filter { fullLower.contains(it) }
        if (matchedKeywords.size >= 2) {
            scoreDelta += 20
            checks.add(
                SecurityCheck(
                    id = "phishing-keywords",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.WARN,
                    title = msg.phishKeywordsTitle,
                    detail = msg.phishKeywordsDetail(matchedKeywords.take(4).joinToString(", "))
                )
            )
        } else if (matchedKeywords.size == 1 && (riskyTlds.contains(tld) || wasShortened)) {
            scoreDelta += 12
            checks.add(
                SecurityCheck(
                    id = "phishing-keywords",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.WARN,
                    title = msg.phishKeywordSingleTitle(matchedKeywords.first()),
                    detail = msg.phishKeywordSingleDetail
                )
            )
        }

        val dotCount = host.count { it == '.' }
        if (dotCount >= 4) {
            scoreDelta += 12
            checks.add(
                SecurityCheck(
                    id = "subdomain-depth",
                    source = localSource,
                    category = CheckCategory.HEURISTIC,
                    status = CheckStatus.WARN,
                    title = msg.subdomainDepthTitle,
                    detail = msg.subdomainDepthDetail(dotCount + 1)
                )
            )
        }

        return checks to scoreDelta
    }

    private fun classifyNonHttpPayload(
        raw: String,
        lang: AppLanguage,
        id: String,
        analyzedAt: String
    ): AnalysisResult {
        val msg = AnalyzerLocales.get(lang)
        val trimmed = raw.trim()
        val lower = trimmed.lowercase(Locale.US)
        val payloadSource = msg.payloadAnalyzerSource
        val localSourceList = listOf(msg.localPayloadAnalyzerSource)

        return when {
            lower.startsWith("javascript:") || lower.startsWith("data:") || lower.startsWith("vbscript:") -> AnalysisResult(
                id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                payloadKind = PayloadKind.SCRIPT, verdict = VerdictLevel.MALICIOUS, riskScore = 95,
                summary = msg.scriptSummary,
                recommendation = msg.scriptRec,
                checks = listOf(SecurityCheck("payload-script", payloadSource, CheckCategory.PAYLOAD, CheckStatus.FAIL, msg.scriptTitle, msg.scriptDetail)),
                freeSourcesUsed = localSourceList
            )

            lower.startsWith("intent://") -> AnalysisResult(
                id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                payloadKind = PayloadKind.INTENT, verdict = VerdictLevel.MALICIOUS, riskScore = 82,
                summary = msg.intentSummary,
                recommendation = msg.intentRec,
                checks = listOf(SecurityCheck("payload-intent", payloadSource, CheckCategory.PAYLOAD, CheckStatus.FAIL, msg.intentTitle, msg.intentDetail)),
                freeSourcesUsed = localSourceList
            )

            lower.startsWith("wifi:") -> {
                val ssid = Regex("S:([^;]*)", RegexOption.IGNORE_CASE).find(trimmed)?.groupValues?.get(1).orEmpty().ifEmpty { msg.wifiUnknownSsid }
                val encryption = (Regex("T:([^;]*)", RegexOption.IGNORE_CASE).find(trimmed)?.groupValues?.get(1) ?: "nopass").uppercase(Locale.US)
                val hidden = Regex("H:([^;]*)", RegexOption.IGNORE_CASE).find(trimmed)?.groupValues?.get(1)?.equals("true", ignoreCase = true) == true
                val isWeak = encryption == "NOPASS" || encryption == "NONE" || encryption == "WEP"
                AnalysisResult(
                    id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                    payloadKind = PayloadKind.WIFI,
                    verdict = if (isWeak) VerdictLevel.SUSPICIOUS else VerdictLevel.SAFE,
                    riskScore = if (isWeak) 42 else 8,
                    summary = if (isWeak) msg.wifiWeakSummary(ssid) else msg.wifiSafeSummary(ssid),
                    recommendation = if (isWeak) msg.wifiWeakRec else msg.wifiSafeRec,
                    wifiDetails = WifiDetails(ssid, encryption, hidden),
                    checks = listOf(SecurityCheck("payload-wifi", msg.wifiSource, CheckCategory.PAYLOAD, if (isWeak) CheckStatus.WARN else CheckStatus.PASS, msg.wifiTitle(encryption), if (isWeak) msg.wifiWeakDetail else msg.wifiSafeDetail)),
                    freeSourcesUsed = localSourceList
                )
            }

            lower.startsWith("smsto:") || lower.startsWith("sms:") -> AnalysisResult(
                id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                payloadKind = PayloadKind.SMS, verdict = VerdictLevel.SUSPICIOUS, riskScore = 48,
                summary = msg.smsSummary,
                recommendation = msg.smsRec,
                checks = listOf(SecurityCheck("payload-sms", payloadSource, CheckCategory.PAYLOAD, CheckStatus.WARN, msg.smsTitle, msg.smsDetail)),
                freeSourcesUsed = localSourceList
            )

            lower.startsWith("tel:") -> AnalysisResult(
                id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                payloadKind = PayloadKind.TEL, verdict = VerdictLevel.SUSPICIOUS, riskScore = 28,
                summary = msg.telSummary,
                recommendation = msg.telRec,
                checks = listOf(SecurityCheck("payload-tel", payloadSource, CheckCategory.PAYLOAD, CheckStatus.WARN, msg.telTitle, msg.telDetail(trimmed.drop(4)))),
                freeSourcesUsed = localSourceList
            )

            lower.startsWith("upi://") || lower.startsWith("bitcoin:") || lower.startsWith("ethereum:") || lower.startsWith("solana:") -> AnalysisResult(
                id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                payloadKind = PayloadKind.PAYMENT, verdict = VerdictLevel.SUSPICIOUS, riskScore = 45,
                summary = msg.paySummary,
                recommendation = msg.payRec,
                checks = listOf(SecurityCheck("payload-payment", payloadSource, CheckCategory.PAYLOAD, CheckStatus.WARN, msg.payTitle, msg.payDetail)),
                freeSourcesUsed = localSourceList
            )

            lower.startsWith("mailto:") -> AnalysisResult(
                id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                payloadKind = PayloadKind.EMAIL, verdict = VerdictLevel.SAFE, riskScore = 10,
                summary = msg.emailSummary,
                recommendation = msg.emailRec,
                checks = listOf(SecurityCheck("payload-email", payloadSource, CheckCategory.PAYLOAD, CheckStatus.PASS, msg.emailTitle, msg.emailDetail(trimmed.drop(7).substringBefore('?')))),
                freeSourcesUsed = localSourceList
            )

            trimmed.uppercase(Locale.US).startsWith("BEGIN:VCARD") -> AnalysisResult(
                id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                payloadKind = PayloadKind.VCARD, verdict = VerdictLevel.SAFE, riskScore = 5,
                summary = msg.vcardSummary,
                recommendation = msg.vcardRec,
                checks = listOf(SecurityCheck("payload-vcard", payloadSource, CheckCategory.PAYLOAD, CheckStatus.PASS, msg.vcardTitle, msg.vcardDetail)),
                freeSourcesUsed = localSourceList
            )

            else -> AnalysisResult(
                id = id, analyzedAt = analyzedAt, rawContent = trimmed,
                payloadKind = PayloadKind.TEXT, verdict = VerdictLevel.SAFE, riskScore = 0,
                summary = msg.textSummary,
                recommendation = msg.textRec,
                checks = listOf(SecurityCheck("payload-text", payloadSource, CheckCategory.PAYLOAD, CheckStatus.PASS, msg.textTitle, msg.textDetail)),
                freeSourcesUsed = localSourceList
            )
        }
    }

    suspend fun analyzeQrPayload(
        rawContentInput: String,
        lang: AppLanguage,
        onPartialChecks: (List<SecurityCheck>) -> Unit = {}
    ): AnalysisResult =
        withContext(Dispatchers.IO) {
            val msg = AnalyzerLocales.get(lang)
            val rawContent = rawContentInput.trim()
            val id = UUID.randomUUID().toString()
            val analyzedAt = nowIso()

            val looksLikeBareUrl = !Regex("^[a-zA-Z][a-zA-Z0-9+.-]*:").containsMatchIn(rawContent) &&
                !Regex("\\s").containsMatchIn(rawContent) &&
                Regex("^[a-zA-Z0-9-]+(\\.[a-zA-Z0-9-]+)+(/.*)?$").matches(rawContent)

            val candidateUrl = if (looksLikeBareUrl) "https://$rawContent" else rawContent
            val parsedUrl = if (candidateUrl.startsWith("http://", true) || candidateUrl.startsWith("https://", true)) {
                candidateUrl.toHttpUrlOrNull()
            } else {
                null
            }

            if (parsedUrl == null) {
                return@withContext classifyNonHttpPayload(rawContent, lang, id, analyzedAt)
            }

            val liveLock = Any()
            val liveChecks = mutableListOf<SecurityCheck>()
            suspend fun emitLiveChecks(newChecks: List<SecurityCheck>) {
                if (newChecks.isEmpty()) return
                val snapshot = synchronized(liveLock) {
                    for (chk in newChecks) {
                        if (liveChecks.none { it.id == chk.id }) {
                            liveChecks.add(chk)
                        }
                    }
                    liveChecks.toList()
                }
                withContext(Dispatchers.Main) {
                    onPartialChecks(snapshot)
                }
            }

            val initialHost = parsedUrl.host.lowercase(Locale.US)
            val wasShortened = shortenerDomains.contains(initialHost)
            val traceResult = traceRedirectsSafely(parsedUrl, lang)
            val finalUrl = traceResult.finalUrl
            val finalHost = finalUrl.host.lowercase(Locale.US)
            val registrableDomain = getRegistrableDomain(finalHost)

            val checks = mutableListOf<SecurityCheck>()
            var riskScore = 0
            val redirectSource = msg.redirectSource

            if (traceResult.blockedReason != null) {
                if (traceResult.isNxDomain) {
                    riskScore += 14
                    checks.add(SecurityCheck("nxdomain", msg.dnsResSource, CheckCategory.REDIRECT, CheckStatus.WARN, msg.nxdomainTitle, traceResult.blockedReason))
                } else {
                    riskScore += 75
                    checks.add(SecurityCheck("ssrf-target-blocked", msg.safeNetSource, CheckCategory.REDIRECT, CheckStatus.FAIL, msg.ssrfBlockedTitle, traceResult.blockedReason))
                }
            } else if (traceResult.hops.size > 1) {
                val changedDomain = initialHost != finalHost
                val hopCount = traceResult.hops.size - 1
                if (wasShortened) {
                    checks.add(SecurityCheck("redirect-chain", redirectSource, CheckCategory.REDIRECT, if (changedDomain) CheckStatus.WARN else CheckStatus.PASS, msg.shortResolvedTitle(hopCount), msg.shortResolvedDetail(finalHost)))
                } else if (changedDomain) {
                    riskScore += 10
                    checks.add(SecurityCheck("redirect-chain", redirectSource, CheckCategory.REDIRECT, CheckStatus.WARN, msg.crossRedirectTitle(finalHost), msg.crossRedirectDetail(initialHost, finalHost, hopCount)))
                } else {
                    checks.add(SecurityCheck("redirect-chain", redirectSource, CheckCategory.REDIRECT, CheckStatus.PASS, msg.sameDomainRedirectTitle, msg.sameDomainRedirectDetail(finalHost)))
                }
            } else if (wasShortened) {
                riskScore += 18
                checks.add(SecurityCheck("redirect-chain", redirectSource, CheckCategory.REDIRECT, CheckStatus.WARN, msg.shortHiddenTitle, msg.shortHiddenDetail(initialHost)))
            }

            val (heuristicChecks, heuristicDelta) = runHeuristicChecks(finalUrl, wasShortened, lang)
            riskScore += heuristicDelta
            emitLiveChecks(checks + heuristicChecks)

            if (traceResult.blockedReason != null && !traceResult.isNxDomain) {
                checks.addAll(heuristicChecks)
                val clampedBlocked = riskScore.coerceIn(0, 100)
                return@withContext AnalysisResult(
                    id = id,
                    analyzedAt = analyzedAt,
                    rawContent = rawContent,
                    payloadKind = PayloadKind.URL,
                    verdict = VerdictLevel.MALICIOUS,
                    riskScore = clampedBlocked,
                    summary = msg.maliciousSummary(finalHost),
                    recommendation = msg.maliciousRec,
                    initialUrl = parsedUrl.toString(),
                    finalUrl = finalUrl.toString(),
                    finalHost = finalHost,
                    registrableDomain = registrableDomain,
                    wasShortened = wasShortened,
                    redirectChain = traceResult.hops,
                    checks = checks,
                    freeSourcesUsed = listOf(msg.safeNetSource, msg.localHeuristicSource)
                )
            }

            val (dnsRes, urlhausRes, phishStatsRes, rdapRes) = coroutineScope {
                val dnsDef = async {
                    checkSecurityDnsResolvers(finalHost, lang).also { outcome ->
                        emitLiveChecks(outcome.checks)
                    }
                }
                val urlhausDef = async {
                    checkUrlhaus(finalUrl.toString(), finalHost, lang).also { chk ->
                        emitLiveChecks(listOf(chk))
                    }
                }
                val phishDef = async {
                    checkPhishStats(finalHost, finalUrl.toString(), lang).also { chk ->
                        emitLiveChecks(listOf(chk))
                    }
                }
                val rdapDef = async {
                    checkRdapDomainAge(registrableDomain, lang).also { outcome ->
                        emitLiveChecks(listOf(outcome.check))
                    }
                }
                Quadruple(dnsDef.await(), urlhausDef.await(), phishDef.await(), rdapDef.await())
            }

            checks.add(urlhausRes)
            checks.add(phishStatsRes)
            checks.addAll(dnsRes.checks)
            checks.add(rdapRes.check)
            checks.addAll(heuristicChecks)

            if (urlhausRes.status == CheckStatus.FAIL) riskScore += 75
            else if (urlhausRes.status == CheckStatus.WARN) riskScore += 28

            if (phishStatsRes.status == CheckStatus.FAIL) riskScore += 75
            riskScore += dnsRes.scoreDelta
            if (rdapRes.check.status == CheckStatus.FAIL) riskScore += 32
            else if (rdapRes.check.status == CheckStatus.WARN) {
                riskScore += when {
                    rdapRes.domainAgeDays != null -> 12
                    !isIpLiteral(registrableDomain) -> 16
                    else -> 0
                }
            }

            val clampedScore = riskScore.coerceIn(0, 100)
            val verdict = when {
                clampedScore >= 60 -> VerdictLevel.MALICIOUS
                clampedScore >= 25 -> VerdictLevel.SUSPICIOUS
                else -> VerdictLevel.SAFE
            }

            val summary = when (verdict) {
                VerdictLevel.MALICIOUS -> msg.maliciousSummary(finalHost)
                VerdictLevel.SUSPICIOUS -> msg.suspiciousSummary(finalHost)
                VerdictLevel.SAFE -> msg.safeSummary(finalHost)
            }

            val recommendation = when (verdict) {
                VerdictLevel.MALICIOUS -> msg.maliciousRec
                VerdictLevel.SUSPICIOUS -> msg.suspiciousRec
                VerdictLevel.SAFE -> msg.safeRec
            }

            AnalysisResult(
                id = id,
                analyzedAt = analyzedAt,
                rawContent = rawContent,
                payloadKind = PayloadKind.URL,
                verdict = verdict,
                riskScore = clampedScore,
                summary = summary,
                recommendation = recommendation,
                initialUrl = parsedUrl.toString(),
                finalUrl = finalUrl.toString(),
                finalHost = finalHost,
                registrableDomain = registrableDomain,
                domainAgeDays = rdapRes.domainAgeDays,
                domainCreatedAt = rdapRes.domainCreatedAt,
                registrar = rdapRes.registrar,
                wasShortened = wasShortened,
                redirectChain = traceResult.hops,
                checks = checks,
                freeSourcesUsed = listOf(
                    "URLhaus (abuse.ch)",
                    "PhishStats API"
                ) + dnsRes.activeSources + listOf(
                    "RDAP IETF",
                    msg.localHeuristicSource
                )
            )
        }
}
