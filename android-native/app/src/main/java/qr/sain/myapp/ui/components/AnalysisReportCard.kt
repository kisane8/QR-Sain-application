package qr.sain.myapp.ui.components

import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.speech.tts.TextToSpeech
import android.speech.tts.UtteranceProgressListener
import android.widget.Toast
import androidx.browser.customtabs.CustomTabsIntent
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.VolumeUp
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.Dangerous
import androidx.compose.material.icons.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Share
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Warning
import androidx.compose.material.icons.rounded.Wifi
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import java.util.Locale
import qr.sain.myapp.i18n.AppCopy
import qr.sain.myapp.model.AnalysisResult
import qr.sain.myapp.model.AppLanguage
import qr.sain.myapp.model.CheckCategory
import qr.sain.myapp.model.CheckStatus
import qr.sain.myapp.model.PayloadKind
import qr.sain.myapp.model.SecurityCheck
import qr.sain.myapp.model.VerdictLevel
import qr.sain.myapp.ui.theme.DangerRose
import qr.sain.myapp.ui.theme.DangerRoseBg
import qr.sain.myapp.ui.theme.SafeEmerald
import qr.sain.myapp.ui.theme.SafeEmeraldBg
import qr.sain.myapp.ui.theme.WarnAmber
import qr.sain.myapp.ui.theme.WarnAmberBg
import qr.sain.myapp.ui.theme.adaptiveDangerTextColor
import qr.sain.myapp.ui.theme.adaptiveSafeTextColor
import qr.sain.myapp.ui.theme.adaptiveWarnTextColor
import qr.sain.myapp.ui.theme.comfortMonospaceFamily

