package qr.sain.myapp.qr

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Paint
import android.graphics.Path
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.graphics.Typeface
import android.net.Uri
import android.util.Base64
import com.google.zxing.EncodeHintType
import com.google.zxing.qrcode.decoder.ErrorCorrectionLevel
import com.google.zxing.qrcode.encoder.ByteMatrix
import com.google.zxing.qrcode.encoder.Encoder
import java.io.ByteArrayOutputStream
import java.io.File
import java.io.FileOutputStream
import java.net.URLEncoder
import java.util.Locale
import java.util.zip.ZipEntry
import java.util.zip.ZipOutputStream
import kotlin.math.max
import kotlin.math.min
import kotlin.math.pow
import kotlin.math.roundToInt
import kotlin.random.Random

enum class PayloadTemplate {
    TEXT,
    WIFI,
    EMAIL,
    SMS,
    VCARD,
    GEO,
    SEPA
}

enum class QrDotStyle {
    SQUARE,
    ROUNDED,
    DOTS,
    DIAMOND
}

enum class QrCornerStyle {
    SQUARE,
    ROUNDED,
    DOT
}

enum class QrEccLevel(val zxing: ErrorCorrectionLevel) {
    L(ErrorCorrectionLevel.L),
    M(ErrorCorrectionLevel.M),
    Q(ErrorCorrectionLevel.Q),
    H(ErrorCorrectionLevel.H)
}

enum class QrLogoMode {
    NONE,
    QR_SAIN,
    CUSTOM
}

data class QrStyleConfig(
    val fgColor: String = "#0F172A",
    val bgColor: String = "#FFFFFF",
    val transparentBg: Boolean = false,
    val dotStyle: QrDotStyle = QrDotStyle.SQUARE,
    val cornerStyle: QrCornerStyle = QrCornerStyle.SQUARE,
    val margin: Int = 2,
    val ecc: QrEccLevel = QrEccLevel.M,
    val logoMode: QrLogoMode = QrLogoMode.NONE,
    val customLogoDataUri: String? = null,
    val logoScale: Float = 0.22f,
    val frameEnabled: Boolean = false,
    val frameText: String = "QR Sain",
    val frameColor: String = "#0F172A",
    val frameTextColor: String = "#FFFFFF"
)

data class QrPreset(
    val id: String,
    val name: String,
    val config: QrStyleConfig
)

enum class BuiltinPresetKey {
    CLASSIC,
    EMERALD,
    MIDNIGHT,
    RUBY
}

data class BuiltinQrPreset(
    val id: String,
    val key: BuiltinPresetKey,
    val previewColor: String,
    val apply: (QrStyleConfig) -> QrStyleConfig
)

data class WifiPayloadInput(
    val ssid: String = "",
    val password: String = "",
    val encryption: String = "WPA",
    val hidden: Boolean = false
)

data class EmailPayloadInput(
    val to: String = "",
    val subject: String = "",
    val body: String = ""
)

data class SmsPayloadInput(
    val isCall: Boolean = false,
    val phone: String = "",
    val message: String = ""
)

data class VcardPayloadInput(
    val firstName: String = "",
    val lastName: String = "",
    val org: String = "",
    val phone: String = "",
    val email: String = "",
    val url: String = ""
)

data class GeoPayloadInput(
    val lat: String = "48.8566",
    val lng: String = "2.3522"
)

data class SepaPayloadInput(
    val name: String = "",
    val iban: String = "",
    val bic: String = "",
    val amount: String = "",
    val reference: String = ""
)

object QrStudioEngine {

    val BUILTIN_PRESETS: List<BuiltinQrPreset> = listOf(
        BuiltinQrPreset(
            id = "classic",
            key = BuiltinPresetKey.CLASSIC,
            previewColor = "#0F172A",
            apply = { prev ->
                prev.copy(
                    fgColor = "#0F172A",
                    bgColor = "#FFFFFF",
                    transparentBg = false,
                    dotStyle = QrDotStyle.SQUARE,
                    cornerStyle = QrCornerStyle.SQUARE,
                    ecc = QrEccLevel.M,
                    logoMode = QrLogoMode.NONE,
                    frameEnabled = false
                )
            }
        ),
        BuiltinQrPreset(
            id = "emerald",
            key = BuiltinPresetKey.EMERALD,
            previewColor = "#064E3B",
            apply = { prev ->
                prev.copy(
                    fgColor = "#064E3B",
                    bgColor = "#FFFFFF",
                    transparentBg = false,
                    dotStyle = QrDotStyle.ROUNDED,
                    cornerStyle = QrCornerStyle.ROUNDED,
                    ecc = QrEccLevel.H,
                    logoMode = QrLogoMode.QR_SAIN,
                    logoScale = 0.22f,
                    frameEnabled = true,
                    frameText = "QR Sain",
                    frameColor = "#064E3B",
                    frameTextColor = "#D1FAE5"
                )
            }
        ),
        BuiltinQrPreset(
            id = "midnight",
            key = BuiltinPresetKey.MIDNIGHT,
            previewColor = "#34D399",
            apply = { prev ->
                prev.copy(
                    fgColor = "#34D399",
                    bgColor = "#0B111A",
                    transparentBg = false,
                    dotStyle = QrDotStyle.DOTS,
                    cornerStyle = QrCornerStyle.DOT,
                    ecc = QrEccLevel.M,
                    logoMode = QrLogoMode.NONE,
                    frameEnabled = false
                )
            }
        ),
        BuiltinQrPreset(
            id = "ruby",
            key = BuiltinPresetKey.RUBY,
            previewColor = "#9F1239",
            apply = { prev ->
                prev.copy(
                    fgColor = "#9F1239",
                    bgColor = "#FFF1F2",
                    transparentBg = false,
                    dotStyle = QrDotStyle.DIAMOND,
                    cornerStyle = QrCornerStyle.ROUNDED,
                    ecc = QrEccLevel.M,
                    logoMode = QrLogoMode.NONE,
                    frameEnabled = false
                )
            }
        )
    )

