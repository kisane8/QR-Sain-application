package qr.sain.myapp.ui.components

import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.ContextWrapper
import android.content.Intent
import android.graphics.Bitmap
import android.view.WindowManager
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.interaction.MutableInteractionSource
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Code
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Delete
import androidx.compose.material.icons.rounded.Fullscreen
import androidx.compose.material.icons.rounded.Palette
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.Save
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Shuffle
import androidx.compose.material.icons.rounded.TableChart
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.Checkbox
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Slider
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.content.FileProvider
import com.google.zxing.qrcode.encoder.ByteMatrix
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import qr.sain.myapp.data.HistoryStore
import qr.sain.myapp.i18n.AppCopy
import qr.sain.myapp.i18n.QrGeneratorTranslations
import qr.sain.myapp.model.AppLanguage
import qr.sain.myapp.qr.BuiltinPresetKey
import qr.sain.myapp.qr.EmailPayloadInput
import qr.sain.myapp.qr.GeoPayloadInput
import qr.sain.myapp.qr.PayloadTemplate
import qr.sain.myapp.qr.QrCornerStyle
import qr.sain.myapp.qr.QrDotStyle
import qr.sain.myapp.qr.QrEccLevel
import qr.sain.myapp.qr.QrLogoMode
import qr.sain.myapp.qr.QrPreset
import qr.sain.myapp.qr.QrStudioEngine
import qr.sain.myapp.qr.QrStyleConfig
import qr.sain.myapp.qr.SepaPayloadInput
import qr.sain.myapp.qr.SmsPayloadInput
import qr.sain.myapp.qr.VcardPayloadInput
import qr.sain.myapp.qr.WifiPayloadInput
import qr.sain.myapp.ui.theme.DarkestEmerald
import qr.sain.myapp.ui.theme.MintEmerald
import qr.sain.myapp.ui.theme.WarnAmber
import qr.sain.myapp.ui.theme.WarnAmberBg
import qr.sain.myapp.ui.theme.comfortMonospaceFamily
import java.io.File
import java.io.FileOutputStream
import kotlin.math.roundToInt

private enum class StudioTab {
    CONTENT,
    STYLE,
    LOGO_FRAME
}

