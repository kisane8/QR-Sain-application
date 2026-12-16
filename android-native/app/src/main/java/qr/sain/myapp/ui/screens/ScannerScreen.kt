package qr.sain.myapp.ui.screens

import android.Manifest
import android.content.pm.PackageManager
import android.media.AudioManager
import android.media.ToneGenerator
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.PickVisualMediaRequest
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.IntrinsicSize
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.CameraAlt
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.Link
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.SegmentedButton
import androidx.compose.material3.SegmentedButtonDefaults
import androidx.compose.material3.SingleChoiceSegmentedButtonRow
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.runtime.withFrameNanos
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.layout.LayoutCoordinates
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.layout.positionInRoot
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.core.content.ContextCompat
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlin.math.roundToInt
import qr.sain.myapp.i18n.AppCopy
import qr.sain.myapp.model.AnalysisResult
import qr.sain.myapp.model.AppLanguage
import qr.sain.myapp.model.SecurityCheck
import qr.sain.myapp.ui.components.AnalysisReportCard
import qr.sain.myapp.ui.components.QrCameraView
import qr.sain.myapp.ui.components.decodeQrFromUri
import qr.sain.myapp.ui.theme.comfortMonospaceFamily

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun ScannerScreen(
    currentResult: AnalysisResult?,
    isAnalyzing: Boolean,
    analyzingPayload: String?,
    error: String?,
    onAnalyze: (String) -> Unit,
    onCancel: () -> Unit,
    onReset: () -> Unit,
    copy: AppCopy,
    modifier: Modifier = Modifier,
    lang: AppLanguage = AppLanguage.FR,
    partialChecks: List<SecurityCheck> = emptyList(),
    shouldScrollToReport: Boolean = false,
    onScrolledToReport: () -> Unit = {}
) {
    val context = LocalContext.current
    val density = LocalDensity.current
    val haptic = LocalHapticFeedback.current
    val toneGenerator = remember {
        try {
            ToneGenerator(AudioManager.STREAM_NOTIFICATION, 55)
        } catch (_: Exception) {
            null
        }
    }
    DisposableEffect(Unit) {
        onDispose {
            try {
                toneGenerator?.release()
            } catch (_: Exception) {
            }
        }
    }
    val scrollState = rememberScrollState()
    val coroutineScope = rememberCoroutineScope()
    var viewportCoords by remember { mutableStateOf<LayoutCoordinates?>(null) }
    var reportCoords by remember { mutableStateOf<LayoutCoordinates?>(null) }

    var inputMode by remember { mutableIntStateOf(0) } // 0 = Camera, 1 = Image, 2 = Link
    var cameraActive by remember { mutableStateOf(false) }
    var manualInput by remember { mutableStateOf("") }
    var imageError by remember { mutableStateOf<String?>(null) }

    LaunchedEffect(shouldScrollToReport, isAnalyzing, currentResult, error) {
        if (shouldScrollToReport && !isAnalyzing && (currentResult != null || error != null)) {
            withFrameNanos { }
            withFrameNanos { }
            delay(60)
            val vCoords = viewportCoords
            val rCoords = reportCoords
            if (vCoords != null && vCoords.isAttached && rCoords != null && rCoords.isAttached) {
                val deltaY = rCoords.positionInRoot().y - vCoords.positionInRoot().y
                val topMarginPx = with(density) { 12.dp.toPx() }
                val targetScroll = (scrollState.value + deltaY - topMarginPx)
                    .roundToInt()
                    .coerceIn(0, scrollState.maxValue)
                scrollState.animateScrollTo(targetScroll)
            } else {
                scrollState.animateScrollTo(scrollState.maxValue)
            }
            onScrolledToReport()
        }
    }

    var hasCameraPermission by remember {
        mutableStateOf(
            ContextCompat.checkSelfPermission(context, Manifest.permission.CAMERA) ==
                PackageManager.PERMISSION_GRANTED
        )
    }

    val permissionLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.RequestPermission()
    ) { granted ->
        hasCameraPermission = granted
        if (granted) {
            cameraActive = true
        }
    }

    val photoPickerLauncher = rememberLauncherForActivityResult(
        ActivityResultContracts.PickVisualMedia()
    ) { uri ->
        if (uri != null) {
            imageError = null
            decodeQrFromUri(context, uri) { decoded ->
                if (decoded != null) {
                    try {
                        haptic.performHapticFeedback(HapticFeedbackType.LongPress)
                    } catch (_: Exception) {
                    }
                    try {
                        toneGenerator?.startTone(ToneGenerator.TONE_PROP_BEEP, 110)
                    } catch (_: Exception) {
                    }
                    onAnalyze(decoded)
                } else {
                    imageError = copy.noQrFound
                }
            }
        }
    }

    Box(
        modifier = modifier.onGloballyPositioned { viewportCoords = it }
    ) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(scrollState)
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(18.dp)
        ) {
        // Title & mode selector directly on main canvas (#0B111A / #F3F4F6), no enclosing card
        Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(
                copy.scannerTitle,
                style = MaterialTheme.typography.titleLarge,
                fontWeight = FontWeight.Bold,
                modifier = Modifier.semantics { heading() }
            )
            Text(
                copy.scannerSubtitle,
                style = MaterialTheme.typography.bodySmall,
                color = MaterialTheme.colorScheme.onSurfaceVariant
            )
        }

        val modes = listOf(
            copy.tabCamera to Icons.Rounded.CameraAlt,
            copy.tabImage to Icons.Rounded.Image,
            copy.tabLink to Icons.Rounded.Link
        )

        SingleChoiceSegmentedButtonRow(modifier = Modifier.fillMaxWidth()) {
            modes.forEachIndexed { index, (label, icon) ->
                SegmentedButton(
                    selected = inputMode == index,
                    onClick = {
                        inputMode = index
                        if (index != 0) cameraActive = false
                    },
                    shape = RoundedCornerShape(6.dp),
                    colors = SegmentedButtonDefaults.colors(
                        activeContainerColor = MaterialTheme.colorScheme.secondaryContainer,
                        activeContentColor = MaterialTheme.colorScheme.onSecondaryContainer,
                        inactiveContainerColor = MaterialTheme.colorScheme.surface,
                        inactiveContentColor = MaterialTheme.colorScheme.onSurface
                    ),
                    icon = { Icon(icon, contentDescription = null, modifier = Modifier.size(16.dp)) }
                ) {
                    Text(label, maxLines = 2, overflow = TextOverflow.Ellipsis)
                }
            }
        }

        when (inputMode) {
            0 -> {
                if (hasCameraPermission && cameraActive) {
                    val liveProgressText = if (partialChecks.isNotEmpty()) {
                        "${copy.checksCount(partialChecks.size)} · ${partialChecks.last().title}"
                    } else null
                    QrCameraView(
                        flashLabel = copy.flashLabel,
                        switchCameraLabel = copy.switchCameraLabel,
                        zoomInLabel = copy.zoomInLabel,
                        zoomOutLabel = copy.zoomOutLabel,
                        stopLabel = copy.stopCameraLabel,
                        onStopCamera = { cameraActive = false },
                        onQrDetected = { raw ->
                            if (!isAnalyzing) {
                                cameraActive = false
                                onAnalyze(raw)
                            }
                        },
                        isAnalyzing = isAnalyzing,
                        analyzingBadge = copy.analyzingBadge,
                        analyzingLabel = copy.analyzingLiveLabel,
                        analyzingPayload = analyzingPayload,
                        analyzingProgress = liveProgressText
                    )
                } else {
                    Box(
                        modifier = Modifier
                            .fillMaxWidth()
                            .height(290.dp)
                            .clip(RoundedCornerShape(6.dp))
                            .background(Color(0xFF070B11)),
                        contentAlignment = Alignment.Center
                    ) {
                        // Subtle optical corner reticles in idle viewfinder
                        Canvas(modifier = Modifier.fillMaxSize()) {
                            val frameSize = size.minDimension * 0.62f
                            val left = (size.width - frameSize) / 2f
                            val top = (size.height - frameSize) / 2f
                            val right = left + frameSize
                            val bottom = top + frameSize
                            val cornerLen = 28f
                            val stroke = 5f
                            val reticleColor = Color(0xFF34D399).copy(alpha = if (isAnalyzing) 1f else 0.32f)

                            drawLine(reticleColor, Offset(left, top), Offset(left + cornerLen, top), stroke)
                            drawLine(reticleColor, Offset(left, top), Offset(left, top + cornerLen), stroke)
                            drawLine(reticleColor, Offset(right - cornerLen, top), Offset(right, top), stroke)
                            drawLine(reticleColor, Offset(right, top), Offset(right, top + cornerLen), stroke)
                            drawLine(reticleColor, Offset(left, bottom - cornerLen), Offset(left, bottom), stroke)
                            drawLine(reticleColor, Offset(left, bottom), Offset(left + cornerLen, bottom), stroke)
                            drawLine(reticleColor, Offset(right - cornerLen, bottom), Offset(right, bottom), stroke)
                            drawLine(reticleColor, Offset(right, bottom - cornerLen), Offset(right, bottom), stroke)
                        }

                        if (isAnalyzing) {
                            Column(
                                modifier = Modifier.padding(20.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(10.dp)
                            ) {
                                Surface(
                                    shape = RoundedCornerShape(4.dp),
                                    color = Color(0xFFD1FAE5)
                                ) {
                                    Row(
                                        modifier = Modifier.padding(horizontal = 10.dp, vertical = 4.dp),
                                        verticalAlignment = Alignment.CenterVertically,
                                        horizontalArrangement = Arrangement.spacedBy(6.dp)
                                    ) {
                                        Icon(
                                            imageVector = Icons.Rounded.CheckCircle,
                                            contentDescription = null,
                                            tint = Color(0xFF065F46),
                                            modifier = Modifier.size(16.dp)
                                        )
                                        Text(
                                            text = copy.analyzingBadge,
                                            style = MaterialTheme.typography.labelMedium,
                                            fontWeight = FontWeight.Bold,
                                            color = Color(0xFF064E3B)
                                        )
                                    }
                                }

                                Row(
                                    verticalAlignment = Alignment.CenterVertically,
                                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                                ) {
                                    CircularProgressIndicator(
                                        modifier = Modifier.size(18.dp),
                                        strokeWidth = 2.5.dp,
                                        color = Color(0xFF34D399)
                                    )
                                    Text(
                                        text = copy.analyzingLiveLabel,
                                        style = MaterialTheme.typography.bodyMedium,
                                        fontWeight = FontWeight.SemiBold,
                                        color = Color.White
                                    )
                                }

                                LinearProgressIndicator(
                                    modifier = Modifier.width(180.dp),
                                    color = Color(0xFF34D399),
                                    trackColor = Color(0xFF16202E)
                                )

                                if (partialChecks.isNotEmpty()) {
                                    Text(
                                        text = "${copy.checksCount(partialChecks.size)} · ${partialChecks.last().title}",
                                        maxLines = 2,
                                        overflow = TextOverflow.Ellipsis,
                                        style = MaterialTheme.typography.labelSmall.copy(fontFamily = comfortMonospaceFamily()),
                                        fontWeight = FontWeight.SemiBold,
                                        color = Color(0xFF34D399)
                                    )
                                }

                                if (!analyzingPayload.isNullOrBlank()) {
                                    Surface(
                                        shape = RoundedCornerShape(4.dp),
                                        color = Color(0xFF121A26)
                                    ) {
                                        Text(
                                            text = analyzingPayload,
                                            maxLines = 2,
                                            overflow = TextOverflow.Ellipsis,
                                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = comfortMonospaceFamily()),
                                            color = Color(0xFFD1FAE5),
                                            modifier = Modifier.padding(horizontal = 10.dp, vertical = 6.dp)
                                        )
                                    }
                                }

                                Button(
                                    onClick = onCancel,
                                    shape = RoundedCornerShape(6.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Color(0xFF16202E),
                                        contentColor = Color(0xFFF1F5F9)
                                    )
                                ) {
                                    Icon(
                                        imageVector = Icons.Rounded.Close,
                                        contentDescription = null,
                                        modifier = Modifier.size(16.dp)
                                    )
                                    Spacer(Modifier.width(6.dp))
                                    Text(copy.cancelAnalysisBtn, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        } else {
                            Column(
                                modifier = Modifier.padding(24.dp),
                                horizontalAlignment = Alignment.CenterHorizontally,
                                verticalArrangement = Arrangement.spacedBy(12.dp)
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.QrCodeScanner,
                                    contentDescription = null,
                                    modifier = Modifier.size(28.dp),
                                    tint = Color(0xFF34D399)
                                )
                                Text(
                                    text = if (hasCameraPermission) copy.cameraReadyPrompt else copy.cameraPermissionDesc,
                                    style = MaterialTheme.typography.bodySmall,
                                    color = Color(0xFFF1F5F9),
                                    textAlign = TextAlign.Center
                                )
                                Button(
                                    onClick = {
                                        if (hasCameraPermission) {
                                            cameraActive = true
                                        } else {
                                            permissionLauncher.launch(Manifest.permission.CAMERA)
                                        }
                                    },
                                    shape = RoundedCornerShape(6.dp),
                                    colors = ButtonDefaults.buttonColors(
                                        containerColor = Color(0xFF34D399),
                                        contentColor = Color(0xFF022C22)
                                    )
                                ) {
                                    Text(copy.enableCamera, fontWeight = FontWeight.SemiBold)
                                }
                            }
                        }
                    }
                }
            }

            1 -> {
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(
                        modifier = Modifier.padding(20.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                        verticalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            Icons.Rounded.Image,
                            contentDescription = null,
                            modifier = Modifier.size(32.dp),
                            tint = MaterialTheme.colorScheme.primary
                        )
                        Text(copy.pickImageTitle, fontWeight = FontWeight.Bold)
                        Text(
                            copy.pickImageSubtitle,
                            style = MaterialTheme.typography.bodySmall,
                            color = MaterialTheme.colorScheme.onSurfaceVariant
                        )
                        imageError?.let {
                            Text(
                                it,
                                color = MaterialTheme.colorScheme.error,
                                style = MaterialTheme.typography.bodySmall,
                                modifier = Modifier.semantics { liveRegion = LiveRegionMode.Assertive }
                            )
                        }
                        Button(
                            onClick = {
                                photoPickerLauncher.launch(
                                    PickVisualMediaRequest(ActivityResultContracts.PickVisualMedia.ImageOnly)
                                )
                            },
                            shape = RoundedCornerShape(6.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = MaterialTheme.colorScheme.primary,
                                contentColor = MaterialTheme.colorScheme.onPrimary
                            )
                        ) {
                            Text(copy.chooseImageBtn)
                        }
                    }
                }
            }

            2 -> {
                Surface(
                    shape = RoundedCornerShape(6.dp),
                    color = MaterialTheme.colorScheme.surface,
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Column(modifier = Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                        Text(copy.manualLabel, style = MaterialTheme.typography.bodySmall, fontWeight = FontWeight.Medium)
                        OutlinedTextField(
                            value = manualInput,
                            onValueChange = { manualInput = it },
                            placeholder = { Text(copy.manualPlaceholder) },
                            singleLine = true,
                            shape = RoundedCornerShape(6.dp),
                            modifier = Modifier.fillMaxWidth()
                        )
                        Button(
                            onClick = {
                                val trimmed = manualInput.trim()
                                if (trimmed.isNotEmpty()) onAnalyze(trimmed)
                            },
                            enabled = manualInput.isNotBlank() && !isAnalyzing,
                            shape = RoundedCornerShape(6.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = MaterialTheme.colorScheme.primary,
                                contentColor = MaterialTheme.colorScheme.onPrimary
                            ),
                            modifier = Modifier.fillMaxWidth()
                        ) {
                            Text(copy.analyzeBtn)
                        }
                    }
                }
            }
        }

        if (isAnalyzing && inputMode != 0) {
            Surface(
                shape = RoundedCornerShape(6.dp),
                color = Color(0xFFD1FAE5),
                modifier = Modifier
                    .fillMaxWidth()
                    .semantics { liveRegion = LiveRegionMode.Polite }
            ) {
                Column(modifier = Modifier.fillMaxWidth()) {
                    LinearProgressIndicator(
                        modifier = Modifier.fillMaxWidth(),
                        color = Color(0xFF34D399),
                        trackColor = Color(0xFF34D399).copy(alpha = 0.25f)
                    )
                    Row(
                        modifier = Modifier.padding(14.dp),
                        verticalAlignment = Alignment.CenterVertically,
                        horizontalArrangement = Arrangement.spacedBy(10.dp)
                    ) {
                        Icon(
                            imageVector = Icons.Rounded.CheckCircle,
                            contentDescription = null,
                            tint = Color(0xFF065F46),
                            modifier = Modifier.size(20.dp)
                        )
                        Column(modifier = Modifier.weight(1f), verticalArrangement = Arrangement.spacedBy(2.dp)) {
                            Text(
                                text = copy.analyzingBadge,
                                style = MaterialTheme.typography.labelLarge,
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF064E3B)
                            )
                            Text(
                                text = if (partialChecks.isNotEmpty()) {
                                    "${copy.checksCount(partialChecks.size)} · ${partialChecks.last().title}"
                                } else {
                                    copy.analyzingLiveLabel
                                },
                                maxLines = 2,
                                overflow = TextOverflow.Ellipsis,
                                style = MaterialTheme.typography.bodySmall,
                                color = Color(0xFF065F46)
                            )
                            if (!analyzingPayload.isNullOrBlank()) {
                                Text(
                                    text = analyzingPayload,
                                    maxLines = 2,
                                    overflow = TextOverflow.Ellipsis,
                                    style = MaterialTheme.typography.labelSmall.copy(fontFamily = comfortMonospaceFamily()),
                                    color = Color(0xFF022C22)
                                )
                            }
                        }
                        CircularProgressIndicator(
                            modifier = Modifier.size(18.dp),
                            strokeWidth = 2.5.dp,
                            color = Color(0xFF065F46)
                        )
                    }
                    Row(
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(start = 14.dp, end = 14.dp, bottom = 14.dp),
                        horizontalArrangement = Arrangement.End
                    ) {
                        Button(
                            onClick = onCancel,
                            shape = RoundedCornerShape(6.dp),
                            colors = ButtonDefaults.buttonColors(
                                containerColor = Color.White,
                                contentColor = Color(0xFF064E3B)
                            )
                        ) {
                            Icon(
                                imageVector = Icons.Rounded.Close,
                                contentDescription = null,
                                modifier = Modifier.size(16.dp)
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(copy.cancelAnalysisBtn, fontWeight = FontWeight.SemiBold)
                        }
                    }
                }
            }
        }

        // Sample payloads directly on canvas using tonal contrast & 6dp corners
        Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
            Text(
                copy.samplesHeading,
                style = MaterialTheme.typography.labelMedium,
                color = MaterialTheme.colorScheme.onSurfaceVariant,
                modifier = Modifier.semantics { heading() }
            )
            copy.samples.chunked(2).forEach { pair ->
                Row(
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(IntrinsicSize.Max),
                    horizontalArrangement = Arrangement.spacedBy(8.dp)
                ) {
                    pair.forEach { sample ->
                        Surface(
                            shape = RoundedCornerShape(6.dp),
                            color = MaterialTheme.colorScheme.surface,
                            modifier = Modifier
                                .weight(1f)
                                .fillMaxHeight()
                                .clickable(enabled = !isAnalyzing) { onAnalyze(sample.payload) }
                        ) {
                            Column(
                                modifier = Modifier.padding(12.dp),
                                verticalArrangement = Arrangement.spacedBy(4.dp)
                            ) {
                                Text(
                                    sample.title,
                                    style = MaterialTheme.typography.labelMedium,
                                    fontWeight = FontWeight.SemiBold
                                )
                                Text(
                                    sample.subtitle,
                                    style = MaterialTheme.typography.labelSmall,
                                    color = MaterialTheme.colorScheme.onSurfaceVariant
                                )
                            }
                        }
                    }
                }
            }
        }

        AnalysisReportCard(
            result = currentResult,
            isAnalyzing = isAnalyzing,
            analyzingPayload = analyzingPayload,
            partialChecks = partialChecks,
            error = error,
            onReset = {
                onReset()
                coroutineScope.launch { scrollState.animateScrollTo(0) }
            },
            onCancel = onCancel,
            copy = copy,
            lang = lang,
            modifier = Modifier.onGloballyPositioned { reportCoords = it }
        )

        Spacer(Modifier.height(12.dp))
        }
    }
}
