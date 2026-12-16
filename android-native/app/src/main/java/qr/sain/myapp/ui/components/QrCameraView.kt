package qr.sain.myapp.ui.components

import android.content.Context
import android.graphics.BitmapFactory
import android.media.AudioManager
import android.media.ToneGenerator
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.util.Size
import androidx.annotation.OptIn
import androidx.camera.core.Camera
import androidx.camera.core.CameraSelector
import androidx.camera.core.ExperimentalGetImage
import androidx.camera.core.ImageAnalysis
import androidx.camera.core.ImageProxy
import androidx.camera.core.Preview
import androidx.camera.core.resolutionselector.ResolutionSelector
import androidx.camera.core.resolutionselector.ResolutionStrategy
import androidx.camera.lifecycle.ProcessCameraProvider
import androidx.camera.view.PreviewView
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.gestures.detectTransformGestures
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Cameraswitch
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.FlashOff
import androidx.compose.material.icons.rounded.FlashOn
import androidx.compose.material.icons.rounded.ZoomIn
import androidx.compose.material.icons.rounded.ZoomOut
import androidx.compose.material3.CircularProgressIndicator
import androidx.compose.material3.FilledTonalIconButton
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.IconButtonDefaults
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.core.content.ContextCompat
import androidx.lifecycle.compose.LocalLifecycleOwner
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import com.google.zxing.BinaryBitmap
import com.google.zxing.DecodeHintType
import com.google.zxing.PlanarYUVLuminanceSource
import com.google.zxing.RGBLuminanceSource
import com.google.zxing.common.HybridBinarizer
import com.google.zxing.qrcode.QRCodeReader
import qr.sain.myapp.ui.theme.comfortMonospaceFamily
import java.util.Locale
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean
import java.util.concurrent.atomic.AtomicLong
import java.util.concurrent.atomic.AtomicReference