@Composable
fun QrGeneratorCard(
    copy: AppCopy,
    lang: AppLanguage,
    store: HistoryStore,
    onTestPayload: (String) -> Unit,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val scope = rememberCoroutineScope()
    val gen = remember(lang) { QrGeneratorTranslations.get(lang) }

    var activeTab by remember { mutableStateOf(StudioTab.CONTENT) }
    var template by remember { mutableStateOf(PayloadTemplate.TEXT) }

    // Payload templates state
    var textValue by remember { mutableStateOf("https://www.service-public.fr") }
    var wifi by remember { mutableStateOf(WifiPayloadInput()) }
    var email by remember { mutableStateOf(EmailPayloadInput()) }
    var sms by remember { mutableStateOf(SmsPayloadInput()) }
    var vcard by remember { mutableStateOf(VcardPayloadInput()) }
    var geo by remember { mutableStateOf(GeoPayloadInput()) }
    var sepa by remember { mutableStateOf(SepaPayloadInput()) }

    // Style & preset state
    var style by remember { mutableStateOf(QrStyleConfig()) }
    var savedPresets by remember { mutableStateOf(store.loadCustomQrPresets()) }
    var presetNameInput by remember { mutableStateOf("") }

    // Decoded logo bitmap cache
    val customLogoBmp = remember(style.customLogoDataUri) {
        QrStudioEngine.decodeLogoDataUri(style.customLogoDataUri)
    }

    val payload = remember(template, textValue, wifi, email, sms, vcard, geo, sepa) {
        QrStudioEngine.buildTemplatePayload(template, textValue, wifi, email, sms, vcard, geo, sepa)
    }

    var matrix by remember { mutableStateOf<ByteMatrix?>(null) }
    var matrixError by remember { mutableStateOf(false) }
    var previewBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var fullscreenBitmap by remember { mutableStateOf<Bitmap?>(null) }
    var showFullscreen by remember { mutableStateOf(false) }

    var showAscii by remember { mutableStateOf(false) }
    var copiedImage by remember { mutableStateOf(false) }
    var copiedAscii by remember { mutableStateOf(false) }
    var batchMessage by remember { mutableStateOf<String?>(null) }
    var isBatchRunning by remember { mutableStateOf(false) }

    // Re-encode matrix asynchronously
    LaunchedEffect(payload, style.ecc) {
        if (payload.isEmpty()) {
            matrix = null
            matrixError = false
            return@LaunchedEffect
        }
        val encoded = withContext(Dispatchers.Default) {
            QrStudioEngine.encodeMatrix(payload, style.ecc)
        }
        matrix = encoded
        matrixError = encoded == null
    }

    // Re-render preview bitmap when matrix or style changes
    LaunchedEffect(matrix, style, customLogoBmp) {
        val m = matrix
        if (m == null) {
            previewBitmap = null
            return@LaunchedEffect
        }
        val bmp = withContext(Dispatchers.Default) {
            QrStudioEngine.renderQrBitmap(
                matrix = m,
                style = style,
                pxSize = 640,
                forceOpaqueBg = false,
                customLogoBitmap = customLogoBmp
            )
        }
        previewBitmap = bmp
    }

    // Render high-res opaque bitmap when fullscreen dialog opens
    LaunchedEffect(showFullscreen, matrix, style, customLogoBmp) {
        if (!showFullscreen) {
            fullscreenBitmap = null
            return@LaunchedEffect
        }
        val m = matrix ?: return@LaunchedEffect
        fullscreenBitmap = withContext(Dispatchers.Default) {
            QrStudioEngine.renderQrBitmap(
                matrix = m,
                style = style,
                pxSize = 1024,
                forceOpaqueBg = true,
                customLogoBitmap = customLogoBmp
            )
        }
    }

    LaunchedEffect(copiedImage) {
        if (copiedImage) {
            delay(1800)
            copiedImage = false
        }
    }

    LaunchedEffect(copiedAscii) {
        if (copiedAscii) {
            delay(1800)
            copiedAscii = false
        }
    }

    val asciiPreview = remember(matrix, showAscii) {
        val m = matrix
        if (showAscii && m != null) QrStudioEngine.buildQrAscii(m) else ""
    }

    val lowContrast = remember(style.fgColor, style.bgColor, style.transparentBg) {
        !style.transparentBg && QrStudioEngine.getContrastRatio(style.fgColor, style.bgColor) < 3.0
    }

    // Image picker for custom center logo
    val logoPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.GetContent()
    ) { uri ->
        if (uri != null) {
            scope.launch {
                val dataUri = withContext(Dispatchers.IO) {
                    QrStudioEngine.compressImageUriToDataUri(context, uri)
                }
                if (dataUri != null) {
                    style = style.copy(
                        logoMode = QrLogoMode.CUSTOM,
                        customLogoDataUri = dataUri,
                        ecc = QrEccLevel.H
                    )
                }
            }
        }
    }

    // Document picker for batch CSV/TXT -> ZIP
    val batchPickerLauncher = rememberLauncherForActivityResult(
        contract = ActivityResultContracts.OpenDocument()
    ) { uri ->
        if (uri != null) {
            isBatchRunning = true
            batchMessage = null
            scope.launch {
                val result = withContext(Dispatchers.IO) {
                    try {
                        val rawBytes = context.contentResolver.openInputStream(uri)?.use { stream ->
                            val buf = ByteArray(512 * 1024 + 1)
                            var total = 0
                            while (total < buf.size) {
                                val read = stream.read(buf, total, buf.size - total)
                                if (read <= 0) break
                                total += read
                            }
                            if (total > 512 * 1024) return@use null
                            buf.copyOf(total).toString(Charsets.UTF_8)
                        } ?: return@withContext null

                        val lines = rawBytes
                            .split(Regex("\\r?\\n"))
                            .map { line ->
                                if (line.contains(',') || line.contains(';') || line.contains('\t') || line.startsWith("\"")) {
                                    QrStudioEngine.parseCsvFirstColumn(line)
                                } else {
                                    line.trim()
                                }
                            }
                            .filter { it.isNotEmpty() }
                            .take(50)

                        if (lines.isEmpty()) return@withContext null
                        QrStudioEngine.exportBatchZip(context, lines, style)
                    } catch (_: Exception) {
                        null
                    }
                }
                isBatchRunning = false
                if (result != null) {
                    val (zipFile, count) = result
                    batchMessage = gen.batchDone(count)
                    shareExportFile(context, zipFile, "application/zip", "ZIP")
                } else {
                    batchMessage = gen.batchEmpty
                }
            }
        }
    }

    Card(
        shape = RoundedCornerShape(6.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface),
        modifier = modifier.fillMaxWidth()
    ) {
        Column(
            modifier = Modifier.padding(18.dp),
            verticalArrangement = Arrangement.spacedBy(12.dp)
        ) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                Text(
                    text = copy.generatorTitle,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.semantics { heading() }
                )
                Text(
                    text = copy.generatorDesc,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }

            // Live Preview Box + Action Toolbar
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(6.dp))
                    .padding(14.dp),
                horizontalAlignment = Alignment.CenterHorizontally,
                verticalArrangement = Arrangement.spacedBy(10.dp)
            ) {
                val bmp = previewBitmap
                if (bmp != null && !matrixError) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = if (style.transparentBg) Color(0xFFE2E8F0) else Color.White,
                        modifier = Modifier.clickable { showFullscreen = true }
                    ) {
                        Column(
                            modifier = Modifier.padding(10.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Image(
                                bitmap = bmp.asImageBitmap(),
                                contentDescription = copy.tapQrToExpand,
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.size(200.dp)
                            )
                            Row(
                                verticalAlignment = Alignment.CenterVertically,
                                horizontalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Fullscreen,
                                    contentDescription = null,
                                    tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                    modifier = Modifier.size(14.dp)
                                )
                                Text(
                                    text = copy.tapQrToExpand,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant,
                                    textAlign = TextAlign.Center
                                )
                            }
                        }
                    }
                } else {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = MaterialTheme.colorScheme.surface,
                        modifier = Modifier
                            .size(200.dp)
                    ) {
                        Column(
                            modifier = Modifier
                                .fillMaxSize()
                                .padding(16.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.Center
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.QrCode2,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                modifier = Modifier.size(34.dp)
                            )
                            Spacer(Modifier.height(8.dp))
                            Text(
                                text = if (matrixError) gen.tooLongWarning else gen.emptyWarning,
                                style = MaterialTheme.typography.bodySmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant,
                                textAlign = TextAlign.Center
                            )
                        }
                    }
                }

                if (lowContrast) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = WarnAmberBg,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Row(
                            modifier = Modifier.padding(10.dp),
                            horizontalArrangement = Arrangement.spacedBy(8.dp),
                            verticalAlignment = Alignment.Top
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Warning,
                                contentDescription = null,
                                tint = WarnAmber,
                                modifier = Modifier.size(16.dp)
                            )
                            Text(
                                text = gen.lowContrastWarning,
                                style = MaterialTheme.typography.bodySmall,
                                color = WarnAmber
                            )
                        }
                    }
                }

                // PNG / JPG / SVG Export Buttons
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    StudioActionButton(
                        enabled = matrix != null,
                        icon = Icons.Rounded.Share,
                        label = gen.sharePng,
                        modifier = Modifier.weight(1f),
                        onClick = {
                            val m = matrix ?: return@StudioActionButton
                            scope.launch {
                                val file = withContext(Dispatchers.Default) {
                                    val rendered = QrStudioEngine.renderQrBitmap(m, style, 1024, false, customLogoBmp)
                                    withContext(Dispatchers.IO) {
                                        writeBitmapExport(context, rendered, "qrsain-qr.png", Bitmap.CompressFormat.PNG)
                                    }
                                }
                                if (file != null) shareExportFile(context, file, "image/png", "PNG")
                            }
                        }
                    )
                    StudioActionButton(
                        enabled = matrix != null,
                        icon = Icons.Rounded.Share,
                        label = gen.shareJpg,
                        modifier = Modifier.weight(1f),
                        onClick = {
                            val m = matrix ?: return@StudioActionButton
                            scope.launch {
                                val file = withContext(Dispatchers.Default) {
                                    val rendered = QrStudioEngine.renderQrBitmap(m, style, 1024, true, customLogoBmp)
                                    withContext(Dispatchers.IO) {
                                        writeBitmapExport(context, rendered, "qrsain-qr.jpg", Bitmap.CompressFormat.JPEG)
                                    }
                                }
                                if (file != null) shareExportFile(context, file, "image/jpeg", "JPG")
                            }
                        }
                    )
                    StudioActionButton(
                        enabled = matrix != null,
                        icon = Icons.Rounded.Share,
                        label = gen.shareSvg,
                        modifier = Modifier.weight(1f),
                        onClick = {
                            val m = matrix ?: return@StudioActionButton
                            scope.launch {
                                val file = withContext(Dispatchers.Default) {
                                    val svg = QrStudioEngine.buildQrSvgString(m, style, 1024)
                                    withContext(Dispatchers.IO) {
                                        writeTextExport(context, svg, "qrsain-qr.svg")
                                    }
                                }
                                if (file != null) shareExportFile(context, file, "image/svg+xml", "SVG")
                            }
                        }
                    )
                }

                // Copy image URI & Toggle ASCII preview
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    StudioActionButton(
                        enabled = matrix != null,
                        icon = if (copiedImage) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                        label = if (copiedImage) gen.copiedImage else gen.copyImage,
                        modifier = Modifier.weight(1f),
                        onClick = {
                            val m = matrix ?: return@StudioActionButton
                            scope.launch {
                                val file = withContext(Dispatchers.Default) {
                                    val rendered = QrStudioEngine.renderQrBitmap(m, style, 1024, false, customLogoBmp)
                                    withContext(Dispatchers.IO) {
                                        writeBitmapExport(context, rendered, "qrsain-clipboard.png", Bitmap.CompressFormat.PNG)
                                    }
                                }
                                if (file != null) {
                                    try {
                                        val uri = FileProvider.getUriForFile(
                                            context,
                                            "${context.packageName}.fileprovider",
                                            file
                                        )
                                        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                        clipboard?.setPrimaryClip(ClipData.newUri(context.contentResolver, "QR Sain", uri))
                                        copiedImage = true
                                    } catch (_: Exception) {
                                    }
                                }
                            }
                        }
                    )
                    StudioActionButton(
                        enabled = matrix != null,
                        icon = Icons.Rounded.Code,
                        label = if (showAscii) gen.hideAscii else gen.showAscii,
                        modifier = Modifier.weight(1f),
                        onClick = { showAscii = !showAscii }
                    )
                }

                // Direct Inspect in QR Sain CTA
                Button(
                    onClick = { if (payload.isNotBlank()) onTestPayload(payload) },
                    enabled = payload.isNotBlank(),
                    shape = RoundedCornerShape(6.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MintEmerald,
                        contentColor = DarkestEmerald
                    ),
                    modifier = Modifier
                        .fillMaxWidth()
                        .defaultMinSize(minHeight = 46.dp)
                ) {
                    Icon(Icons.Rounded.Shield, contentDescription = null, modifier = Modifier.size(18.dp))
                    Spacer(Modifier.width(8.dp))
                    Text(
                        text = gen.inspectInQrSain,
                        fontWeight = FontWeight.SemiBold,
                        maxLines = 1,
                        overflow = TextOverflow.Ellipsis
                    )
                }

                if (showAscii && asciiPreview.isNotEmpty()) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color(0xFF0B111A),
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(
                            modifier = Modifier.padding(10.dp),
                            verticalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Row(
                                modifier = Modifier.fillMaxWidth(),
                                horizontalArrangement = Arrangement.End
                            ) {
                                OutlinedButton(
                                    onClick = {
                                        val clipboard = context.getSystemService(Context.CLIPBOARD_SERVICE) as? ClipboardManager
                                        clipboard?.setPrimaryClip(ClipData.newPlainText("QR ASCII", asciiPreview))
                                        copiedAscii = true
                                    },
                                    shape = RoundedCornerShape(4.dp),
                                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                                    colors = ButtonDefaults.outlinedButtonColors(contentColor = Color(0xFFE2E8F0)),
                                    modifier = Modifier.defaultMinSize(minHeight = 34.dp)
                                ) {
                                    Icon(
                                        imageVector = if (copiedAscii) Icons.Rounded.Check else Icons.Rounded.ContentCopy,
                                        contentDescription = null,
                                        modifier = Modifier.size(14.dp)
                                    )
                                    Spacer(Modifier.width(4.dp))
                                    Text(
                                        text = if (copiedAscii) gen.copiedAscii else gen.copyAscii,
                                        style = MaterialTheme.typography.labelSmall
                                    )
                                }
                            }
                            Box(
                                modifier = Modifier
                                    .fillMaxWidth()
                                    .horizontalScroll(rememberScrollState()),
                                contentAlignment = Alignment.Center
                            ) {
                                Text(
                                    text = asciiPreview,
                                    color = Color(0xFFF1F5F9),
                                    fontFamily = FontFamily.Monospace,
                                    fontSize = 7.sp,
                                    lineHeight = 8.sp
                                )
                            }
                        }
                    }
                }
            }

            // 3 Studio Control Tabs
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(6.dp))
                    .padding(4.dp),
                horizontalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                StudioTabButton(
                    selected = activeTab == StudioTab.CONTENT,
                    icon = Icons.Rounded.QrCode2,
                    label = gen.tabContent,
                    modifier = Modifier.weight(1f),
                    onClick = { activeTab = StudioTab.CONTENT }
                )
                StudioTabButton(
                    selected = activeTab == StudioTab.STYLE,
                    icon = Icons.Rounded.Palette,
                    label = gen.tabStyle,
                    modifier = Modifier.weight(1f),
                    onClick = { activeTab = StudioTab.STYLE }
                )
                StudioTabButton(
                    selected = activeTab == StudioTab.LOGO_FRAME,
                    icon = Icons.Rounded.AutoAwesome,
                    label = gen.tabLogoFrame,
                    modifier = Modifier.weight(1f),
                    onClick = { activeTab = StudioTab.LOGO_FRAME }
                )
            }

            // TAB 1: CONTENT TEMPLATES
            if (activeTab == StudioTab.CONTENT) {
                val templates = listOf(
                    PayloadTemplate.TEXT to gen.typeText,
                    PayloadTemplate.WIFI to gen.typeWifi,
                    PayloadTemplate.EMAIL to gen.typeEmail,
                    PayloadTemplate.SMS to gen.typeSms,
                    PayloadTemplate.VCARD to gen.typeVcard,
                    PayloadTemplate.GEO to gen.typeGeo,
                    PayloadTemplate.SEPA to gen.typeSepa
                )
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .horizontalScroll(rememberScrollState()),
                    horizontalArrangement = Arrangement.spacedBy(6.dp)
                ) {
                    templates.forEach { (id, label) ->
                        ChoiceButton(
                            selected = template == id,
                            label = label,
                            onClick = { template = id }
                        )
                    }
                }

                when (template) {
                    PayloadTemplate.TEXT -> {
                        OutlinedTextField(
                            value = textValue,
                            onValueChange = { textValue = it },
                            label = { Text(gen.textLabel) },
                            placeholder = { Text(gen.textPlaceholder) },
                            minLines = 2,
                            maxLines = 5,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    PayloadTemplate.WIFI -> {
                        OutlinedTextField(
                            value = wifi.ssid,
                            onValueChange = { wifi = wifi.copy(ssid = it) },
                            label = { Text(gen.ssid) },
                            singleLine = true,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            ChoiceButton(
                                selected = wifi.encryption == "WPA",
                                label = gen.secWpa,
                                modifier = Modifier.weight(1f),
                                onClick = { wifi = wifi.copy(encryption = "WPA") }
                            )
                            ChoiceButton(
                                selected = wifi.encryption == "WEP",
                                label = gen.secWep,
                                modifier = Modifier.weight(1f),
                                onClick = { wifi = wifi.copy(encryption = "WEP") }
                            )
                            ChoiceButton(
                                selected = wifi.encryption == "nopass",
                                label = gen.secOpen,
                                modifier = Modifier.weight(1f),
                                onClick = { wifi = wifi.copy(encryption = "nopass") }
                            )
                        }
                        if (wifi.encryption != "nopass") {
                            OutlinedTextField(
                                value = wifi.password,
                                onValueChange = { wifi = wifi.copy(password = it) },
                                label = { Text(gen.password) },
                                singleLine = true,
                                shape = RoundedCornerShape(6.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                        CheckboxRow(
                            checked = wifi.hidden,
                            label = gen.hiddenNetwork,
                            onCheckedChange = { wifi = wifi.copy(hidden = it) }
                        )
                    }

                    PayloadTemplate.EMAIL -> {
                        OutlinedTextField(
                            value = email.to,
                            onValueChange = { email = email.copy(to = it) },
                            label = { Text(gen.emailTo) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = email.subject,
                            onValueChange = { email = email.copy(subject = it) },
                            label = { Text(gen.emailSubject) },
                            singleLine = true,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = email.body,
                            onValueChange = { email = email.copy(body = it) },
                            label = { Text(gen.emailBody) },
                            minLines = 2,
                            maxLines = 4,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    PayloadTemplate.SMS -> {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            ChoiceButton(
                                selected = !sms.isCall,
                                label = gen.smsMode,
                                modifier = Modifier.weight(1f),
                                onClick = { sms = sms.copy(isCall = false) }
                            )
                            ChoiceButton(
                                selected = sms.isCall,
                                label = gen.callMode,
                                modifier = Modifier.weight(1f),
                                onClick = { sms = sms.copy(isCall = true) }
                            )
                        }
                        OutlinedTextField(
                            value = sms.phone,
                            onValueChange = { sms = sms.copy(phone = it) },
                            label = { Text(gen.phone) },
                            placeholder = { Text("+33612345678") },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        if (!sms.isCall) {
                            OutlinedTextField(
                                value = sms.message,
                                onValueChange = { sms = sms.copy(message = it) },
                                label = { Text(gen.message) },
                                minLines = 2,
                                maxLines = 4,
                                shape = RoundedCornerShape(6.dp),
                                modifier = Modifier.fillMaxWidth()
                            )
                        }
                    }

                    PayloadTemplate.VCARD -> {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = vcard.firstName,
                                onValueChange = { vcard = vcard.copy(firstName = it) },
                                label = { Text(gen.firstName) },
                                singleLine = true,
                                shape = RoundedCornerShape(6.dp),
                                modifier = Modifier.weight(1f)
                            )
                            OutlinedTextField(
                                value = vcard.lastName,
                                onValueChange = { vcard = vcard.copy(lastName = it) },
                                label = { Text(gen.lastName) },
                                singleLine = true,
                                shape = RoundedCornerShape(6.dp),
                                modifier = Modifier.weight(1f)
                            )
                        }
                        OutlinedTextField(
                            value = vcard.org,
                            onValueChange = { vcard = vcard.copy(org = it) },
                            label = { Text(gen.org) },
                            singleLine = true,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = vcard.phone,
                            onValueChange = { vcard = vcard.copy(phone = it) },
                            label = { Text(gen.phone) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Phone),
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = vcard.email,
                            onValueChange = { vcard = vcard.copy(email = it) },
                            label = { Text(gen.emailTo) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Email),
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = vcard.url,
                            onValueChange = { vcard = vcard.copy(url = it) },
                            label = { Text(gen.website) },
                            singleLine = true,
                            keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Uri),
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }

                    PayloadTemplate.GEO -> {
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = geo.lat,
                                onValueChange = { geo = geo.copy(lat = it) },
                                label = { Text(gen.latitude) },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                shape = RoundedCornerShape(6.dp),
                                modifier = Modifier.weight(1f)
                            )
                            OutlinedTextField(
                                value = geo.lng,
                                onValueChange = { geo = geo.copy(lng = it) },
                                label = { Text(gen.longitude) },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                shape = RoundedCornerShape(6.dp),
                                modifier = Modifier.weight(1f)
                            )
                        }
                    }

                    PayloadTemplate.SEPA -> {
                        OutlinedTextField(
                            value = sepa.name,
                            onValueChange = { sepa = sepa.copy(name = it) },
                            label = { Text(gen.sepaName) },
                            singleLine = true,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        OutlinedTextField(
                            value = sepa.iban,
                            onValueChange = { sepa = sepa.copy(iban = it) },
                            label = { Text(gen.sepaIban) },
                            placeholder = { Text("FR76 3000 6000 0112 3456 7890 189") },
                            singleLine = true,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Row(
                            modifier = Modifier.fillMaxWidth(),
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            OutlinedTextField(
                                value = sepa.bic,
                                onValueChange = { sepa = sepa.copy(bic = it) },
                                label = { Text(gen.sepaBic) },
                                singleLine = true,
                                shape = RoundedCornerShape(6.dp),
                                modifier = Modifier.weight(1f)
                            )
                            OutlinedTextField(
                                value = sepa.amount,
                                onValueChange = { sepa = sepa.copy(amount = it) },
                                label = { Text(gen.sepaAmount) },
                                placeholder = { Text("15.00") },
                                singleLine = true,
                                keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Decimal),
                                shape = RoundedCornerShape(6.dp),
                                modifier = Modifier.weight(1f)
                            )
                        }
                        OutlinedTextField(
                            value = sepa.reference,
                            onValueChange = { sepa = sepa.copy(reference = it) },
                            label = { Text(gen.sepaRef) },
                            singleLine = true,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }

                if (template != PayloadTemplate.TEXT && payload.isNotEmpty()) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = MaterialTheme.colorScheme.surfaceVariant,
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Column(modifier = Modifier.padding(10.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                            Text(
                                text = gen.encodedPreview,
                                style = MaterialTheme.typography.labelSmall,
                                color = MaterialTheme.colorScheme.onSurfaceVariant
                            )
                            Text(
                                text = payload,
                                style = MaterialTheme.typography.bodySmall.copy(fontFamily = comfortMonospaceFamily())
                            )
                        }
                    }
                }
            }

            // TAB 2: STYLE & COLORS
            if (activeTab == StudioTab.STYLE) {
                Row(
                    modifier = Modifier.fillMaxWidth(),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    Text(
                        text = gen.presetsLabel,
                        style = MaterialTheme.typography.labelMedium,
                        fontWeight = FontWeight.SemiBold
                    )
                    OutlinedButton(
                        onClick = { style = QrStudioEngine.createRandomStyleConfig(style) },
                        shape = RoundedCornerShape(6.dp),
                        contentPadding = PaddingValues(horizontal = 10.dp, vertical = 4.dp),
                        colors = ButtonDefaults.outlinedButtonColors(
                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                        ),
                        modifier = Modifier.defaultMinSize(minHeight = 36.dp)
                    ) {
                        Icon(Icons.Rounded.Shuffle, contentDescription = null, modifier = Modifier.size(14.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(gen.randomize, style = MaterialTheme.typography.labelSmall, fontWeight = FontWeight.SemiBold)
                    }
                }

                val presetRows = QrStudioEngine.BUILTIN_PRESETS.chunked(2)
                presetRows.forEach { pair ->
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        pair.forEach { preset ->
                            val label = when (preset.key) {
                                BuiltinPresetKey.CLASSIC -> gen.presetClassic
                                BuiltinPresetKey.EMERALD -> gen.presetEmerald
                                BuiltinPresetKey.MIDNIGHT -> gen.presetMidnight
                                BuiltinPresetKey.RUBY -> gen.presetRuby
                            }
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = MaterialTheme.colorScheme.surfaceVariant,
                                modifier = Modifier
                                    .weight(1f)
                                    .defaultMinSize(minHeight = 40.dp)
                                    .clickable { style = preset.apply(style) }
                            ) {
                                Row(
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp),
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    Box(
                                        modifier = Modifier
                                            .size(14.dp)
                                            .clip(CircleShape)
                                            .background(Color(QrStudioEngine.parseColorSafe(preset.previewColor, android.graphics.Color.BLACK)))
                                            .border(1.dp, MaterialTheme.colorScheme.outline, CircleShape)
                                    )
                                    Text(
                                        text = label,
                                        style = MaterialTheme.typography.labelMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        maxLines = 1,
                                        overflow = TextOverflow.Ellipsis
                                    )
                                }
                            }
                        }
                    }
                }

                ColorPickerSection(
                    label = gen.fgColor,
                    hex = style.fgColor,
                    swatches = QrStudioEngine.COLOR_SWATCHES_FG,
                    onHexChange = { style = style.copy(fgColor = it) }
                )

                ColorPickerSection(
                    label = gen.bgColor,
                    hex = style.bgColor,
                    enabled = !style.transparentBg,
                    swatches = QrStudioEngine.COLOR_SWATCHES_BG,
                    onHexChange = { style = style.copy(bgColor = it) }
                )

                CheckboxRow(
                    checked = style.transparentBg,
                    label = gen.transparentBg,
                    onCheckedChange = { style = style.copy(transparentBg = it) }
                )

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(gen.dotShape, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(
                            QrDotStyle.SQUARE to gen.dotSquare,
                            QrDotStyle.ROUNDED to gen.dotRounded,
                            QrDotStyle.DOTS to gen.dotDots,
                            QrDotStyle.DIAMOND to gen.dotDiamond
                        ).forEach { (dot, lbl) ->
                            ChoiceButton(
                                selected = style.dotStyle == dot,
                                label = lbl,
                                modifier = Modifier.weight(1f),
                                onClick = { style = style.copy(dotStyle = dot) }
                            )
                        }
                    }
                }

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(gen.cornerShape, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        listOf(
                            QrCornerStyle.SQUARE to gen.cornerSquare,
                            QrCornerStyle.ROUNDED to gen.cornerRounded,
                            QrCornerStyle.DOT to gen.cornerDot
                        ).forEach { (corner, lbl) ->
                            ChoiceButton(
                                selected = style.cornerStyle == corner,
                                label = lbl,
                                modifier = Modifier.weight(1f),
                                onClick = { style = style.copy(cornerStyle = corner) }
                            )
                        }
                    }
                }

                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Text(gen.marginLabel, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                        Text(style.margin.toString(), style = MaterialTheme.typography.labelMedium.copy(fontFamily = comfortMonospaceFamily()))
                    }
                    Slider(
                        value = style.margin.toFloat(),
                        onValueChange = { style = style.copy(margin = it.roundToInt().coerceIn(1, 6)) },
                        valueRange = 1f..6f,
                        steps = 4
                    )
                }

                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(gen.eccLabel, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        QrEccLevel.entries.forEach { lvl ->
                            ChoiceButton(
                                selected = style.ecc == lvl,
                                label = lvl.name,
                                modifier = Modifier.weight(1f),
                                onClick = { style = style.copy(ecc = lvl) }
                            )
                        }
                    }
                    if (style.logoMode != QrLogoMode.NONE && style.ecc != QrEccLevel.H) {
                        Text(
                            text = gen.eccAutoHint,
                            style = MaterialTheme.typography.bodySmall,
                            color = WarnAmber
                        )
                    }
                }
            }

            // TAB 3: LOGO, FRAME, SAVED STYLES & BATCH ZIP
            if (activeTab == StudioTab.LOGO_FRAME) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(gen.logoLabel, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                    ) {
                        ChoiceButton(
                            selected = style.logoMode == QrLogoMode.NONE,
                            label = gen.logoNone,
                            modifier = Modifier.weight(1f),
                            onClick = { style = style.copy(logoMode = QrLogoMode.NONE) }
                        )
                        ChoiceButton(
                            selected = style.logoMode == QrLogoMode.QR_SAIN,
                            label = gen.logoQrSain,
                            modifier = Modifier.weight(1f),
                            onClick = { style = style.copy(logoMode = QrLogoMode.QR_SAIN, ecc = QrEccLevel.H) }
                        )
                        ChoiceButton(
                            selected = style.logoMode == QrLogoMode.CUSTOM,
                            label = gen.logoUpload,
                            modifier = Modifier.weight(1f),
                            onClick = { logoPickerLauncher.launch("image/*") }
                        )
                    }

                    if (style.logoMode != QrLogoMode.NONE) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .padding(top = 6.dp),
                            horizontalArrangement = Arrangement.SpaceBetween
                        ) {
                            Text(gen.logoSize, style = MaterialTheme.typography.labelMedium)
                            Text(
                                text = "${(style.logoScale * 100f).roundToInt()}%",
                                style = MaterialTheme.typography.labelMedium.copy(fontFamily = comfortMonospaceFamily())
                            )
                        }
                        Slider(
                            value = style.logoScale,
                            onValueChange = { style = style.copy(logoScale = it.coerceIn(0.14f, 0.28f)) },
                            valueRange = 0.14f..0.28f
                        )
                    }
                }

                HorizontalDivider()

                CheckboxRow(
                    checked = style.frameEnabled,
                    label = gen.frameEnable,
                    onCheckedChange = { style = style.copy(frameEnabled = it) }
                )

                if (style.frameEnabled) {
                    OutlinedTextField(
                        value = style.frameText,
                        onValueChange = { style = style.copy(frameText = it.take(32)) },
                        label = { Text(gen.frameTextLabel) },
                        placeholder = { Text(gen.frameTextPlaceholder) },
                        singleLine = true,
                        shape = RoundedCornerShape(6.dp),
                        modifier = Modifier.fillMaxWidth()
                    )
                    ColorPickerSection(
                        label = gen.frameColor,
                        hex = style.frameColor,
                        swatches = QrStudioEngine.COLOR_SWATCHES_FG,
                        onHexChange = { style = style.copy(frameColor = it) }
                    )
                    ColorPickerSection(
                        label = gen.frameTextColor,
                        hex = style.frameTextColor,
                        swatches = QrStudioEngine.COLOR_SWATCHES_BG,
                        onHexChange = { style = style.copy(frameTextColor = it) }
                    )
                }

                HorizontalDivider()

                // Saved Custom Styles
                Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text(gen.savedStylesLabel, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.spacedBy(8.dp),
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        OutlinedTextField(
                            value = presetNameInput,
                            onValueChange = { presetNameInput = it.take(24) },
                            placeholder = { Text(gen.presetNamePlaceholder) },
                            singleLine = true,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.weight(1f)
                        )
                        OutlinedButton(
                            onClick = {
                                val trimmed = presetNameInput.trim()
                                if (trimmed.isNotEmpty()) {
                                    val next = (
                                        listOf(QrPreset(System.currentTimeMillis().toString(), trimmed, style)) +
                                            savedPresets.filterNot { it.name.equals(trimmed, ignoreCase = true) }
                                        ).take(12)
                                    savedPresets = next
                                    store.saveCustomQrPresets(next)
                                    presetNameInput = ""
                                }
                            },
                            enabled = presetNameInput.trim().isNotEmpty(),
                            shape = RoundedCornerShape(6.dp),
                            colors = ButtonDefaults.outlinedButtonColors(
                                contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                            ),
                            modifier = Modifier.defaultMinSize(minHeight = 48.dp)
                        ) {
                            Icon(Icons.Rounded.Save, contentDescription = null, modifier = Modifier.size(16.dp))
                            Spacer(Modifier.width(4.dp))
                            Text(gen.savePreset)
                        }
                    }

                    if (savedPresets.isNotEmpty()) {
                        Row(
                            modifier = Modifier
                                .fillMaxWidth()
                                .horizontalScroll(rememberScrollState()),
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            savedPresets.forEach { preset ->
                                Surface(
                                    shape = RoundedCornerShape(6.dp),
                                    color = MaterialTheme.colorScheme.surfaceVariant
                                ) {
                                    Row(
                                        verticalAlignment = Alignment.CenterVertically,
                                        modifier = Modifier.padding(start = 10.dp, end = 2.dp)
                                    ) {
                                        Row(
                                            verticalAlignment = Alignment.CenterVertically,
                                            horizontalArrangement = Arrangement.spacedBy(6.dp),
                                            modifier = Modifier
                                                .clickable { style = preset.config }
                                                .padding(vertical = 8.dp)
                                        ) {
                                            Box(
                                                modifier = Modifier
                                                    .size(10.dp)
                                                    .clip(CircleShape)
                                                    .background(Color(QrStudioEngine.parseColorSafe(preset.config.fgColor, android.graphics.Color.BLACK)))
                                            )
                                            Text(
                                                text = preset.name,
                                                style = MaterialTheme.typography.labelMedium,
                                                fontWeight = FontWeight.Medium
                                            )
                                        }
                                        IconButton(
                                            onClick = {
                                                val next = savedPresets.filterNot { it.id == preset.id }
                                                savedPresets = next
                                                store.saveCustomQrPresets(next)
                                            },
                                            modifier = Modifier.size(32.dp)
                                        ) {
                                            Icon(
                                                imageVector = Icons.Rounded.Delete,
                                                contentDescription = gen.deletePreset,
                                                tint = MaterialTheme.colorScheme.onSurfaceVariant,
                                                modifier = Modifier.size(14.dp)
                                            )
                                        }
                                    }
                                }
                            }
                        }
                    }
                }

                HorizontalDivider()

                // Batch CSV / TXT -> ZIP
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    Text(gen.batchTitle, style = MaterialTheme.typography.labelMedium, fontWeight = FontWeight.SemiBold)
                    Text(
                        text = gen.batchHint,
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    OutlinedButton(
                        onClick = {
                            batchPickerLauncher.launch(
                                arrayOf("text/csv", "text/plain", "text/comma-separated-values", "*/*")
                            )
                        },
                        enabled = !isBatchRunning,
                        shape = RoundedCornerShape(6.dp),
                        colors = ButtonDefaults.outlinedButtonColors(
                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                        ),
                        modifier = Modifier.defaultMinSize(minHeight = 44.dp)
                    ) {
                        Icon(Icons.Rounded.TableChart, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(gen.batchBtn)
                    }
                    batchMessage?.let { msg ->
                        Text(
                            text = msg,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onPrimaryContainer,
                            fontWeight = FontWeight.Medium
                        )
                    }
                }
            }
        }
    }

    // Fullscreen High-Brightness QR Dialog
    val fullBmp = fullscreenBitmap
    if (showFullscreen && fullBmp != null) {
        Dialog(
            onDismissRequest = { showFullscreen = false },
            properties = DialogProperties(
                usePlatformDefaultWidth = false,
                decorFitsSystemWindows = false
            )
        ) {
            val activityWindow = remember(context) { context.findActivity()?.window }
            val dialogWindow = (LocalView.current.parent as? DialogWindowProvider)?.window

            DisposableEffect(activityWindow, dialogWindow) {
                val prevBrightness = activityWindow?.attributes?.screenBrightness
                    ?: WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_NONE

                activityWindow?.let { win ->
                    val lp = win.attributes
                    lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL
                    win.attributes = lp
                }
                dialogWindow?.let { win ->
                    val lp = win.attributes
                    lp.screenBrightness = WindowManager.LayoutParams.BRIGHTNESS_OVERRIDE_FULL
                    win.attributes = lp
                }

                onDispose {
                    activityWindow?.let { win ->
                        val lp = win.attributes
                        lp.screenBrightness = prevBrightness
                        win.attributes = lp
                    }
                }
            }

            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xE60B111A))
                    .clickable(
                        indication = null,
                        interactionSource = remember { MutableInteractionSource() }
                    ) { showFullscreen = false }
                    .padding(24.dp),
                contentAlignment = Alignment.Center
            ) {
                Column(
                    horizontalAlignment = Alignment.CenterHorizontally,
                    verticalArrangement = Arrangement.spacedBy(16.dp)
                ) {
                    Surface(
                        shape = RoundedCornerShape(6.dp),
                        color = Color.White,
                        modifier = Modifier
                            .widthIn(max = 360.dp)
                            .fillMaxWidth()
                            .clickable(
                                indication = null,
                                interactionSource = remember { MutableInteractionSource() }
                            ) {}
                    ) {
                        Column(
                            modifier = Modifier.padding(24.dp),
                            horizontalAlignment = Alignment.CenterHorizontally,
                            verticalArrangement = Arrangement.spacedBy(14.dp)
                        ) {
                            Image(
                                bitmap = fullBmp.asImageBitmap(),
                                contentDescription = copy.generatorTitle,
                                contentScale = ContentScale.Fit,
                                modifier = Modifier.size(260.dp)
                            )
                            Surface(
                                shape = RoundedCornerShape(4.dp),
                                color = Color(0xFFF3F4F6),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text(
                                    text = payload,
                                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = comfortMonospaceFamily()),
                                    color = Color(0xFF0F172A),
                                    textAlign = TextAlign.Center,
                                    maxLines = 4,
                                    overflow = TextOverflow.Ellipsis,
                                    modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)
                                )
                            }
                        }
                    }

                    Text(
                        text = copy.tapOutsideQrToClose,
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFFCBD5E1),
                        textAlign = TextAlign.Center
                    )
                }
            }
        }
    }
}