@Composable
fun AnalysisReportCard(
    result: AnalysisResult?,
    isAnalyzing: Boolean,
    error: String?,
    onReset: () -> Unit,
    onCancel: () -> Unit = {},
    copy: AppCopy,
    lang: AppLanguage = AppLanguage.FR,
    analyzingPayload: String? = null,
    partialChecks: List<SecurityCheck> = emptyList(),
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val mainExecutor = remember(context) { ContextCompat.getMainExecutor(context) }
    var showOpenWarning by remember { mutableStateOf(false) }
    var ttsReady by remember { mutableStateOf(false) }
    var isSpeaking by remember { mutableStateOf(false) }
    var ttsInstance by remember { mutableStateOf<TextToSpeech?>(null) }

    DisposableEffect(context) {
        var localTts: TextToSpeech? = null
        val created = TextToSpeech(context.applicationContext) { status ->
            mainExecutor.execute {
                ttsReady = status == TextToSpeech.SUCCESS
            }
        }
        created.setOnUtteranceProgressListener(object : UtteranceProgressListener() {
            override fun onStart(utteranceId: String?) {
                mainExecutor.execute { isSpeaking = true }
            }

            override fun onDone(utteranceId: String?) {
                mainExecutor.execute { isSpeaking = false }
            }

            @Deprecated("Deprecated in Java")
            override fun onError(utteranceId: String?) {
                mainExecutor.execute { isSpeaking = false }
            }

            override fun onError(utteranceId: String?, errorCode: Int) {
                mainExecutor.execute { isSpeaking = false }
            }
        })
        localTts = created
        ttsInstance = created
        onDispose {
            isSpeaking = false
            ttsReady = false
            localTts?.stop()
            localTts?.shutdown()
            ttsInstance = null
        }
    }

    LaunchedEffect(result?.id, isAnalyzing) {
        ttsInstance?.stop()
        isSpeaking = false
    }

    if (isAnalyzing) {
        val visiblePartialChecks = partialChecks.filterNot {
            it.category == CheckCategory.DNS && it.status == CheckStatus.UNAVAILABLE
        }
        Card(
            modifier = modifier
                .fillMaxWidth()
                .semantics { liveRegion = LiveRegionMode.Polite },
            shape = RoundedCornerShape(6.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(modifier = Modifier.fillMaxWidth()) {
                LinearProgressIndicator(
                    modifier = Modifier.fillMaxWidth(),
                    color = Color(0xFF34D399),
                    trackColor = Color(0xFF34D399).copy(alpha = 0.25f)
                )
                Column(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(SafeEmeraldBg)
                        .padding(18.dp),
                    verticalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.SpaceBetween
                    ) {
                        Row(
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(6.dp)
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.CheckCircle,
                                contentDescription = null,
                                tint = Color(0xFF065F46),
                                modifier = Modifier.size(18.dp)
                            )
                            Text(
                                text = copy.analyzingBadge,
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF064E3B)
                            )
                        }
                        CircularProgressIndicator(
                            modifier = Modifier.size(18.dp),
                            strokeWidth = 2.5.dp,
                            color = Color(0xFF065F46)
                        )
                    }
                    Text(
                        text = copy.analyzingTitle,
                        style = MaterialTheme.typography.titleMedium,
                        fontWeight = FontWeight.Bold,
                        color = Color(0xFF022C22),
                        modifier = Modifier.semantics { heading() }
                    )
                    Text(
                        text = copy.analyzingDesc,
                        style = MaterialTheme.typography.bodySmall,
                        color = Color(0xFF065F46)
                    )
                }

                if (!analyzingPayload.isNullOrBlank()) {
                    Column(
                        modifier = Modifier
                            .fillMaxWidth()
                            .background(MaterialTheme.colorScheme.surfaceVariant)
                            .padding(14.dp),
                        verticalArrangement = Arrangement.spacedBy(4.dp)
                    ) {
                        Text(
                            text = copy.analyzingPayloadLabel,
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        Text(
                            text = analyzingPayload,
                            style = MaterialTheme.typography.bodySmall.copy(fontFamily = comfortMonospaceFamily()),
                            color = MaterialTheme.colorScheme.onSurface
                        )
                    }
                }

                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(horizontal = 16.dp, vertical = 12.dp),
                    horizontalArrangement = Arrangement.SpaceBetween,
                    verticalAlignment = Alignment.CenterVertically
                ) {
                    if (visiblePartialChecks.isNotEmpty()) {
                        Text(
                            text = copy.checksCount(visiblePartialChecks.size),
                            style = MaterialTheme.typography.labelMedium,
                            fontWeight = FontWeight.SemiBold,
                            color = adaptiveSafeTextColor()
                        )
                    } else {
                        Spacer(Modifier.width(1.dp))
                    }
                    OutlinedButton(
                        onClick = onCancel,
                        shape = RoundedCornerShape(6.dp),
                        colors = ButtonDefaults.outlinedButtonColors(
                            contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                        )
                    ) {
                        Icon(Icons.Rounded.Close, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(copy.cancelAnalysisBtn)
                    }
                }

                if (visiblePartialChecks.isNotEmpty()) {
                    HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.45f))
                    Column(modifier = Modifier.padding(horizontal = 18.dp, vertical = 8.dp)) {
                        visiblePartialChecks.forEachIndexed { idx, chk ->
                            if (idx > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.4f))
                            CheckResultRow(chk = chk, copy = copy)
                        }
                    }
                }
            }
        }
        return
    }

    if (error != null) {
        Card(
            modifier = modifier
                .fillMaxWidth()
                .semantics { liveRegion = LiveRegionMode.Assertive },
            shape = RoundedCornerShape(6.dp),
            colors = CardDefaults.cardColors(containerColor = DangerRoseBg)
        ) {
            Column(modifier = Modifier.padding(20.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                Text(error, color = DangerRose, fontWeight = FontWeight.SemiBold)
                TextButton(
                    onClick = onReset,
                    colors = ButtonDefaults.textButtonColors(
                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                    )
                ) {
                    Text(copy.newScan)
                }
            }
        }
        return
    }

    if (result == null) {
        Card(
            modifier = modifier.fillMaxWidth(),
            shape = RoundedCornerShape(6.dp),
            colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
        ) {
            Column(
                modifier = Modifier.padding(18.dp),
                verticalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                Text(
                    copy.idleTitle,
                    style = MaterialTheme.typography.titleMedium,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.semantics { heading() }
                )
                Text(
                    copy.idleDesc,
                    style = MaterialTheme.typography.bodySmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
            }
        }
        return
    }

    val (verdictColor, verdictBg, verdictLabel, verdictIcon) = when (result.verdict) {
        VerdictLevel.MALICIOUS -> Quad(DangerRose, DangerRoseBg, copy.verdictMalicious, Icons.Rounded.Dangerous)
        VerdictLevel.SUSPICIOUS -> Quad(WarnAmber, WarnAmberBg, copy.verdictSuspicious, Icons.Rounded.Warning)
        VerdictLevel.SAFE -> Quad(SafeEmerald, SafeEmeraldBg, copy.verdictSafe, Icons.Rounded.CheckCircle)
    }

    Card(
        modifier = modifier
            .fillMaxWidth()
            .semantics { liveRegion = LiveRegionMode.Polite },
        shape = RoundedCornerShape(6.dp),
        colors = CardDefaults.cardColors(containerColor = MaterialTheme.colorScheme.surface)
    ) {
        Column(modifier = Modifier.padding(18.dp), verticalArrangement = Arrangement.spacedBy(14.dp)) {
            // Verdict header banner
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = verdictBg,
                modifier = Modifier.fillMaxWidth()
            ) {
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .padding(14.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(12.dp)
                ) {
                    Row(
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(verdictIcon, contentDescription = null, tint = verdictColor)
                        Column {
                            Text(
                                verdictLabel,
                                style = MaterialTheme.typography.titleSmall,
                                fontWeight = FontWeight.Bold,
                                color = verdictColor,
                                modifier = Modifier.semantics { heading() }
                            )
                            Text(
                                result.summary,
                                style = MaterialTheme.typography.bodySmall,
                                color = Color(0xFF0F172A)
                            )
                        }
                    }
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = verdictColor
                    ) {
                        Text(
                            "${copy.riskLabel} ${result.riskScore}/100",
                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp),
                            color = Color.White,
                            style = MaterialTheme.typography.labelSmall,
                            fontWeight = FontWeight.Bold
                        )
                    }
                }
            }

            Text(
                result.recommendation,
                style = MaterialTheme.typography.bodyMedium,
                color = MaterialTheme.colorScheme.onSurface
            )

            // Raw payload band
            Column(
                modifier = Modifier
                    .fillMaxWidth()
                    .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(6.dp))
                    .padding(12.dp),
                verticalArrangement = Arrangement.spacedBy(4.dp)
            ) {
                Text(
                    copy.rawPayloadLabel,
                    style = MaterialTheme.typography.labelSmall,
                    color = MaterialTheme.colorScheme.onSurfaceVariant
                )
                Text(
                    result.rawContent,
                    style = MaterialTheme.typography.bodySmall.copy(fontFamily = comfortMonospaceFamily()),
                    color = MaterialTheme.colorScheme.onSurface
                )
            }

            // Domain age & redirect chain
            if (result.payloadKind == PayloadKind.URL) {
                val ageLabel = when (val days = result.domainAgeDays) {
                    null -> copy.unknownAge
                    in 0..59 -> copy.daysAge(days)
                    in 60..729 -> copy.monthsAge(days / 30)
                    else -> copy.yearsAge(days / 365)
                }

                Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                    result.finalUrl?.let { finalUrl ->
                        Text(
                            "${copy.finalDestination}: $finalUrl",
                            style = MaterialTheme.typography.bodySmall,
                            fontWeight = FontWeight.Medium
                        )
                    }
                    Text(
                        "${result.registrableDomain.orEmpty()} · $ageLabel" +
                            (result.registrar?.let { " · $it" } ?: ""),
                        style = MaterialTheme.typography.bodySmall,
                        color = MaterialTheme.colorScheme.onSurfaceVariant
                    )
                    if (result.redirectChain.size > 1) {
                        Text(
                            copy.redirectDetected(result.redirectChain.size - 1) + ": " +
                                result.redirectChain.joinToString(" → ") { "${it.host} (${it.statusCode})" },
                            style = MaterialTheme.typography.labelSmall,
                            color = adaptiveWarnTextColor()
                        )
                    }
                }
            }

            // Wi-Fi block
            result.wifiDetails?.let { wifi ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .background(MaterialTheme.colorScheme.surfaceVariant, RoundedCornerShape(6.dp))
                        .padding(12.dp),
                    verticalAlignment = Alignment.CenterVertically,
                    horizontalArrangement = Arrangement.spacedBy(10.dp)
                ) {
                    Icon(Icons.Rounded.Wifi, contentDescription = null, tint = MaterialTheme.colorScheme.primary)
                    Column {
                        Text("${copy.wifiNetwork}: ${wifi.ssid}", fontWeight = FontWeight.SemiBold, style = MaterialTheme.typography.bodySmall)
                        Text(
                            "${copy.wifiSecurity}: ${wifi.encryption}" + if (wifi.hidden) copy.wifiHidden else "",
                            style = MaterialTheme.typography.labelSmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                    }
                }
            }

            // Action buttons
            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        val cm = context.getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                        cm.setPrimaryClip(ClipData.newPlainText("QR Sain", result.rawContent))
                        Toast.makeText(context, copy.copiedToast, Toast.LENGTH_SHORT).show()
                    },
                    shape = RoundedCornerShape(6.dp),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                    ),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(Icons.Rounded.ContentCopy, contentDescription = null, modifier = Modifier.size(16.dp))
                    Spacer(Modifier.width(6.dp))
                    Text(copy.copyText)
                }

                if (result.payloadKind == PayloadKind.URL && !result.finalUrl.isNullOrBlank()) {
                    val isRisky = result.verdict != VerdictLevel.SAFE
                    Button(
                        onClick = {
                            if (isRisky) {
                                showOpenWarning = true
                            } else {
                                openSafeCustomTab(context, result.finalUrl)
                            }
                        },
                        shape = RoundedCornerShape(6.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = if (result.verdict == VerdictLevel.MALICIOUS) DangerRose else MaterialTheme.colorScheme.primary,
                            contentColor = if (result.verdict == VerdictLevel.MALICIOUS) Color.White else MaterialTheme.colorScheme.onPrimary
                        ),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Rounded.OpenInNew, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(if (isRisky) copy.openDespiteAlert else copy.openLink, maxLines = 3)
                    }
                } else {
                    Button(
                        onClick = onReset,
                        shape = RoundedCornerShape(6.dp),
                        colors = ButtonDefaults.buttonColors(
                            containerColor = MaterialTheme.colorScheme.primary,
                            contentColor = MaterialTheme.colorScheme.onPrimary
                        ),
                        modifier = Modifier.weight(1f)
                    ) {
                        Icon(Icons.Rounded.Refresh, contentDescription = null, modifier = Modifier.size(16.dp))
                        Spacer(Modifier.width(6.dp))
                        Text(copy.newScan)
                    }
                }
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.spacedBy(8.dp)
            ) {
                OutlinedButton(
                    onClick = {
                        val tts = ttsInstance
                        if (isSpeaking) {
                            tts?.stop()
                            isSpeaking = false
                        } else if (tts != null && ttsReady) {
                            val targetLocale = Locale.forLanguageTag(lang.intlTag)
                            val langResult = tts.setLanguage(targetLocale)
                            if (langResult == TextToSpeech.LANG_MISSING_DATA ||
                                langResult == TextToSpeech.LANG_NOT_SUPPORTED
                            ) {
                                tts.setLanguage(Locale.getDefault())
                            }
                            val spokenText = "$verdictLabel. ${copy.riskLabel} ${result.riskScore}/100. ${result.summary}. ${result.recommendation}"
                            val status = tts.speak(spokenText, TextToSpeech.QUEUE_FLUSH, null, "qrsain_verdict")
                            isSpeaking = status == TextToSpeech.SUCCESS
                        }
                    },
                    enabled = ttsReady || isSpeaking,
                    shape = RoundedCornerShape(6.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    border = BorderStroke(
                        width = 1.dp,
                        color = if (isSpeaking) SafeEmerald else MaterialTheme.colorScheme.outline
                    ),
                    colors = ButtonDefaults.outlinedButtonColors(
                        containerColor = if (isSpeaking) SafeEmeraldBg else Color.Transparent,
                        contentColor = if (isSpeaking) SafeEmerald else MaterialTheme.colorScheme.onPrimaryContainer
                    ),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = if (isSpeaking) Icons.Rounded.Stop else Icons.AutoMirrored.Rounded.VolumeUp,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(if (isSpeaking) copy.stopListening else copy.listenVerdict, maxLines = 2)
                }

                OutlinedButton(
                    onClick = { shareAnalysisReport(context, result, verdictLabel, copy) },
                    shape = RoundedCornerShape(6.dp),
                    contentPadding = PaddingValues(horizontal = 10.dp, vertical = 8.dp),
                    colors = ButtonDefaults.outlinedButtonColors(
                        contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                    ),
                    modifier = Modifier.weight(1f)
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Share,
                        contentDescription = null,
                        modifier = Modifier.size(16.dp)
                    )
                    Spacer(Modifier.width(6.dp))
                    Text(copy.shareReport, maxLines = 2)
                }
            }

            HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.45f))

            val visibleChecks = result.checks.filterNot {
                it.category == CheckCategory.DNS && it.status == CheckStatus.UNAVAILABLE
            }

            Row(
                modifier = Modifier.fillMaxWidth(),
                horizontalArrangement = Arrangement.SpaceBetween,
                verticalAlignment = Alignment.CenterVertically
            ) {
                Text(
                    copy.checksHeading,
                    style = MaterialTheme.typography.titleSmall,
                    fontWeight = FontWeight.Bold,
                    modifier = Modifier.semantics { heading() }
                )
                Text(copy.checksCount(visibleChecks.size), style = MaterialTheme.typography.labelSmall, color = MaterialTheme.colorScheme.onSurfaceVariant)
            }

            Column {
                visibleChecks.forEachIndexed { idx, chk ->
                    if (idx > 0) HorizontalDivider(color = MaterialTheme.colorScheme.outline.copy(alpha = 0.4f))
                    CheckResultRow(chk = chk, copy = copy)
                }
            }
        }
    }

    if (showOpenWarning && !result.finalUrl.isNullOrBlank()) {
        AlertDialog(
            onDismissRequest = { showOpenWarning = false },
            shape = RoundedCornerShape(6.dp),
            icon = { Icon(Icons.Rounded.Warning, contentDescription = null, tint = DangerRose) },
            title = { Text(copy.warnDialogTitle) },
            text = { Text(copy.warnDialogDesc(result.riskScore)) },
            confirmButton = {
                Button(
                    onClick = { showOpenWarning = false },
                    shape = RoundedCornerShape(6.dp),
                    colors = ButtonDefaults.buttonColors(
                        containerColor = MaterialTheme.colorScheme.primary,
                        contentColor = MaterialTheme.colorScheme.onPrimary
                    )
                ) {
                    Text(copy.stayProtected)
                }
            },
            dismissButton = {
                val dangerText = adaptiveDangerTextColor()
                TextButton(
                    onClick = {
                        showOpenWarning = false
                        openSafeCustomTab(context, result.finalUrl)
                    },
                    colors = ButtonDefaults.textButtonColors(contentColor = dangerText)
                ) {
                    Text(copy.openAnyway, color = dangerText)
                }
            }
        )
    }
}