    val COLOR_SWATCHES_FG = listOf(
        "#0F172A", "#064E3B", "#1E3A8A", "#581C87",
        "#9F1239", "#78350F", "#34D399", "#FFFFFF"
    )

    val COLOR_SWATCHES_BG = listOf(
        "#FFFFFF", "#ECFDF5", "#EFF6FF", "#FAF5FF",
        "#FFF1F2", "#FFFBEB", "#0B111A", "#0F172A"
    )

    private val RANDOM_PALETTES = listOf(
        "#0F172A" to "#FFFFFF",
        "#064E3B" to "#ECFDF5",
        "#1E3A8A" to "#EFF6FF",
        "#581C87" to "#FAF5FF",
        "#9F1239" to "#FFF1F2",
        "#78350F" to "#FFFBEB",
        "#34D399" to "#0B111A",
        "#F8FAFC" to "#0F172A"
    )

    fun createRandomStyleConfig(current: QrStyleConfig): QrStyleConfig {
        val (fg, bg) = RANDOM_PALETTES[Random.nextInt(RANDOM_PALETTES.size)]
        val dot = QrDotStyle.entries[Random.nextInt(QrDotStyle.entries.size)]
        val corner = QrCornerStyle.entries[Random.nextInt(QrCornerStyle.entries.size)]
        return current.copy(
            fgColor = fg,
            bgColor = bg,
            transparentBg = false,
            dotStyle = dot,
            cornerStyle = corner,
            frameColor = fg,
            frameTextColor = bg
        )
    }

    private fun escapeWifiField(value: String): String =
        value.replace(Regex("""([\\;,:"])""")) { "\\${it.value}" }