@Composable
private fun StudioActionButton(
    enabled: Boolean,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    OutlinedButton(
        onClick = onClick,
        enabled = enabled,
        shape = RoundedCornerShape(6.dp),
        contentPadding = PaddingValues(horizontal = 8.dp, vertical = 8.dp),
        colors = ButtonDefaults.outlinedButtonColors(
            containerColor = MaterialTheme.colorScheme.surface,
            contentColor = MaterialTheme.colorScheme.onPrimaryContainer
        ),
        modifier = modifier.defaultMinSize(minHeight = 40.dp)
    ) {
        Icon(icon, contentDescription = null, modifier = Modifier.size(15.dp))
        Spacer(Modifier.width(4.dp))
        Text(
            text = label,
            style = MaterialTheme.typography.labelSmall,
            fontWeight = FontWeight.SemiBold,
            maxLines = 1,
            overflow = TextOverflow.Ellipsis
        )
    }
}

@Composable
private fun StudioTabButton(
    selected: Boolean,
    icon: androidx.compose.ui.graphics.vector.ImageVector,
    label: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(4.dp),
        color = if (selected) MaterialTheme.colorScheme.surface else Color.Transparent,
        modifier = modifier
            .defaultMinSize(minHeight = 40.dp)
            .clickable(onClick = onClick)
    ) {
        Row(
            modifier = Modifier.padding(horizontal = 6.dp, vertical = 8.dp),
            horizontalArrangement = Arrangement.Center,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Icon(
                imageVector = icon,
                contentDescription = null,
                tint = if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.size(15.dp)
            )
            Spacer(Modifier.width(4.dp))
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.SemiBold,
                color = if (selected) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun ChoiceButton(
    selected: Boolean,
    label: String,
    modifier: Modifier = Modifier,
    onClick: () -> Unit
) {
    Surface(
        shape = RoundedCornerShape(6.dp),
        color = if (selected) MaterialTheme.colorScheme.primary else MaterialTheme.colorScheme.surfaceVariant,
        modifier = modifier
            .defaultMinSize(minHeight = 36.dp)
            .clickable(onClick = onClick)
    ) {
        Box(
            contentAlignment = Alignment.Center,
            modifier = Modifier.padding(horizontal = 10.dp, vertical = 8.dp)
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.SemiBold,
                color = if (selected) MaterialTheme.colorScheme.onPrimary else MaterialTheme.colorScheme.onSurface,
                maxLines = 1,
                overflow = TextOverflow.Ellipsis
            )
        }
    }
}

@Composable
private fun CheckboxRow(
    checked: Boolean,
    label: String,
    onCheckedChange: (Boolean) -> Unit
) {
    Row(
        verticalAlignment = Alignment.CenterVertically,
        modifier = Modifier
            .fillMaxWidth()
            .clickable { onCheckedChange(!checked) }
            .padding(vertical = 2.dp)
    ) {
        Checkbox(checked = checked, onCheckedChange = onCheckedChange)
        Spacer(Modifier.width(4.dp))
        Text(text = label, style = MaterialTheme.typography.bodySmall)
    }
}

@Composable
private fun ColorPickerSection(
    label: String,
    hex: String,
    swatches: List<String>,
    enabled: Boolean = true,
    onHexChange: (String) -> Unit
) {
    var draftHex by remember(hex) { mutableStateOf(hex) }

    Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                text = label,
                style = MaterialTheme.typography.labelMedium,
                fontWeight = FontWeight.SemiBold,
                color = if (enabled) MaterialTheme.colorScheme.onSurface else MaterialTheme.colorScheme.onSurfaceVariant
            )
            OutlinedTextField(
                value = if (enabled) draftHex else "ALPHA",
                onValueChange = { raw ->
                    draftHex = raw.take(7)
                    val normalized = QrStudioEngine.normalizeHexColor(raw, "")
                    if (normalized.isNotEmpty()) {
                        onHexChange(normalized)
                    }
                },
                enabled = enabled,
                singleLine = true,
                textStyle = MaterialTheme.typography.labelSmall.copy(fontFamily = comfortMonospaceFamily()),
                shape = RoundedCornerShape(6.dp),
                modifier = Modifier.width(106.dp)
            )
        }
        if (enabled) {
            Row(
                modifier = Modifier
                    .fillMaxWidth()
                    .horizontalScroll(rememberScrollState()),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                swatches.forEach { swatch ->
                    val isSelected = swatch.equals(hex, ignoreCase = true)
                    Box(
                        modifier = Modifier
                            .size(28.dp)
                            .clip(CircleShape)
                            .background(Color(QrStudioEngine.parseColorSafe(swatch, android.graphics.Color.BLACK)))
                            .border(
                                width = if (isSelected) 2.5.dp else 1.dp,
                                color = if (isSelected) MintEmerald else MaterialTheme.colorScheme.outline,
                                shape = CircleShape
                            )
                            .clickable {
                                draftHex = swatch
                                onHexChange(swatch)
                            }
                    )
                }
            }
        }
    }
}