private fun defangUrl(input: String): String {
    return input
        .replace(Regex("(?i)^https://"), "hxxps://")
        .replace(Regex("(?i)^http://"), "hxxp://")
        .replace(".", "[.]")
}

private fun shareAnalysisReport(
    context: Context,
    result: AnalysisResult,
    verdictLabel: String,
    copy: AppCopy
) {
    val rawTarget = result.finalUrl?.takeIf { it.isNotBlank() } ?: result.rawContent
    val safeTarget = if (result.verdict != VerdictLevel.SAFE && result.payloadKind == PayloadKind.URL) {
        defangUrl(rawTarget)
    } else {
        rawTarget
    }
    val reportText = buildString {
        appendLine("QR Sain — $verdictLabel (${copy.riskLabel} ${result.riskScore}/100)")
        appendLine(result.summary)
        appendLine(result.recommendation)
        append("${copy.rawPayloadLabel}: $safeTarget")
    }
    try {
        val sendIntent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "QR Sain — $verdictLabel")
            putExtra(Intent.EXTRA_TEXT, reportText)
        }
        val chooser = Intent.createChooser(sendIntent, copy.shareReport)
        context.startActivity(chooser)
    } catch (_: Exception) {
    }
}

private fun openSafeCustomTab(context: Context, url: String) {
    val cleanUrl = url.trim()
    if (!cleanUrl.startsWith("https://", ignoreCase = true) && !cleanUrl.startsWith("http://", ignoreCase = true)) {
        return
    }
    try {
        val customTabs = CustomTabsIntent.Builder().setShowTitle(true).build()
        customTabs.launchUrl(context, Uri.parse(cleanUrl))
    } catch (_: Exception) {
        try {
            context.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(cleanUrl)))
        } catch (_: Exception) {
        }
    }
}

