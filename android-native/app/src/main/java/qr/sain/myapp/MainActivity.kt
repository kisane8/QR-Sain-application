package qr.sain.myapp

import android.content.Context
import android.content.Intent
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.defaultMinSize
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.BrightnessAuto
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.DarkMode
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.LightMode
import androidx.compose.material.icons.rounded.QrCode2
import androidx.compose.material.icons.rounded.QrCodeScanner
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.TextFields
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.DropdownMenu
import androidx.compose.material3.DropdownMenuItem
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.Scaffold
import androidx.compose.material3.Surface
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.TopAppBar
import androidx.compose.material3.TopAppBarDefaults
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalLayoutDirection
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.LayoutDirection
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import qr.sain.myapp.data.HistoryStore
import qr.sain.myapp.i18n.Translations
import qr.sain.myapp.model.AnalysisResult
import qr.sain.myapp.model.AppLanguage
import qr.sain.myapp.model.SecurityCheck
import qr.sain.myapp.model.ThemePreference
import qr.sain.myapp.security.SecurityAnalyzer
import qr.sain.myapp.ui.screens.HistoryScreen
import qr.sain.myapp.ui.screens.ScannerScreen
import qr.sain.myapp.ui.screens.SourcesScreen
import qr.sain.myapp.ui.theme.QRSainTheme
import qr.sain.myapp.ui.theme.WarnAmber
import qr.sain.myapp.ui.theme.WarnAmberBg
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.Job
import kotlinx.coroutines.launch