private tailrec fun Context.findActivity(): Activity? = when (this) {
    is Activity -> this
    is ContextWrapper -> baseContext.findActivity()
    else -> null
}

private fun writeBitmapExport(
    context: Context,
    bitmap: Bitmap,
    filename: String,
    format: Bitmap.CompressFormat
): File? = try {
    val dir = File(context.cacheDir, "exports").apply { mkdirs() }
    val file = File(dir, filename)
    FileOutputStream(file).use { out ->
        bitmap.compress(format, if (format == Bitmap.CompressFormat.JPEG) 95 else 100, out)
    }
    bitmap.recycle()
    file
} catch (_: Exception) {
    bitmap.recycle()
    null
}

private fun writeTextExport(context: Context, content: String, filename: String): File? = try {
    val dir = File(context.cacheDir, "exports").apply { mkdirs() }
    val file = File(dir, filename)
    file.writeText(content, Charsets.UTF_8)
    file
} catch (_: Exception) {
    null
}

private fun shareExportFile(context: Context, file: File, mimeType: String, title: String) {
    try {
        val uri = FileProvider.getUriForFile(context, "${context.packageName}.fileprovider", file)
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = mimeType
            putExtra(Intent.EXTRA_STREAM, uri)
            clipData = ClipData.newRawUri("", uri)
            addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
        }
        context.startActivity(Intent.createChooser(intent, title))
    } catch (_: Exception) {
    }
}