@OptIn(ExperimentalGetImage::class)
@Composable
fun QrCameraView(
    flashLabel: String,
    switchCameraLabel: String,
    zoomInLabel: String,
    zoomOutLabel: String,
    stopLabel: String,
    onStopCamera: () -> Unit,
    onQrDetected: (String) -> Unit,
    isAnalyzing: Boolean = false,
    analyzingBadge: String = "",
    analyzingLabel: String = "",
    analyzingPayload: String? = null,
    analyzingProgress: String? = null,
    modifier: Modifier = Modifier
) {
    val context = LocalContext.current
    val lifecycleOwner = LocalLifecycleOwner.current
    val haptic = LocalHapticFeedback.current
    val toneGenerator = remember {
        try {
            ToneGenerator(AudioManager.STREAM_NOTIFICATION, 55)
        } catch (_: Exception) {
            null
        }
    }

    fun emitCaptureCue() {
        try {
            haptic.performHapticFeedback(HapticFeedbackType.LongPress)
        } catch (_: Exception) {
        }
        try {
            toneGenerator?.startTone(ToneGenerator.TONE_PROP_BEEP, 110)
        } catch (_: Exception) {
        }
    }

    var useFrontCamera by remember { mutableStateOf(false) }
    var torchEnabled by remember { mutableStateOf(false) }
    var boundCamera by remember { mutableStateOf<Camera?>(null) }
    var hasTorch by remember { mutableStateOf(false) }
    var zoomRatio by remember { mutableFloatStateOf(1f) }
    var minZoomRatio by remember { mutableFloatStateOf(1f) }
    var maxZoomRatio by remember { mutableFloatStateOf(1f) }
    val lastScannedRef = remember { AtomicReference<Pair<String, Long>?>(null) }
    val mlKitFailedAtRef = remember { AtomicLong(0L) }
    val lastZxingAtRef = remember { AtomicLong(0L) }
    val isDisposedRef = remember { AtomicBoolean(false) }

    val mainExecutor = remember(context) { ContextCompat.getMainExecutor(context) }
    val cameraExecutor = remember { Executors.newSingleThreadExecutor() }
    val scanner = remember {
        val options = BarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
            .build()
        BarcodeScanning.getClient(options)
    }

    val previewView = remember {
        PreviewView(context).apply {
            implementationMode = PreviewView.ImplementationMode.COMPATIBLE
        }
    }

    DisposableEffect(Unit) {
        onDispose {
            isDisposedRef.set(true)
            try {
                scanner.close()
            } catch (_: Exception) {
            }
            try {
                toneGenerator?.release()
            } catch (_: Exception) {
            }
            cameraExecutor.shutdown()
        }
    }

    LaunchedEffect(torchEnabled, boundCamera) {
        if (hasTorch) {
            boundCamera?.cameraControl?.enableTorch(torchEnabled)
        }
    }

    DisposableEffect(useFrontCamera, lifecycleOwner) {
        val cameraProviderFuture = ProcessCameraProvider.getInstance(context)
        var boundAnalysis: ImageAnalysis? = null
        val listener = Runnable {
            try {
                val provider = cameraProviderFuture.get()
                val selector = if (useFrontCamera) {
                    CameraSelector.DEFAULT_FRONT_CAMERA
                } else {
                    CameraSelector.DEFAULT_BACK_CAMERA
                }

                val preview = Preview.Builder().build().also {
                    it.surfaceProvider = previewView.surfaceProvider
                }

                val resolutionSelector = ResolutionSelector.Builder()
                    .setResolutionStrategy(
                        ResolutionStrategy(
                            Size(1280, 720),
                            ResolutionStrategy.FALLBACK_RULE_CLOSEST_HIGHER_THEN_LOWER
                        )
                    )
                    .build()

                val analysis = ImageAnalysis.Builder()
                    .setResolutionSelector(resolutionSelector)
                    .setBackpressureStrategy(ImageAnalysis.STRATEGY_KEEP_ONLY_LATEST)
                    .build()
                boundAnalysis = analysis

                analysis.setAnalyzer(cameraExecutor) { imageProxy ->
                    if (isDisposedRef.get()) {
                        imageProxy.close()
                        return@setAnalyzer
                    }
                    val now = System.currentTimeMillis()
                    val mlKitFailedAt = mlKitFailedAtRef.get()
                    val useZxingFallback = mlKitFailedAt > 0L && (now - mlKitFailedAt) < 6_000L
                    if (useZxingFallback) {
                        try {
                            val prevZxing = lastZxingAtRef.get()
                            if (now - prevZxing >= 350L && lastZxingAtRef.compareAndSet(prevZxing, now)) {
                                val raw = decodeYPlaneWithZxing(imageProxy)
                                if (!raw.isNullOrBlank()) {
                                    val prev = lastScannedRef.get()
                                    if (prev == null || prev.first != raw || now - prev.second > 3000L) {
                                        lastScannedRef.set(raw to now)
                                        mainExecutor.execute {
                                            if (!isDisposedRef.get()) {
                                                emitCaptureCue()
                                                onQrDetected(raw)
                                            }
                                        }
                                    }
                                }
                            }
                        } finally {
                            imageProxy.close()
                        }
                        return@setAnalyzer
                    }

                    val mediaImage = imageProxy.image
                    if (mediaImage != null && !isDisposedRef.get()) {
                        try {
                            val input = InputImage.fromMediaImage(mediaImage, imageProxy.imageInfo.rotationDegrees)
                            scanner.process(input)
                                .addOnSuccessListener(mainExecutor) { barcodes ->
                                    mlKitFailedAtRef.set(0L)
                                    val raw = barcodes.firstOrNull { !it.rawValue.isNullOrBlank() }?.rawValue
                                    if (!raw.isNullOrBlank() && !isDisposedRef.get()) {
                                        val hitAt = System.currentTimeMillis()
                                        val prev = lastScannedRef.get()
                                        if (prev == null || prev.first != raw || hitAt - prev.second > 3000L) {
                                            lastScannedRef.set(raw to hitAt)
                                            emitCaptureCue()
                                            onQrDetected(raw)
                                        }
                                    }
                                }
                                .addOnFailureListener {
                                    mlKitFailedAtRef.set(System.currentTimeMillis())
                                }
                                .addOnCompleteListener {
                                    imageProxy.close()
                                }
                        } catch (_: Exception) {
                            mlKitFailedAtRef.set(System.currentTimeMillis())
                            imageProxy.close()
                        }
                    } else {
                        imageProxy.close()
                    }
                }

                provider.unbindAll()
                val camera = provider.bindToLifecycle(lifecycleOwner, selector, preview, analysis)
                boundCamera = camera
                hasTorch = camera.cameraInfo.hasFlashUnit()
                if (!hasTorch) torchEnabled = false
                val zState = camera.cameraInfo.zoomState.value
                minZoomRatio = (zState?.minZoomRatio ?: 1f).coerceAtLeast(1f)
                maxZoomRatio = (zState?.maxZoomRatio ?: 1f).coerceAtMost(6f)
                zoomRatio = minZoomRatio
                camera.cameraControl.setZoomRatio(minZoomRatio)
            } catch (_: Exception) {
            }
        }

        cameraProviderFuture.addListener(listener, mainExecutor)

        onDispose {
            try {
                boundAnalysis?.clearAnalyzer()
                cameraProviderFuture.get().unbindAll()
            } catch (_: Exception) {
            }
        }
    }

    fun updateZoom(target: Float) {
        val clamped = target.coerceIn(minZoomRatio, maxZoomRatio)
        zoomRatio = clamped
        boundCamera?.cameraControl?.setZoomRatio(clamped)
    }

    Box(
        modifier = modifier
            .fillMaxWidth()
            .height(290.dp)
            .clip(RoundedCornerShape(6.dp))
            .background(Color(0xFF070B11))
            .pointerInput(isAnalyzing, minZoomRatio, maxZoomRatio) {
                if (!isAnalyzing && maxZoomRatio > minZoomRatio) {
                    detectTransformGestures { _, _, zoomChange, _ ->
                        if (zoomChange != 1f) {
                            updateZoom(zoomRatio * zoomChange)
                        }
                    }
                }
            }
    ) {
        AndroidView(
            factory = { previewView },
            modifier = Modifier.fillMaxSize()
        )

        // Precision optical corner reticles
        Canvas(modifier = Modifier.fillMaxSize()) {
            val frameSize = size.minDimension * 0.62f
            val left = (size.width - frameSize) / 2f
            val top = (size.height - frameSize) / 2f
            val right = left + frameSize
            val bottom = top + frameSize
            val cornerLen = 28f
            val stroke = 5f
            val reticleColor = Color(0xFF34D399)

            // Top-left
            drawLine(reticleColor, Offset(left, top), Offset(left + cornerLen, top), stroke)
            drawLine(reticleColor, Offset(left, top), Offset(left, top + cornerLen), stroke)
            // Top-right
            drawLine(reticleColor, Offset(right - cornerLen, top), Offset(right, top), stroke)
            drawLine(reticleColor, Offset(right, top), Offset(right, top + cornerLen), stroke)
            // Bottom-left
            drawLine(reticleColor, Offset(left, bottom - cornerLen), Offset(left, bottom), stroke)
            drawLine(reticleColor, Offset(left, bottom), Offset(left + cornerLen, bottom), stroke)
            // Bottom-right
            drawLine(reticleColor, Offset(right - cornerLen, bottom), Offset(right, bottom), stroke)
            drawLine(reticleColor, Offset(right, bottom - cornerLen), Offset(right, bottom), stroke)
        }

        if (!isAnalyzing) {
            Row(
                modifier = Modifier
                    .align(Alignment.BottomCenter)
                    .fillMaxWidth()
                    .padding(12.dp),
                horizontalArrangement = Arrangement.spacedBy(10.dp, Alignment.CenterHorizontally)
            ) {
                if (hasTorch) {
                    FilledTonalIconButton(
                        onClick = { torchEnabled = !torchEnabled },
                        colors = IconButtonDefaults.filledTonalIconButtonColors(
                            containerColor = Color.Black.copy(alpha = 0.55f),
                            contentColor = Color.White
                        )
                    ) {
                        Icon(
                            imageVector = if (torchEnabled) Icons.Rounded.FlashOn else Icons.Rounded.FlashOff,
                            contentDescription = flashLabel
                        )
                    }
                }

                FilledTonalIconButton(
                    onClick = {
                        torchEnabled = false
                        useFrontCamera = !useFrontCamera
                    },
                    colors = IconButtonDefaults.filledTonalIconButtonColors(
                        containerColor = Color.Black.copy(alpha = 0.55f),
                        contentColor = Color.White
                    )
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Cameraswitch,
                        contentDescription = switchCameraLabel
                    )
                }

                if (maxZoomRatio > minZoomRatio) {
                    Surface(
                        shape = RoundedCornerShape(4.dp),
                        color = Color.Black.copy(alpha = 0.6f)
                    ) {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            IconButton(
                                onClick = { updateZoom(zoomRatio - 0.5f) },
                                enabled = zoomRatio > minZoomRatio + 0.05f
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.ZoomOut,
                                    contentDescription = zoomOutLabel,
                                    tint = if (zoomRatio > minZoomRatio + 0.05f) Color.White else Color.White.copy(alpha = 0.35f)
                                )
                            }
                            Text(
                                text = String.format(Locale.US, "%.1f×", zoomRatio),
                                style = MaterialTheme.typography.labelMedium.copy(fontFamily = comfortMonospaceFamily()),
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF34D399),
                                modifier = Modifier.padding(horizontal = 4.dp)
                            )
                            IconButton(
                                onClick = { updateZoom(zoomRatio + 0.5f) },
                                enabled = zoomRatio < maxZoomRatio - 0.05f
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.ZoomIn,
                                    contentDescription = zoomInLabel,
                                    tint = if (zoomRatio < maxZoomRatio - 0.05f) Color.White else Color.White.copy(alpha = 0.35f)
                                )
                            }
                        }
                    }
                }

                FilledTonalIconButton(
                    onClick = onStopCamera,
                    colors = IconButtonDefaults.filledTonalIconButtonColors(
                        containerColor = Color.Black.copy(alpha = 0.6f),
                        contentColor = Color.White
                    )
                ) {
                    Icon(
                        imageVector = Icons.Rounded.Close,
                        contentDescription = stopLabel
                    )
                }
            }
        } else {
            Box(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF070B11).copy(alpha = 0.88f))
                    .padding(20.dp)
                    .semantics { liveRegion = LiveRegionMode.Polite },
                contentAlignment = Alignment.Center
            ) {
                Column(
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
                                text = analyzingBadge,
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
                            text = analyzingLabel,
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

                    if (!analyzingProgress.isNullOrBlank()) {
                        Text(
                            text = analyzingProgress,
                            style = MaterialTheme.typography.labelSmall.copy(fontFamily = comfortMonospaceFamily()),
                            fontWeight = FontWeight.SemiBold,
                            color = Color(0xFF34D399),
                            maxLines = 2,
                            overflow = TextOverflow.Ellipsis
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
                }
            }
        }
    }
}