class MainActivity : ComponentActivity() {
    private var sharedTextState by mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge()
        sharedTextState = extractSharedText(intent)
        setContent {
            QRSainRootApp(initialSharedText = sharedTextState)
        }
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        extractSharedText(intent)?.let { sharedTextState = it }
    }

    private fun extractSharedText(intent: Intent?): String? {
        if (intent?.action == Intent.ACTION_SEND && intent.type == "text/plain") {
            return intent.getStringExtra(Intent.EXTRA_TEXT)?.trim()?.ifEmpty { null }
        }
        return null
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun QRSainRootApp(initialSharedText: String? = null) {
    val context = LocalContext.current
    val store = remember { HistoryStore(context) }
    val systemDark = isSystemInDarkTheme()

    var langPref by remember { mutableStateOf(store.loadLanguagePreference()) }
    val lang = store.resolveLanguage(langPref)
    var langMenuOpen by remember { mutableStateOf(false) }
    var themePref by remember { mutableStateOf(store.loadThemePreference()) }
    var readingComfort by remember { mutableStateOf(store.loadReadingComfort()) }
    val isDark = when (themePref) {
        ThemePreference.AUTO -> systemDark
        ThemePreference.DARK -> true
        ThemePreference.LIGHT -> false
    }
    var activeTab by remember { mutableIntStateOf(0) }
    var history by remember { mutableStateOf(store.loadHistory()) }
    var currentResult by remember { mutableStateOf<AnalysisResult?>(null) }
    var isAnalyzing by remember { mutableStateOf(false) }
    var analyzingPayload by remember { mutableStateOf<String?>(null) }
    var partialChecks by remember { mutableStateOf<List<SecurityCheck>>(emptyList()) }
    var currentAnalysisJob by remember { mutableStateOf<Job?>(null) }
    var scrollToReportPending by remember { mutableStateOf(false) }
    var error by remember { mutableStateOf<String?>(null) }

    val scope = rememberCoroutineScope()
    val copy = Translations.get(lang)
    val isOnline = remember(activeTab, isAnalyzing) { checkOnline(context) }

    fun cancelAnalysis() {
        currentAnalysisJob?.cancel()
        currentAnalysisJob = null
        isAnalyzing = false
        analyzingPayload = null
        partialChecks = emptyList()
        scrollToReportPending = false
        error = null
    }

    fun analyzePayload(raw: String) {
        currentAnalysisJob?.cancel()
        activeTab = 0
        analyzingPayload = raw
        partialChecks = emptyList()
        isAnalyzing = true
        scrollToReportPending = false
        error = null
        var launchedJob: Job? = null
        launchedJob = scope.launch {
            try {
                val res = SecurityAnalyzer.analyzeQrPayload(
                    rawContentInput = raw,
                    lang = lang,
                    onPartialChecks = { checks ->
                        if (currentAnalysisJob === launchedJob) {
                            partialChecks = checks
                        }
                    }
                )
                currentResult = res
                val updated = (listOf(res) + history.filter { it.id != res.id }).take(30)
                history = updated
                store.saveHistory(updated)
                scrollToReportPending = true
            } catch (_: CancellationException) {
                // Cancelled by user
            } catch (e: Exception) {
                error = e.localizedMessage ?: "Analysis error"
                scrollToReportPending = true
            } finally {
                if (currentAnalysisJob === launchedJob) {
                    isAnalyzing = false
                    analyzingPayload = null
                    partialChecks = emptyList()
                    currentAnalysisJob = null
                }
            }
        }
        currentAnalysisJob = launchedJob
    }

    LaunchedEffect(initialSharedText) {
        if (!initialSharedText.isNullOrBlank()) {
            analyzePayload(initialSharedText)
        }
    }

    val layoutDirection = if (lang.isRtl) LayoutDirection.Rtl else LayoutDirection.Ltr

    QRSainTheme(darkTheme = isDark, readingComfort = readingComfort) {
        CompositionLocalProvider(LocalLayoutDirection provides layoutDirection) {
        Scaffold(
            topBar = {
                TopAppBar(
                    colors = TopAppBarDefaults.topAppBarColors(
                        containerColor = MaterialTheme.colorScheme.surface,
                        scrolledContainerColor = MaterialTheme.colorScheme.surface,
                        titleContentColor = MaterialTheme.colorScheme.onSurface,
                        actionIconContentColor = MaterialTheme.colorScheme.onSurface
                    ),
                    title = {
                        Row(verticalAlignment = Alignment.CenterVertically) {
                            Icon(
                                Icons.Rounded.Shield,
                                contentDescription = null,
                                tint = MaterialTheme.colorScheme.primary
                            )
                            Spacer(Modifier.width(6.dp))
                            Text(
                                text = "QR Sain",
                                color = MaterialTheme.colorScheme.onSurface,
                                fontSize = 19.sp,
                                fontWeight = FontWeight.ExtraBold,
                                maxLines = 1,
                                softWrap = false,
                                overflow = TextOverflow.Ellipsis
                            )
                        }
                    },
                    actions = {
                        IconButton(
                            onClick = {
                                val next = !readingComfort
                                readingComfort = next
                                store.saveReadingComfort(next)
                            },
                            modifier = Modifier.size(48.dp)
                        ) {
                            Surface(
                                shape = RoundedCornerShape(6.dp),
                                color = if (readingComfort) MaterialTheme.colorScheme.primaryContainer else Color.Transparent,
                                border = if (readingComfort) {
                                    BorderStroke(1.dp, MaterialTheme.colorScheme.primary.copy(alpha = 0.45f))
                                } else null,
                                modifier = Modifier.size(34.dp)
                            ) {
                                Box(contentAlignment = Alignment.Center) {
                                    Icon(
                                        imageVector = Icons.Rounded.TextFields,
                                        contentDescription = copy.readingComfortLabel,
                                        tint = if (readingComfort) {
                                            MaterialTheme.colorScheme.onPrimaryContainer
                                        } else {
                                            MaterialTheme.colorScheme.onSurfaceVariant
                                        },
                                        modifier = Modifier.size(18.dp)
                                    )
                                }
                            }
                        }
                        Box {
                            TextButton(
                                onClick = { langMenuOpen = true },
                                contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                                modifier = Modifier.defaultMinSize(minWidth = 48.dp),
                                colors = ButtonDefaults.textButtonColors(
                                    contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                                )
                            ) {
                                Icon(
                                    imageVector = Icons.Rounded.Language,
                                    contentDescription = copy.languageLabel,
                                    modifier = Modifier.size(18.dp)
                                )
                                Spacer(Modifier.width(4.dp))
                                Text(
                                    text = if (langPref == "auto") "${copy.autoMode} (${lang.shortCode})" else lang.shortCode,
                                    fontSize = 13.sp,
                                    fontWeight = FontWeight.Bold,
                                    maxLines = 1,
                                    softWrap = false
                                )
                            }
                            DropdownMenu(
                                expanded = langMenuOpen,
                                onDismissRequest = { langMenuOpen = false }
                            ) {
                                DropdownMenuItem(
                                    text = {
                                        Text(
                                            text = "${copy.languageAuto} · ${AppLanguage.detectSystem().shortCode}",
                                            fontWeight = if (langPref == "auto") FontWeight.Bold else FontWeight.Normal
                                        )
                                    },
                                    trailingIcon = if (langPref == "auto") {
                                        { Icon(Icons.Rounded.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                                    } else null,
                                    onClick = {
                                        langPref = "auto"
                                        store.saveLanguagePreference("auto")
                                        langMenuOpen = false
                                    }
                                )
                                HorizontalDivider()
                                AppLanguage.entries.forEach { entry ->
                                    val selected = langPref == entry.code
                                    DropdownMenuItem(
                                        text = {
                                            Text(
                                                text = "${entry.nativeName} (${entry.shortCode})",
                                                fontWeight = if (selected) FontWeight.Bold else FontWeight.Normal
                                            )
                                        },
                                        trailingIcon = if (selected) {
                                            { Icon(Icons.Rounded.Check, contentDescription = null, modifier = Modifier.size(16.dp)) }
                                        } else null,
                                        onClick = {
                                            langPref = entry.code
                                            store.saveLanguagePreference(entry.code)
                                            langMenuOpen = false
                                        }
                                    )
                                }
                            }
                        }
                        TextButton(
                            onClick = {
                                val next = when (themePref) {
                                    ThemePreference.AUTO -> ThemePreference.LIGHT
                                    ThemePreference.LIGHT -> ThemePreference.DARK
                                    ThemePreference.DARK -> ThemePreference.AUTO
                                }
                                themePref = next
                                store.saveThemePreference(next)
                            },
                            contentPadding = PaddingValues(horizontal = 8.dp, vertical = 4.dp),
                            modifier = Modifier.defaultMinSize(minWidth = 48.dp),
                            colors = ButtonDefaults.textButtonColors(
                                contentColor = MaterialTheme.colorScheme.onPrimaryContainer
                            )
                        ) {
                            Icon(
                                imageVector = when (themePref) {
                                    ThemePreference.AUTO -> Icons.Rounded.BrightnessAuto
                                    ThemePreference.LIGHT -> Icons.Rounded.LightMode
                                    ThemePreference.DARK -> Icons.Rounded.DarkMode
                                },
                                contentDescription = copy.themeLabel,
                                modifier = Modifier.size(18.dp)
                            )
                            Spacer(Modifier.width(4.dp))
                            Text(
                                text = when (themePref) {
                                    ThemePreference.AUTO -> copy.autoMode
                                    ThemePreference.LIGHT -> copy.lightMode
                                    ThemePreference.DARK -> copy.darkMode
                                },
                                fontSize = 13.sp,
                                fontWeight = FontWeight.SemiBold,
                                maxLines = 1,
                                softWrap = false
                            )
                        }
                    }
                )
            },
            bottomBar = {
                NavigationBar {
                    NavigationBarItem(
                        selected = activeTab == 0,
                        onClick = { activeTab = 0 },
                        icon = { Icon(Icons.Rounded.QrCodeScanner, contentDescription = null) },
                        label = { Text(copy.navScanner) }
                    )
                    NavigationBarItem(
                        selected = activeTab == 1,
                        onClick = { activeTab = 1 },
                        icon = { Icon(Icons.Rounded.History, contentDescription = null) },
                        label = { Text("${copy.navHistory} (${history.size})") }
                    )
                    NavigationBarItem(
                        selected = activeTab == 2,
                        onClick = { activeTab = 2 },
                        icon = { Icon(Icons.Rounded.QrCode2, contentDescription = null) },
                        label = { Text(copy.navSources) }
                    )
                }
            }
        ) { innerPadding ->
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (!isOnline) {
                    Surface(
                        color = WarnAmberBg,
                        shape = RoundedCornerShape(6.dp),
                        modifier = Modifier
                            .fillMaxWidth()
                            .padding(horizontal = 16.dp, vertical = 6.dp)
                            .semantics { liveRegion = LiveRegionMode.Polite }
                    ) {
                        Row(
                            modifier = Modifier.padding(12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                            horizontalArrangement = Arrangement.spacedBy(8.dp)
                        ) {
                            Icon(Icons.Rounded.WifiOff, contentDescription = null, tint = WarnAmber, modifier = Modifier.size(18.dp))
                            Text(copy.offlineBanner, style = MaterialTheme.typography.bodySmall, color = WarnAmber)
                        }
                    }
                }

                Box(modifier = Modifier.weight(1f)) {
                    when (activeTab) {
                        0 -> ScannerScreen(
                            currentResult = currentResult,
                            isAnalyzing = isAnalyzing,
                            analyzingPayload = analyzingPayload,
                            partialChecks = partialChecks,
                            error = error,
                            shouldScrollToReport = scrollToReportPending,
                            onScrolledToReport = { scrollToReportPending = false },
                            onAnalyze = ::analyzePayload,
                            onCancel = ::cancelAnalysis,
                            onReset = {
                                currentResult = null
                                error = null
                                partialChecks = emptyList()
                                scrollToReportPending = false
                            },
                            copy = copy,
                            lang = lang,
                            modifier = Modifier.fillMaxSize()
                        )

                        1 -> HistoryScreen(
                            items = history,
                            onSelect = { item ->
                                currentResult = item
                                error = null
                                scrollToReportPending = true
                                activeTab = 0
                            },
                            onDelete = { id ->
                                val updated = history.filterNot { it.id == id }
                                history = updated
                                store.saveHistory(updated)
                            },
                            onClear = {
                                history = emptyList()
                                store.saveHistory(emptyList())
                            },
                            buildCsv = { list -> store.buildCsv(list, lang) },
                            copy = copy,
                            modifier = Modifier.fillMaxSize()
                        )

                        else -> SourcesScreen(
                            copy = copy,
                            lang = lang,
                            store = store,
                            onTestPayload = ::analyzePayload,
                            modifier = Modifier.fillMaxSize()
                        )
                    }
                }
            }
        }
        }
    }
}

private fun checkOnline(context: Context): Boolean {
    val cm = context.getSystemService(Context.CONNECTIVITY_SERVICE) as? ConnectivityManager ?: return true
    val network = cm.activeNetwork ?: return false
    val caps = cm.getNetworkCapabilities(network) ?: return false
    return caps.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
}