    fun buildTemplatePayload(
        template: PayloadTemplate,
        textValue: String,
        wifi: WifiPayloadInput,
        email: EmailPayloadInput,
        sms: SmsPayloadInput,
        vcard: VcardPayloadInput,
        geo: GeoPayloadInput,
        sepa: SepaPayloadInput
    ): String = when (template) {
        PayloadTemplate.TEXT -> textValue.trim()
        PayloadTemplate.WIFI -> {
            val ssid = escapeWifiField(wifi.ssid.trim())
            if (ssid.isEmpty()) "" else {
                val enc = wifi.encryption
                val pass = if (enc == "nopass") "" else escapeWifiField(wifi.password)
                val hidden = if (wifi.hidden) "H:true;" else ""
                "WIFI:T:$enc;S:$ssid;P:$pass;$hidden;"
            }
        }
        PayloadTemplate.EMAIL -> {
            val to = email.to.trim()
            if (to.isEmpty()) "" else {
                val parts = mutableListOf<String>()
                if (email.subject.isNotBlank()) {
                    parts += "subject=" + URLEncoder.encode(email.subject.trim(), "UTF-8").replace("+", "%20")
                }
                if (email.body.isNotBlank()) {
                    parts += "body=" + URLEncoder.encode(email.body.trim(), "UTF-8").replace("+", "%20")
                }
                if (parts.isEmpty()) "mailto:$to" else "mailto:$to?${parts.joinToString("&")}"
            }
        }
        PayloadTemplate.SMS -> {
            val phone = sms.phone.trim()
            if (phone.isEmpty()) "" else if (sms.isCall) {
                "tel:$phone"
            } else if (sms.message.isNotBlank()) {
                "smsto:$phone:${sms.message.trim()}"
            } else {
                "smsto:$phone"
            }
        }
        PayloadTemplate.VCARD -> {
            val fn = "${vcard.firstName.trim()} ${vcard.lastName.trim()}".trim()
            if (fn.isEmpty() && vcard.phone.isBlank() && vcard.email.isBlank()) "" else {
                buildList {
                    add("BEGIN:VCARD")
                    add("VERSION:3.0")
                    add("N:${vcard.lastName.trim()};${vcard.firstName.trim()};;;")
                    add("FN:${fn.ifEmpty { vcard.org.trim().ifEmpty { "Contact" } }}")
                    if (vcard.org.isNotBlank()) add("ORG:${vcard.org.trim()}")
                    if (vcard.phone.isNotBlank()) add("TEL;TYPE=CELL:${vcard.phone.trim()}")
                    if (vcard.email.isNotBlank()) add("EMAIL:${vcard.email.trim()}")
                    if (vcard.url.isNotBlank()) add("URL:${vcard.url.trim()}")
                    add("END:VCARD")
                }.joinToString("\n")
            }
        }
        PayloadTemplate.GEO -> {
            val lat = geo.lat.trim()
            val lng = geo.lng.trim()
            if (lat.isEmpty() || lng.isEmpty()) "" else "geo:$lat,$lng"
        }
        PayloadTemplate.SEPA -> {
            val name = sepa.name.trim()
            val iban = sepa.iban.replace(Regex("\\s+"), "").uppercase(Locale.US)
            if (name.isEmpty() || iban.isEmpty()) "" else {
                val bic = sepa.bic.replace(Regex("\\s+"), "").uppercase(Locale.US)
                val rawAmt = sepa.amount.trim().replace(',', '.')
                val parsedAmt = rawAmt.toDoubleOrNull()
                val amountLine = if (parsedAmt != null && parsedAmt.isFinite() && parsedAmt > 0.0) {
                    String.format(Locale.US, "EUR%.2f", parsedAmt)
                } else {
                    ""
                }
                listOf("BCD", "002", "1", "SCT", bic, name, iban, amountLine, "", sepa.reference.trim())
                    .joinToString("\n")
            }
        }
    }

    fun normalizeHexColor(raw: String, fallback: String): String {
        val clean = raw.trim().removePrefix("#")
        return if (Regex("^[0-9a-fA-F]{6}$").matches(clean)) {
            "#${clean.uppercase(Locale.US)}"
        } else {
            fallback
        }
    }

    fun parseColorSafe(hex: String, fallback: Int): Int = try {
        val normalized = normalizeHexColor(hex, "")
        if (normalized.isEmpty()) fallback else Color.parseColor(normalized)
    } catch (_: Exception) {
        fallback
    }

    private fun hexToRgb(hex: String): Triple<Int, Int, Int>? {
        val clean = hex.trim().removePrefix("#")
        if (!Regex("^[0-9a-fA-F]{6}$").matches(clean)) return null
        return Triple(
            clean.substring(0, 2).toInt(16),
            clean.substring(2, 4).toInt(16),
            clean.substring(4, 6).toInt(16)
        )
    }

    private fun relativeLuminance(rgb: Triple<Int, Int, Int>): Double {
        fun lin(v: Int): Double {
            val c = v / 255.0
            return if (c <= 0.03928) c / 12.92 else ((c + 0.055) / 1.055).pow(2.4)
        }
        return 0.2126 * lin(rgb.first) + 0.7152 * lin(rgb.second) + 0.0722 * lin(rgb.third)
    }

    fun getContrastRatio(hexA: String, hexB: String): Double {
        val a = hexToRgb(hexA) ?: return 21.0
        val b = hexToRgb(hexB) ?: return 21.0
        val l1 = relativeLuminance(a)
        val l2 = relativeLuminance(b)
        val lighter = max(l1, l2)
        val darker = min(l1, l2)
        return (lighter + 0.05) / (darker + 0.05)
    }

    fun encodeMatrix(content: String, ecc: QrEccLevel): ByteMatrix? {
        if (content.isBlank()) return null
        return try {
            val hints = mapOf(EncodeHintType.CHARACTER_SET to "UTF-8")
            Encoder.encode(content, ecc.zxing, hints).matrix
        } catch (_: Exception) {
            null
        }
    }

    private fun isFinderArea(row: Int, col: Int, size: Int): Boolean {
        val topLeft = row < 7 && col < 7
        val topRight = row < 7 && col >= size - 7
        val bottomLeft = row >= size - 7 && col < 7
        return topLeft || topRight || bottomLeft
    }

    private data class CutoutBounds(val start: Int, val end: Int)

    private fun getLogoCutoutBounds(size: Int, style: QrStyleConfig): CutoutBounds? {
        val hasLogo = style.logoMode == QrLogoMode.QR_SAIN ||
            (style.logoMode == QrLogoMode.CUSTOM && !style.customLogoDataUri.isNullOrBlank())
        if (!hasLogo) return null
        val logoModules = max(5, (size * style.logoScale.coerceIn(0.14f, 0.28f)).roundToInt())
        val padded = if (logoModules % 2 == size % 2) logoModules else logoModules + 1
        val start = (size - padded) / 2
        return CutoutBounds(start, start + padded)
    }