private fun decodeYPlaneWithZxing(imageProxy: ImageProxy): String? {
    val width = imageProxy.width
    val height = imageProxy.height
    if (width <= 0 || height <= 0 || imageProxy.planes.isEmpty()) return null
    val plane = imageProxy.planes[0]
    val buffer = plane.buffer.duplicate()
    buffer.rewind()
    val rowStride = plane.rowStride
    val yData = ByteArray(width * height)
    if (rowStride == width && buffer.remaining() >= yData.size) {
        buffer.get(yData, 0, yData.size)
    } else {
        for (row in 0 until height) {
            val pos = row * rowStride
            if (pos >= buffer.limit()) break
            buffer.position(pos)
            val len = minOf(width, buffer.remaining())
            buffer.get(yData, row * width, len)
        }
    }
    return try {
        val source = PlanarYUVLuminanceSource(yData, width, height, 0, 0, width, height, false)
        val bitmap = BinaryBitmap(HybridBinarizer(source))
        val hints = mapOf(DecodeHintType.TRY_HARDER to true)
        QRCodeReader().decode(bitmap, hints).text?.trim()?.ifEmpty { null }
    } catch (_: Exception) {
        null
    }
}

private fun decodeUriWithZxing(
    context: Context,
    uri: Uri,
    onResult: (String?) -> Unit
) {
    val mainHandler = Handler(Looper.getMainLooper())
    val executor = Executors.newSingleThreadExecutor()
    executor.execute {
        var decoded: String? = null
        try {
            val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
            context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, bounds)
            }
            var sampleSize = 1
            while (bounds.outWidth / sampleSize > 1280 || bounds.outHeight / sampleSize > 1280) {
                sampleSize *= 2
            }
            val opts = BitmapFactory.Options().apply { inSampleSize = sampleSize }
            val bitmap = context.contentResolver.openInputStream(uri)?.use { stream ->
                BitmapFactory.decodeStream(stream, null, opts)
            }
            if (bitmap != null) {
                try {
                    val w = bitmap.width
                    val h = bitmap.height
                    val pixels = IntArray(w * h)
                    bitmap.getPixels(pixels, 0, w, 0, 0, w, h)
                    val source = RGBLuminanceSource(w, h, pixels)
                    val binary = BinaryBitmap(HybridBinarizer(source))
                    val hints = mapOf(DecodeHintType.TRY_HARDER to true)
                    decoded = QRCodeReader().decode(binary, hints).text?.trim()?.ifEmpty { null }
                } finally {
                    bitmap.recycle()
                }
            }
        } catch (_: Exception) {
            decoded = null
        } finally {
            executor.shutdown()
        }
        mainHandler.post { onResult(decoded) }
    }
}

fun decodeQrFromUri(
    context: Context,
    uri: Uri,
    onResult: (String?) -> Unit
) {
    try {
        val image = InputImage.fromFilePath(context, uri)
        val options = BarcodeScannerOptions.Builder()
            .setBarcodeFormats(Barcode.FORMAT_QR_CODE)
            .build()
        val scanner = BarcodeScanning.getClient(options)
        scanner.process(image)
            .addOnSuccessListener { barcodes ->
                val value = barcodes.firstOrNull { !it.rawValue.isNullOrBlank() }?.rawValue
                if (value != null) {
                    onResult(value)
                } else {
                    decodeUriWithZxing(context, uri, onResult)
                }
            }
            .addOnFailureListener {
                decodeUriWithZxing(context, uri, onResult)
            }
            .addOnCompleteListener {
                scanner.close()
            }
    } catch (_: Exception) {
        decodeUriWithZxing(context, uri, onResult)
    }
}