@Composable
private fun CheckResultRow(chk: SecurityCheck, copy: AppCopy) {
    val (badgeText, badgeColor) = when (chk.status) {
        CheckStatus.PASS -> copy.statusPass to adaptiveSafeTextColor()
        CheckStatus.WARN -> copy.statusWarn to adaptiveWarnTextColor()
        CheckStatus.FAIL -> copy.statusFail to adaptiveDangerTextColor()
        CheckStatus.UNAVAILABLE -> copy.statusUnavailable to MaterialTheme.colorScheme.onSurfaceVariant
    }
    Column(
        modifier = Modifier
            .fillMaxWidth()
            .padding(vertical = 10.dp),
        verticalArrangement = Arrangement.spacedBy(3.dp)
    ) {
        Row(
            modifier = Modifier.fillMaxWidth(),
            horizontalArrangement = Arrangement.SpaceBetween,
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(
                chk.title,
                style = MaterialTheme.typography.bodySmall,
                fontWeight = FontWeight.SemiBold,
                modifier = Modifier.weight(1f)
            )
            Text(
                badgeText + (chk.latencyMs?.let { if (it > 0) " · ${it}ms" else "" } ?: ""),
                style = MaterialTheme.typography.labelSmall,
                fontWeight = FontWeight.Bold,
                color = badgeColor
            )
        }
        Text(
            chk.detail,
            style = MaterialTheme.typography.bodySmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
        Text(
            chk.source,
            style = MaterialTheme.typography.labelSmall,
            color = MaterialTheme.colorScheme.onSurfaceVariant
        )
    }
}

private data class Quad<A, B, C, D>(val first: A, val second: B, val third: C, val fourth: D)