    fun decodeLogoDataUri(dataUri: String?): Bitmap? {
        if (dataUri.isNullOrBlank() || !dataUri.startsWith("data:image/")) return null
        val commaIdx = dataUri.indexOf(',')
        if (commaIdx <= 0 || commaIdx >= dataUri.length - 1) return null
        val header = dataUri.substring(0, commaIdx)
        if (!header.contains(";base64", ignoreCase = true)) return null
        return try {
            val bytes = Base64.decode(dataUri.substring(commaIdx + 1), Base64.DEFAULT)
            BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
        } catch (_: Exception) {
            null
        }
    }

    fun compressImageUriToDataUri(context: Context, uri: Uri): String? {
        return try {
            val boundsOpts = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, boundsOpts)
            }
            val rawW = boundsOpts.outWidth
            val rawH = boundsOpts.outHeight
            if (rawW <= 0 || rawH <= 0) return null

            var sampleSize = 1
            while (rawW / sampleSize > 512 || rawH / sampleSize > 512) {
                sampleSize *= 2
            }

            val decodeOpts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
            val decoded = context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, decodeOpts)
            } ?: return null

            val maxDim = max(decoded.width, decoded.height)
            val scaled = if (maxDim > 256) {
                val ratio = 256f / maxDim.toFloat()
                val targetW = max(1, (decoded.width * ratio).roundToInt())
                val targetH = max(1, (decoded.height * ratio).roundToInt())
                Bitmap.createScaledBitmap(decoded, targetW, targetH, true).also {
                    if (it !== decoded) decoded.recycle()
                }
            } else {
                decoded
            }

            val out = ByteArrayOutputStream()
            scaled.compress(Bitmap.CompressFormat.PNG, 95, out)
            scaled.recycle()
            val encoded = Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
            "data:image/png;base64,$encoded"
        } catch (_: Exception) {
            null
        }
    }

    fun renderQrBitmap(
        matrix: ByteMatrix,
        style: QrStyleConfig,
        pxSize: Int = 1024,
        forceOpaqueBg: Boolean = false,
        customLogoBitmap: Bitmap? = null
    ): Bitmap {
        val size = matrix.width
        val margin = style.margin.coerceIn(0, 8)
        val totalUnits = size + margin * 2
        val frameActive = style.frameEnabled && style.frameText.isNotBlank()
        val frameUnits = if (frameActive) max(4.4f, totalUnits * 0.16f) else 0f
        val unitPx = pxSize.toFloat() / totalUnits.toFloat()
        val canvasHeight = max(pxSize, ((totalUnits + frameUnits) * unitPx).roundToInt())

        val bitmap = Bitmap.createBitmap(pxSize, canvasHeight, Bitmap.Config.ARGB_8888)
        val canvas = Canvas(bitmap)

        val fgInt = parseColorSafe(style.fgColor, Color.parseColor("#0F172A"))
        val bgInt = if (style.transparentBg && forceOpaqueBg) {
            Color.WHITE
        } else {
            parseColorSafe(style.bgColor, Color.WHITE)
        }
        val frameInt = parseColorSafe(style.frameColor, Color.parseColor("#0F172A"))
        val frameTextInt = parseColorSafe(style.frameTextColor, Color.WHITE)

        val fillPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply { this.style = Paint.Style.FILL }
        val strokePaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
            this.style = Paint.Style.STROKE
            strokeWidth = unitPx
            color = fgInt
        }

        if (frameUnits > 0f) {
            fillPaint.color = frameInt
            val outerRect = RectF(0f, 0f, pxSize.toFloat(), canvasHeight.toFloat())
            canvas.drawRoundRect(outerRect, 1.6f * unitPx, 1.6f * unitPx, fillPaint)

            val pad = 0.65f * unitPx
            val innerRect = RectF(pad, pad, pxSize - pad, totalUnits * unitPx - pad)
            if (!style.transparentBg || forceOpaqueBg) {
                fillPaint.color = bgInt
                canvas.drawRoundRect(innerRect, 1.1f * unitPx, 1.1f * unitPx, fillPaint)
            } else {
                val clearPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                    this.style = Paint.Style.FILL
                    xfermode = PorterDuffXfermode(PorterDuff.Mode.CLEAR)
                }
                canvas.drawRoundRect(innerRect, 1.1f * unitPx, 1.1f * unitPx, clearPaint)
            }
        } else if (!style.transparentBg || forceOpaqueBg) {
            fillPaint.color = bgInt
            canvas.drawRect(0f, 0f, pxSize.toFloat(), canvasHeight.toFloat(), fillPaint)
        }

        val cutout = getLogoCutoutBounds(size, style)
        fillPaint.color = fgInt

        for (r in 0 until size) {
            for (c in 0 until size) {
                if (matrix.get(c, r).toInt() == 0) continue
                if (isFinderArea(r, c, size)) continue
                if (cutout != null && r in cutout.start until cutout.end && c in cutout.start until cutout.end) continue

                val x = (margin + c) * unitPx
                val y = (margin + r) * unitPx

                when (style.dotStyle) {
                    QrDotStyle.DOTS -> {
                        canvas.drawCircle(x + unitPx * 0.5f, y + unitPx * 0.5f, unitPx * 0.43f, fillPaint)
                    }
                    QrDotStyle.ROUNDED -> {
                        val rect = RectF(
                            x + unitPx * 0.06f,
                            y + unitPx * 0.06f,
                            x + unitPx * 0.94f,
                            y + unitPx * 0.94f
                        )
                        canvas.drawRoundRect(rect, unitPx * 0.28f, unitPx * 0.28f, fillPaint)
                    }
                    QrDotStyle.DIAMOND -> {
                        val path = Path().apply {
                            moveTo(x + unitPx * 0.5f, y + unitPx * 0.04f)
                            lineTo(x + unitPx * 0.96f, y + unitPx * 0.5f)
                            lineTo(x + unitPx * 0.5f, y + unitPx * 0.96f)
                            lineTo(x + unitPx * 0.04f, y + unitPx * 0.5f)
                            close()
                        }
                        canvas.drawPath(path, fillPaint)
                    }
                    QrDotStyle.SQUARE -> {
                        canvas.drawRect(x, y, x + unitPx + 0.4f, y + unitPx + 0.4f, fillPaint)
                    }
                }
            }
        }

        val eyeOrigins = listOf(
            margin to margin,
            (margin + size - 7) to margin,
            margin to (margin + size - 7)
        )

        for ((ex, ey) in eyeOrigins) {
            val cx = (ex + 3.5f) * unitPx
            val cy = (ey + 3.5f) * unitPx
            when (style.cornerStyle) {
                QrCornerStyle.DOT -> {
                    canvas.drawCircle(cx, cy, 3f * unitPx, strokePaint)
                    canvas.drawCircle(cx, cy, 1.5f * unitPx, fillPaint)
                }
                QrCornerStyle.ROUNDED -> {
                    val outer = RectF(
                        (ex + 0.5f) * unitPx,
                        (ey + 0.5f) * unitPx,
                        (ex + 6.5f) * unitPx,
                        (ey + 6.5f) * unitPx
                    )
                    canvas.drawRoundRect(outer, 1.6f * unitPx, 1.6f * unitPx, strokePaint)
                    val inner = RectF(
                        (ex + 2f) * unitPx,
                        (ey + 2f) * unitPx,
                        (ex + 5f) * unitPx,
                        (ey + 5f) * unitPx
                    )
                    canvas.drawRoundRect(inner, 0.9f * unitPx, 0.9f * unitPx, fillPaint)
                }
                QrCornerStyle.SQUARE -> {
                    val outer = RectF(
                        (ex + 0.5f) * unitPx,
                        (ey + 0.5f) * unitPx,
                        (ex + 6.5f) * unitPx,
                        (ey + 6.5f) * unitPx
                    )
                    canvas.drawRect(outer, strokePaint)
                    val inner = RectF(
                        (ex + 2f) * unitPx,
                        (ey + 2f) * unitPx,
                        (ex + 5f) * unitPx,
                        (ey + 5f) * unitPx
                    )
                    canvas.drawRect(inner, fillPaint)
                }
            }
        }

        if (cutout != null) {
            val lx = (margin + cutout.start) * unitPx
            val ly = (margin + cutout.start) * unitPx
            val lw = (cutout.end - cutout.start) * unitPx
            val cushionColor = if (style.transparentBg && !forceOpaqueBg) Color.WHITE else bgInt
            fillPaint.color = cushionColor
            val cushionRect = RectF(
                lx + 0.2f * unitPx,
                ly + 0.2f * unitPx,
                lx + lw - 0.2f * unitPx,
                ly + lw - 0.2f * unitPx
            )
            canvas.drawRoundRect(cushionRect, 0.9f * unitPx, 0.9f * unitPx, fillPaint)

            val inset = 0.55f * unitPx
            val box = max(8f, lw - inset * 2f)
            val left = lx + inset
            val top = ly + inset

            if (style.logoMode == QrLogoMode.QR_SAIN) {
                drawQrSainShieldLogo(canvas, left, top, box)
            } else if (style.logoMode == QrLogoMode.CUSTOM) {
                val bmp = customLogoBitmap ?: decodeLogoDataUri(style.customLogoDataUri)
                if (bmp != null && bmp.width > 0 && bmp.height > 0) {
                    val scale = min(box / bmp.width.toFloat(), box / bmp.height.toFloat())
                    val dw = bmp.width * scale
                    val dh = bmp.height * scale
                    val dest = RectF(
                        left + (box - dw) / 2f,
                        top + (box - dh) / 2f,
                        left + (box - dw) / 2f + dw,
                        top + (box - dh) / 2f + dh
                    )
                    val imgPaint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
                    canvas.drawBitmap(bmp, null, dest, imgPaint)
                }
            }
        }

        if (frameUnits > 0f) {
            val fontPx = min(2.6f * unitPx, max(1.6f * unitPx, frameUnits * 0.46f * unitPx))
            val textPaint = Paint(Paint.ANTI_ALIAS_FLAG).apply {
                color = frameTextInt
                textSize = fontPx
                typeface = Typeface.create(Typeface.DEFAULT, Typeface.BOLD)
                textAlign = Paint.Align.CENTER
            }
            val centerY = (totalUnits + frameUnits * 0.56f) * unitPx
            val fm = textPaint.fontMetrics
            val baseline = centerY - (fm.ascent + fm.descent) / 2f
            canvas.drawText(style.frameText.trim().take(32), pxSize / 2f, baseline, textPaint)
        }

        return bitmap
    }

    private fun drawQrSainShieldLogo(canvas: Canvas, left: Float, top: Float, boxSize: Float) {
        val scale = boxSize / 64f
        canvas.save()
        canvas.translate(left, top)
        canvas.scale(scale, scale)

        val p = Paint(Paint.ANTI_ALIAS_FLAG).apply { style = Paint.Style.FILL }
        p.color = Color.parseColor("#34D399")
        canvas.drawRoundRect(RectF(0f, 0f, 64f, 64f), 14f, 14f, p)

        val shield = Path().apply {
            moveTo(32f, 10f)
            lineTo(50f, 17.5f)
            lineTo(50f, 31.5f)
            cubicTo(50f, 42.8f, 42.3f, 51.6f, 32f, 55f)
            cubicTo(21.7f, 51.6f, 14f, 42.8f, 14f, 31.5f)
            lineTo(14f, 17.5f)
            close()
        }
        p.color = Color.parseColor("#064E3B")
        canvas.drawPath(shield, p)

        p.color = Color.parseColor("#D1FAE5")
        canvas.drawRoundRect(RectF(23f, 23f, 30f, 30f), 1.2f, 1.2f, p)
        canvas.drawRoundRect(RectF(34f, 23f, 41f, 30f), 1.2f, 1.2f, p)
        canvas.drawRoundRect(RectF(23f, 34f, 30f, 41f), 1.2f, 1.2f, p)

        p.color = Color.parseColor("#34D399")
        canvas.drawRoundRect(RectF(35.5f, 35.5f, 40f, 40f), 1f, 1f, p)

        canvas.restore()
    }

    private fun escapeXml(value: String): String = buildString(value.length) {
        for (ch in value) {
            when (ch) {
                '&' -> append("&amp;")
                '<' -> append("&lt;")
                '>' -> append("&gt;")
                '"' -> append("&quot;")
                '\'' -> append("&apos;")
                else -> append(ch)
            }
        }
    }

    private fun fmt(v: Float): String = String.format(Locale.US, "%.2f", v)

    fun buildQrSvgString(matrix: ByteMatrix, style: QrStyleConfig, pxSize: Int = 1024): String {
        val size = matrix.width
        val margin = style.margin.coerceIn(0, 8)
        val totalUnits = size + margin * 2
        val frameActive = style.frameEnabled && style.frameText.isNotBlank()
        val frameUnits = if (frameActive) max(4.4f, totalUnits * 0.16f) else 0f
        val svgHeight = if (frameUnits > 0f) {
            ((pxSize * (totalUnits + frameUnits)) / totalUnits.toFloat()).roundToInt()
        } else {
            pxSize
        }
        val cutout = getLogoCutoutBounds(size, style)
        val fg = escapeXml(normalizeHexColor(style.fgColor, "#0F172A"))
        val bg = escapeXml(normalizeHexColor(style.bgColor, "#FFFFFF"))
        val frameColor = escapeXml(normalizeHexColor(style.frameColor, "#0F172A"))
        val frameTextColor = escapeXml(normalizeHexColor(style.frameTextColor, "#FFFFFF"))

        val elements = StringBuilder()

        if (frameUnits > 0f) {
            elements.append(
                """<rect x="0" y="0" width="$totalUnits" height="${fmt(totalUnits + frameUnits)}" rx="1.6" fill="$frameColor" />"""
            )
            val pad = 0.65f
            if (!style.transparentBg) {
                elements.append(
                    """<rect x="${fmt(pad)}" y="${fmt(pad)}" width="${fmt(totalUnits - pad * 2)}" height="${fmt(totalUnits - pad * 2)}" rx="1.1" fill="$bg" />"""
                )
            }
        } else if (!style.transparentBg) {
            elements.append("""<rect x="0" y="0" width="$totalUnits" height="$totalUnits" fill="$bg" />""")
        }

        for (r in 0 until size) {
            for (c in 0 until size) {
                if (matrix.get(c, r).toInt() == 0) continue
                if (isFinderArea(r, c, size)) continue
                if (cutout != null && r in cutout.start until cutout.end && c in cutout.start until cutout.end) continue

                val x = (margin + c).toFloat()
                val y = (margin + r).toFloat()
                when (style.dotStyle) {
                    QrDotStyle.DOTS -> elements.append(
                        """<circle cx="${fmt(x + 0.5f)}" cy="${fmt(y + 0.5f)}" r="0.43" fill="$fg" />"""
                    )
                    QrDotStyle.ROUNDED -> elements.append(
                        """<rect x="${fmt(x + 0.06f)}" y="${fmt(y + 0.06f)}" width="0.88" height="0.88" rx="0.28" fill="$fg" />"""
                    )
                    QrDotStyle.DIAMOND -> elements.append(
                        """<polygon points="${fmt(x + 0.5f)},${fmt(y + 0.04f)} ${fmt(x + 0.96f)},${fmt(y + 0.5f)} ${fmt(x + 0.5f)},${fmt(y + 0.96f)} ${fmt(x + 0.04f)},${fmt(y + 0.5f)}" fill="$fg" />"""
                    )
                    QrDotStyle.SQUARE -> elements.append(
                        """<rect x="${margin + c}" y="${margin + r}" width="1" height="1" fill="$fg" />"""
                    )
                }
            }
        }

        val eyeOrigins = listOf(
            margin to margin,
            (margin + size - 7) to margin,
            margin to (margin + size - 7)
        )
        for ((ex, ey) in eyeOrigins) {
            when (style.cornerStyle) {
                QrCornerStyle.DOT -> {
                    elements.append(
                        """<circle cx="${fmt(ex + 3.5f)}" cy="${fmt(ey + 3.5f)}" r="3" fill="none" stroke="$fg" stroke-width="1" />"""
                    )
                    elements.append(
                        """<circle cx="${fmt(ex + 3.5f)}" cy="${fmt(ey + 3.5f)}" r="1.5" fill="$fg" />"""
                    )
                }
                QrCornerStyle.ROUNDED -> {
                    elements.append(
                        """<rect x="${fmt(ex + 0.5f)}" y="${fmt(ey + 0.5f)}" width="6" height="6" rx="1.6" fill="none" stroke="$fg" stroke-width="1" />"""
                    )
                    elements.append(
                        """<rect x="${ex + 2}" y="${ey + 2}" width="3" height="3" rx="0.9" fill="$fg" />"""
                    )
                }
                QrCornerStyle.SQUARE -> {
                    elements.append(
                        """<rect x="${fmt(ex + 0.5f)}" y="${fmt(ey + 0.5f)}" width="6" height="6" fill="none" stroke="$fg" stroke-width="1" />"""
                    )
                    elements.append(
                        """<rect x="${ex + 2}" y="${ey + 2}" width="3" height="3" fill="$fg" />"""
                    )
                }
            }
        }

        if (cutout != null) {
            val lx = (margin + cutout.start).toFloat()
            val ly = (margin + cutout.start).toFloat()
            val lw = (cutout.end - cutout.start).toFloat()
            val cushionFill = if (style.transparentBg) "#FFFFFF" else bg
            elements.append(
                """<rect x="${fmt(lx + 0.2f)}" y="${fmt(ly + 0.2f)}" width="${fmt(lw - 0.4f)}" height="${fmt(lw - 0.4f)}" rx="0.9" fill="$cushionFill" />"""
            )
            val inset = 0.55f
            val box = max(1f, lw - inset * 2f)
            if (style.logoMode == QrLogoMode.QR_SAIN) {
                val sc = box / 64f
                elements.append(
                    """<g transform="translate(${fmt(lx + inset)},${fmt(ly + inset)}) scale(${String.format(Locale.US, "%.4f", sc)})"><rect width="64" height="64" rx="14" fill="#34D399"/><path d="M32 10L50 17.5V31.5C50 42.8 42.3 51.6 32 55C21.7 51.6 14 42.8 14 31.5V17.5L32 10Z" fill="#064E3B"/><rect x="23" y="23" width="7" height="7" rx="1.2" fill="#D1FAE5"/><rect x="34" y="23" width="7" height="7" rx="1.2" fill="#D1FAE5"/><rect x="23" y="34" width="7" height="7" rx="1.2" fill="#D1FAE5"/><rect x="35.5" y="35.5" width="4.5" height="4.5" rx="1" fill="#34D399"/></g>"""
                )
            } else if (style.logoMode == QrLogoMode.CUSTOM && !style.customLogoDataUri.isNullOrBlank()) {
                val safeHref = style.customLogoDataUri.takeIf { it.startsWith("data:image/") }
                if (safeHref != null) {
                    elements.append(
                        """<image href="${escapeXml(safeHref)}" x="${fmt(lx + inset)}" y="${fmt(ly + inset)}" width="${fmt(box)}" height="${fmt(box)}" preserveAspectRatio="xMidYMid meet" />"""
                    )
                }
            }
        }

        if (frameUnits > 0f) {
            val textY = totalUnits + frameUnits * 0.56f
            val fontSize = min(2.6f, max(1.6f, frameUnits * 0.46f))
            elements.append(
                """<text x="${fmt(totalUnits / 2f)}" y="${fmt(textY)}" text-anchor="middle" dominant-baseline="middle" fill="$frameTextColor" font-family="sans-serif" font-weight="700" font-size="${fmt(fontSize)}">${escapeXml(style.frameText.trim().take(32))}</text>"""
            )
        }

        return """<svg xmlns="http://www.w3.org/2000/svg" width="$pxSize" height="$svgHeight" viewBox="0 0 $totalUnits ${fmt(totalUnits + frameUnits)}" shape-rendering="geometricPrecision">$elements</svg>"""
    }

    fun buildQrAscii(matrix: ByteMatrix): String {
        val size = matrix.width
        val pad = 1
        val total = size + pad * 2
        fun isDark(r: Int, c: Int): Boolean {
            val mr = r - pad
            val mc = c - pad
            if (mr < 0 || mc < 0 || mr >= size || mc >= size) return false
            return matrix.get(mc, mr).toInt() != 0
        }

        return buildString {
            var r = 0
            while (r < total) {
                if (r > 0) append('\n')
                for (c in 0 until total) {
                    val top = isDark(r, c)
                    val bottom = if (r + 1 < total) isDark(r + 1, c) else false
                    append(
                        when {
                            top && bottom -> '█'
                            top && !bottom -> '▀'
                            !top && bottom -> '▄'
                            else -> ' '
                        }
                    )
                }
                r += 2
            }
        }
    }

    fun parseCsvFirstColumn(line: String): String {
        val trimmed = line.trim()
        if (trimmed.isEmpty()) return ""
        if (trimmed.startsWith("\"")) {
            val endQuote = trimmed.indexOf('"', 1)
            if (endQuote > 1) {
                return trimmed.substring(1, endQuote).replace("\"\"", "\"").trim()
            }
        }
        val sepIndex = trimmed.indexOfFirst { it == ',' || it == ';' || it == '\t' }
        if (sepIndex > 0) {
            return trimmed.substring(0, sepIndex).trim()
        }
        return trimmed
    }

    private fun sanitizeFileSlug(text: String, index: Int): String {
        val cleaned = text
            .replace(Regex("^https?://", RegexOption.IGNORE_CASE), "")
            .replace(Regex("[^a-zA-Z0-9_-]+"), "-")
            .trim('-')
            .take(28)
        val num = String.format(Locale.US, "%02d", index + 1)
        return if (cleaned.isNotEmpty()) "$num-$cleaned.png" else "qr-$num.png"
    }

    fun exportBatchZip(
        context: Context,
        lines: List<String>,
        style: QrStyleConfig
    ): Pair<File, Int>? {
        if (lines.isEmpty()) return null
        val dir = File(context.cacheDir, "exports").apply { mkdirs() }
        val zipFile = File(dir, "qrsain-qr-batch.zip")
        val customLogoBmp = if (style.logoMode == QrLogoMode.CUSTOM) {
            decodeLogoDataUri(style.customLogoDataUri)
        } else {
            null
        }
        var count = 0
        try {
            ZipOutputStream(FileOutputStream(zipFile)).use { zos ->
                lines.take(50).forEachIndexed { idx, payload ->
                    val m = encodeMatrix(payload, style.ecc) ?: return@forEachIndexed
                    val bmp = renderQrBitmap(m, style, pxSize = 1024, forceOpaqueBg = false, customLogoBitmap = customLogoBmp)
                    val pngBytes = ByteArrayOutputStream().use { bos ->
                        bmp.compress(Bitmap.CompressFormat.PNG, 100, bos)
                        bos.toByteArray()
                    }
                    bmp.recycle()
                    val entryName = sanitizeFileSlug(payload, idx)
                    zos.putNextEntry(ZipEntry(entryName))
                    zos.write(pngBytes)
                    zos.closeEntry()
                    count++
                }
            }
            customLogoBmp?.recycle()
            return if (count > 0) zipFile to count else null
        } catch (_: Exception) {
            customLogoBmp?.recycle()
            return null
        }
    }
}
