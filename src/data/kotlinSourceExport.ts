export interface KotlinDeliverableFile {
  path: string;
  category: string;
  content: string;
}

export const KOTLIN_DELIVERABLES: KotlinDeliverableFile[] = [
  {
    path: 'gradle/libs.versions.toml',
    category: '1. Gradle & Manifest',
    content: `[versions]
agp = "8.8.0"
kotlin = "2.1.10"
composeBom = "2025.02.00"
activityCompose = "1.10.0"
lifecycle = "2.8.7"
serialization = "1.8.0"
ktor = "3.0.3"

[libraries]
compose-bom = { group = "androidx.compose", name = "compose-bom", version.ref = "composeBom" }
compose-material3 = { group = "androidx.compose.material3", name = "material3" }
compose-ui = { group = "androidx.compose.ui", name = "ui" }
activity-compose = { group = "androidx.activity", name = "activity-compose", version.ref = "activityCompose" }
lifecycle-viewmodel-compose = { group = "androidx.lifecycle", name = "lifecycle-viewmodel-compose", version.ref = "lifecycle" }
kotlinx-serialization-json = { group = "org.jetbrains.kotlinx", name = "kotlinx-serialization-json", version.ref = "serialization" }
ktor-server-core = { group = "io.ktor", name = "ktor-server-core", version.ref = "ktor" }
ktor-server-cio = { group = "io.ktor", name = "ktor-server-cio", version.ref = "ktor" }
ktor-server-websockets = { group = "io.ktor", name = "ktor-server-websockets", version.ref = "ktor" }
ktor-client-core = { group = "io.ktor", name = "ktor-client-core", version.ref = "ktor" }
ktor-client-cio = { group = "io.ktor", name = "ktor-client-cio", version.ref = "ktor" }
ktor-client-websockets = { group = "io.ktor", name = "ktor-client-websockets", version.ref = "ktor" }

[plugins]
android-application = { id = "com.android.application", version.ref = "agp" }
kotlin-android = { id = "org.jetbrains.kotlin.android", version.ref = "kotlin" }
kotlin-compose = { id = "org.jetbrains.kotlin.plugin.compose", version.ref = "kotlin" }
kotlin-serialization = { id = "org.jetbrains.kotlin.plugin.serialization", version.ref = "kotlin" }`,
  },
  {
    path: 'app/src/main/AndroidManifest.xml',
    category: '1. Gradle & Manifest',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Local Wi-Fi LAN & Android NSD (_iplaysim._tcp.) Permissions -->
    <uses-permission android:name="android.permission.INTERNET" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.ACCESS_NETWORK_STATE" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_MULTICAST_STATE" />

    <application
        android:allowBackup="false"
        android:icon="@mipmap/ic_launcher"
        android:roundIcon="@mipmap/ic_launcher"
        android:usesCleartextTraffic="true"
        android:label="IPL Strategic Auction"
        android:theme="@style/Theme.IplAuctionSim">
        <activity
            android:name=".MainActivity"
            android:exported="true"
            android:screenOrientation="portrait">
            <intent-filter>
                <action android:name="android.intent.action.MAIN" />
                <category android:name="android.intent.category.LAUNCHER" />
            </intent-filter>
        </activity>
    </application>
</manifest>`,
  },
  {
    path: 'app/src/main/res/values/themes.xml',
    category: '1. Gradle & Manifest',
    content: `<?xml version="1.0" encoding="utf-8"?>
<resources>
    <style name="Theme.IplAuctionSim" parent="Theme.Material3.Dark.NoActionBar">
        <item name="android:statusBarColor">#0B1021</item>
        <item name="android:navigationBarColor">#0B1021</item>
        <item name="android:windowBackground">#0B1021</item>
    </style>
</resources>`,
  },
  {
    path: 'app/src/main/res/mipmap-anydpi-v26/ic_launcher.xml',
    category: '1. Gradle & Manifest',
    content: `<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@android:color/black" />
    <foreground>
        <shape android:shape="oval">
            <solid android:color="#0B1021" />
            <stroke android:width="4dp" android:color="#D4AF37" />
        </shape>
    </foreground>
</adaptive-icon>`,
  },
  {
    path: 'app/build.gradle.kts',
    category: '1. Gradle & Manifest',
    content: `plugins {
    alias(libs.plugins.android.application)
    alias(libs.plugins.kotlin.android)
    alias(libs.plugins.kotlin.compose)
    alias(libs.plugins.kotlin.serialization)
}

android {
    namespace = "com.ipl.auctionsim"
    compileSdk = 35
    defaultConfig {
        applicationId = "com.ipl.auctionsim"
        minSdk = 26
        targetSdk = 35
        versionCode = 1
        versionName = "1.0.0"
    }
    signingConfigs {
        create("release") {
            storeFile = file(System.getenv("RELEASE_KEYSTORE_PATH") ?: "keystore/release.jks")
            storePassword = System.getenv("RELEASE_KEYSTORE_PASSWORD") ?: ""
            keyAlias = System.getenv("RELEASE_KEY_ALIAS") ?: ""
            keyPassword = System.getenv("RELEASE_KEY_PASSWORD") ?: ""
        }
    }
    buildTypes {
        release {
            isMinifyEnabled = true
            isShrinkResources = true
            proguardFiles(getDefaultProguardFile("proguard-android-optimize.txt"), "proguard-rules.pro")
        }
    }
    buildFeatures { compose = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    implementation(platform(libs.compose.bom))
    implementation(libs.compose.material3)
    implementation(libs.compose.ui)
    implementation(libs.activity.compose)
    implementation(libs.lifecycle.viewmodel.compose)
    implementation(libs.kotlinx.serialization.json)
    implementation(libs.ktor.server.core)
    implementation(libs.ktor.server.cio)
    implementation(libs.ktor.server.websockets)
    implementation(libs.ktor.client.core)
    implementation(libs.ktor.client.cio)
    implementation(libs.ktor.client.websockets)
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/model/Player.kt',
    category: '2. Data Models',
    content: `package com.ipl.auctionsim.model

import kotlinx.serialization.Serializable

@Serializable
enum class PlayerRole { BAT, BOWL, AR, WK }

@Serializable
enum class BowlingStyle { PACE, SPIN }

@Serializable
enum class AuctionDeckMode { SET_WISE, BALANCED_SHUFFLE }

@Serializable
enum class ShuffleRatioMode { AUTO_BALANCED, CUSTOM_RATIOS }

@Serializable
data class BalancedShuffleRoleWeights(
    val bat: Int = 25,
    val all: Int = 25,
    val pace: Int = 25,
    val spin: Int = 25
)

@Serializable
data class BalancedShuffleDeckConfig(
    val ratioMode: ShuffleRatioMode = ShuffleRatioMode.AUTO_BALANCED,
    val weights: BalancedShuffleRoleWeights = BalancedShuffleRoleWeights()
)

@Serializable
data class BalancedDeckSpec(
    val deckSize: Int,
    val wkCount: Int,
    val minWkFloor: Int,
    val batCount: Int,
    val allCount: Int,
    val paceCount: Int,
    val spinCount: Int
)

@Serializable
enum class AuctionSet(val title: String) {
    MARQUEE("Set 1: Marquee Set"),
    BAT("Set 2: Specialist Batters"),
    ALL("Set 3: All-Rounders"),
    WK("Set 4: Wicketkeepers"),
    BOWL("Set 5: Specialist Bowlers");

    companion object {
        val STRICT_ORDER = listOf(MARQUEE, BAT, ALL, WK, BOWL)
    }
}

@Serializable
data class PublicStats(
    val matches: Int? = null,
    val runs: Int? = null,
    val strikeRate: Double? = null,
    val wickets: Int? = null,
    val economy: Double? = null,
    val catches: Int? = null
)

@Serializable
data class HiddenEngine(
    val hittingRate: Double,
    val boundaryBias: Double,
    val wicketAccuracy: Double,
    val economyControl: Double,
    val fieldingImpact: Double
)

@Serializable
data class Player(
    val id: String,
    val name: String,
    val role: PlayerRole,
    val bowlingStyle: BowlingStyle? = null,
    val auctionSet: AuctionSet = AuctionSet.BAT,
    val nationality: String,
    val isOverseas: Boolean,
    val basePriceCr: Double,
    val eras: List<String>,
    val abilities: List<String> = emptyList(),
    val publicStats: PublicStats,
    val hiddenEngine: HiddenEngine
)`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/engine/PlayerLoader.kt',
    category: '2. Data Models',
    content: `package com.ipl.auctionsim.engine

import android.content.Context
import com.ipl.auctionsim.model.AuctionSet
import com.ipl.auctionsim.model.BalancedDeckSpec
import com.ipl.auctionsim.model.BalancedShuffleDeckConfig
import com.ipl.auctionsim.model.BowlingStyle
import com.ipl.auctionsim.model.GameMode
import com.ipl.auctionsim.model.Player
import com.ipl.auctionsim.model.PlayerRole
import com.ipl.auctionsim.model.RoomConfig
import com.ipl.auctionsim.model.ShuffleRatioMode
import kotlinx.serialization.json.Json

object PlayerLoader {
    private val json = Json { ignoreUnknownKeys = true }

    fun loadCuratedPlayers(context: Context): List<Player> {
        val raw = context.assets.open("players.json").bufferedReader().use { it.readText() }
        return json.decodeFromString<List<Player>>(raw)
    }

    fun buildSetWisePool(allPlayers: List<Player>, config: RoomConfig): List<Player> {
        val filtered = allPlayers
            .distinctBy { it.id }
            .filter { p -> p.eras.any { it in config.selectedEras } }
        val grouped = filtered.groupBy { it.auctionSet }
        return AuctionSet.STRICT_ORDER.flatMap { set ->
            (grouped[set] ?: emptyList()).shuffled()
        }
    }

    fun computeBalancedDeckSpec(
        allPlayers: List<Player>,
        config: RoomConfig,
        overrideDeckConfig: BalancedShuffleDeckConfig? = null
    ): BalancedDeckSpec {
        val spec = config.effectiveSpec()
        val teams = config.totalTeams
        val (rawDeckSize, minWkFloor) = when (config.mode) {
            GameMode.BLITZ -> (if (teams <= 4) 35 else 7 * teams + 7) to (teams + 1)
            GameMode.STANDARD -> (16 * teams + 2) to (if (teams >= 6) teams + 2 else teams + 1)
            GameMode.SUPER_REALISTIC -> (if (teams >= 6) 20 * teams + 10 else 100) to (teams + 2)
            GameMode.FREESTYLE -> ((spec.maxSquad + 1) * teams + 2) to (teams + 1)
        }
        val avail = mutableMapOf(
            "wk" to allPlayers.count { it.role == PlayerRole.WK },
            "bat" to allPlayers.count { it.role == PlayerRole.BAT },
            "all" to allPlayers.count { it.role == PlayerRole.AR },
            "pace" to allPlayers.count { it.role == PlayerRole.BOWL && it.bowlingStyle == BowlingStyle.PACE },
            "spin" to allPlayers.count { it.role == PlayerRole.BOWL && it.bowlingStyle == BowlingStyle.SPIN }
        )
        val totalMax = avail.values.sum()
        val deckSize = rawDeckSize.coerceAtMost(totalMax)
        val wkCount = minOf(minWkFloor, avail["wk"] ?: 0, deckSize)
        var remaining = maxOf(0, deckSize - wkCount)

        val deckCfg = overrideDeckConfig ?: config.shuffleDeckConfig
        val rawWeights = if (deckCfg.ratioMode == ShuffleRatioMode.CUSTOM_RATIOS) {
            mapOf(
                "bat" to maxOf(0, deckCfg.weights.bat),
                "all" to maxOf(0, deckCfg.weights.all),
                "pace" to maxOf(0, deckCfg.weights.pace),
                "spin" to maxOf(0, deckCfg.weights.spin)
            )
        } else {
            mapOf("bat" to 25, "all" to 25, "pace" to 25, "spin" to 25)
        }
        val weights = if (rawWeights.values.sum() > 0) rawWeights else mapOf("bat" to 25, "all" to 25, "pace" to 25, "spin" to 25)
        val priority = listOf("bat", "pace", "all", "spin")
        val counts = mutableMapOf("bat" to 0, "all" to 0, "pace" to 0, "spin" to 0)

        var guard = 0
        while (remaining > 0 && guard < 12) {
            guard++
            val weighted = priority.filter { (counts[it] ?: 0) < (avail[it] ?: 0) && (weights[it] ?: 0) > 0 }
            val active = weighted.ifEmpty { priority.filter { (counts[it] ?: 0) < (avail[it] ?: 0) } }
            if (active.isEmpty()) break
            val useEqual = weighted.isEmpty()
            val sumW = if (useEqual) active.size.toDouble() else active.sumOf { weights[it] ?: 0 }.toDouble()
            val remainders = mutableListOf<Pair<String, Double>>()
            var assigned = 0
            for (k in active) {
                val w = if (useEqual) 1.0 else (weights[k] ?: 0).toDouble()
                val exact = (remaining * w) / sumW
                val room = (avail[k] ?: 0) - (counts[k] ?: 0)
                val add = minOf(room, exact.toInt())
                counts[k] = (counts[k] ?: 0) + add
                assigned += add
                val frac = if ((counts[k] ?: 0) < (avail[k] ?: 0)) exact - exact.toInt() else -1.0
                remainders += k to frac
            }
            var leftover = remaining - assigned
            remainders.sortedWith(compareByDescending<Pair<String, Double>> { it.second }.thenBy { priority.indexOf(it.first) })
                .forEach { (k, _) ->
                    if (leftover > 0 && (counts[k] ?: 0) < (avail[k] ?: 0)) {
                        counts[k] = (counts[k] ?: 0) + 1
                        leftover--
                    }
                }
            remaining = leftover
        }

        return BalancedDeckSpec(
            deckSize = deckSize,
            wkCount = wkCount,
            minWkFloor = minWkFloor,
            batCount = counts["bat"] ?: 0,
            allCount = counts["all"] ?: 0,
            paceCount = counts["pace"] ?: 0,
            spinCount = counts["spin"] ?: 0
        )
    }

    fun buildDynamicBalancedDeck(
        allPlayers: List<Player>,
        config: RoomConfig,
        overrideDeckConfig: BalancedShuffleDeckConfig? = null
    ): Triple<List<Player>, List<Player>, BalancedDeckSpec> {
        val eraIds = allPlayers.filter { p -> p.eras.any { it in config.selectedEras } }.map { it.id }.toSet()
        val spec = computeBalancedDeckSpec(allPlayers, config, overrideDeckConfig)
        fun score(p: Player): Double {
            val eraBoost = if (p.id in eraIds) 10000.0 else 0.0
            val marqueeBoost = if (p.auctionSet == AuctionSet.MARQUEE) 500.0 else 0.0
            return eraBoost + marqueeBoost + (p.publicStats.matches ?: 0) + (p.basePriceCr * 40.0)
        }
        val used = mutableSetOf<String>()
        fun pickTopN(n: Int, pred: (Player) -> Boolean): List<Player> =
            if (n <= 0) emptyList()
            else allPlayers.filter { it.id !in used && pred(it) }
                .sortedByDescending(::score)
                .take(n)
                .also { chosen -> chosen.forEach { used.add(it.id) } }

        val deck = (
            pickTopN(spec.wkCount) { it.role == PlayerRole.WK } +
                pickTopN(spec.batCount) { it.role == PlayerRole.BAT } +
                pickTopN(spec.allCount) { it.role == PlayerRole.AR } +
                pickTopN(spec.paceCount) { it.role == PlayerRole.BOWL && it.bowlingStyle == BowlingStyle.PACE } +
                pickTopN(spec.spinCount) { it.role == PlayerRole.BOWL && it.bowlingStyle == BowlingStyle.SPIN }
            ).shuffled()

        // Exclusive BALANCED_SHUFFLE pool: never overflows into standard sets (unsold lots route solely to Unsold Recall).
        return Triple(deck, emptyList(), spec)
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/model/RoomConfig.kt',
    category: '2. Data Models',
    content: `package com.ipl.auctionsim.model

import kotlinx.serialization.Serializable

@Serializable
enum class OfficialIplFranchise(
    val displayName: String,
    val shortCode: String,
    val primaryHex: Long,
    val secondaryHex: Long,
    val isActive: Boolean
) {
    CSK("Chennai Super Kings", "CSK", 0xFFFDB913, 0xFF0081E9, true),
    DC("Delhi Capitals", "DC", 0xFF17449B, 0xFFD71920, true),
    GT("Gujarat Titans", "GT", 0xFF1B2133, 0xFFB89D59, true),
    KKR("Kolkata Knight Riders", "KKR", 0xFF3A225D, 0xFFD4AF37, true),
    LSG("Lucknow Super Giants", "LSG", 0xFF0057E2, 0xFFD6336C, true),
    MI("Mumbai Indians", "MI", 0xFF004BA0, 0xFFD1AB3E, true),
    PBKS("Punjab Kings", "PBKS", 0xFFDD1F2D, 0xFFD4AF37, true),
    RR("Rajasthan Royals", "RR", 0xFFEA1A85, 0xFF254AA5, true),
    RCB("Royal Challengers Bengaluru", "RCB", 0xFFEC1C24, 0xFFD4AF37, true),
    SRH("Sunrisers Hyderabad", "SRH", 0xFFFF822A, 0xFF1A1A1A, true),
    DCG("Deccan Chargers", "DCG", 0xFF3B4D7B, 0xFFB4C2D8, false),
    PWI("Pune Warriors India", "PWI", 0xFF008B8B, 0xFFD4AF37, false),
    RPS("Rising Pune Supergiant", "RPS", 0xFF6B2D5C, 0xFFE5397E, false),
    GL("Gujarat Lions", "GL", 0xFFF36F21, 0xFF1D428A, false),
    KTK("Kochi Tuskers Kerala", "KTK", 0xFFEA6A20, 0xFF5F259F, false)
}

@Serializable
data class FreestyleRules(
    val purseCr: Double = 90.0,
    val minSquadSize: Int = 12,
    val maxSquadSize: Int = 18,
    val playingCount: Int = 11,
    val maxOverseasSquad: Int = 6,
    val maxOverseasPlaying: Int = 4,
    val oversPerInnings: Int = 20,
    val maxOversPerBowler: Int = 3,
    val matchesPerTeam: Int = 4
)

data class EffectiveModeSpec(
    val label: String,
    val minSquad: Int,
    val maxSquad: Int,
    val playingCount: Int,
    val maxNamedSubs: Int,
    val startingPurseCr: Double,
    val maxOverseasSquad: Int,
    val maxOverseasXI: Int,
    val oversPerInnings: Int,
    val maxOversPerBowler: Int,
    val bidTimerSec: Int,
    val acceleratedTimerSec: Int,
    val minMatchesPerTeam: Int,
    val maxMatchesPerTeam: Int
)

@Serializable
enum class GameMode(
    val label: String,
    val minSquad: Int,
    val maxSquad: Int,
    val playingCount: Int,
    val maxNamedSubs: Int,
    val startingPurseCr: Double,
    val maxOverseasSquad: Int,
    val maxOverseasXI: Int,
    val oversPerInnings: Int,
    val maxOversPerBowler: Int,
    val bidTimerSec: Int,
    val acceleratedTimerSec: Int = 6,
    val lineupStrategyTimerSec: Int = 120,
    val minMatchesPerTeam: Int,
    val hasFullPlayoffs: Boolean = true
) {
    BLITZ("Blitz Mode", 7, 7, 5, 2, 20.0, 2, 2, 12, 3, 8, 6, 120, 2),
    STANDARD("Standard Mode", 15, 15, 11, 4, 60.0, 5, 3, 16, 3, 12, 6, 120, 4),
    SUPER_REALISTIC("Super Realistic", 18, 25, 11, 4, 130.0, 8, 4, 20, 3, 15, 6, 120, 3),
    FREESTYLE("Freestyle Mode", 12, 18, 11, 4, 90.0, 6, 4, 20, 3, 12, 6, 120, 1)
}

@Serializable
data class RoomConfig(
    val roomId: String,
    val roomPin: String,
    val hostFranchiseName: String,
    val totalTeams: Int,
    val botAllowance: Int, // 0..totalTeams-1
    val mode: GameMode,
    val selectedEras: Set<String>,
    val matchesPerTeam: Int,
    val rtmEnabled: Boolean = false,
    val customRules: FreestyleRules? = null,
    val shuffleDeckConfig: BalancedShuffleDeckConfig = BalancedShuffleDeckConfig()
) {
    fun effectiveSpec(): EffectiveModeSpec {
        if (mode != GameMode.FREESTYLE) {
            return EffectiveModeSpec(
                label = mode.label,
                minSquad = mode.minSquad,
                maxSquad = mode.maxSquad,
                playingCount = mode.playingCount,
                maxNamedSubs = mode.maxNamedSubs,
                startingPurseCr = mode.startingPurseCr,
                maxOverseasSquad = mode.maxOverseasSquad,
                maxOverseasXI = mode.maxOverseasXI,
                oversPerInnings = mode.oversPerInnings,
                maxOversPerBowler = mode.maxOversPerBowler,
                bidTimerSec = mode.bidTimerSec,
                acceleratedTimerSec = mode.acceleratedTimerSec,
                minMatchesPerTeam = mode.minMatchesPerTeam,
                maxMatchesPerTeam = 14
            )
        }
        val r = customRules ?: FreestyleRules()
        val maxSquad = r.maxSquadSize.coerceIn(5, 30)
        val minSquad = r.minSquadSize.coerceIn(5, maxSquad)
        val playing = r.playingCount.coerceIn(5, minSquad.coerceAtMost(11))
        val overs = r.oversPerInnings.coerceIn(5, 20)
        return EffectiveModeSpec(
            label = mode.label,
            minSquad = minSquad,
            maxSquad = maxSquad,
            playingCount = playing,
            maxNamedSubs = (maxSquad - playing).coerceIn(0, 4),
            startingPurseCr = r.purseCr.coerceIn(10.0, 250.0),
            maxOverseasSquad = r.maxOverseasSquad.coerceIn(0, maxSquad),
            maxOverseasXI = r.maxOverseasPlaying.coerceIn(0, playing),
            oversPerInnings = overs,
            maxOversPerBowler = r.maxOversPerBowler.coerceIn(1, overs),
            bidTimerSec = 12,
            acceleratedTimerSec = 6,
            minMatchesPerTeam = 1,
            maxMatchesPerTeam = 14
        )
    }
}`
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/model/Franchise.kt',
    category: '2. Data Models',
    content: `package com.ipl.auctionsim.model

import kotlinx.serialization.Serializable

@Serializable
data class AcquiredPlayer(val player: Player, val boughtPriceCr: Double)

@Serializable
data class Franchise(
    val id: String,
    val name: String,
    val shortCode: String,
    val sessionId: String? = null,
    val isBot: Boolean,
    val isHost: Boolean,
    val purseRemainingCr: Double,
    val captainId: String? = null,
    val squad: List<AcquiredPlayer> = emptyList()
) {
    val overseasCount: Int get() = squad.count { it.player.isOverseas }
    val hasWicketkeeper: Boolean get() = squad.any { it.player.role == PlayerRole.WK }
    val bowlingOptionsCount: Int get() = squad.count { it.player.role == PlayerRole.BOWL || it.player.role == PlayerRole.AR }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/model/MatchModels.kt',
    category: '2. Data Models',
    content: `package com.ipl.auctionsim.model

import kotlinx.serialization.Serializable

@Serializable
data class MatchLineup(
    val franchiseId: String,
    val playingIds: List<String>,
    val designatedWkId: String? = null,
    val namedSubIds: List<String>, // Up to 4 bench substitutes
    val primaryImpactId: String?
)

@Serializable
data class BattingLine(
    val playerId: String,
    val name: String,
    val isOverseas: Boolean,
    val runs: Int = 0,
    val balls: Int = 0,
    val fours: Int = 0,
    val sixes: Int = 0,
    val isOut: Boolean = false,
    val dismissalText: String = "not out",
    val isImpactSub: Boolean = false
)

@Serializable
data class BowlingLine(
    val playerId: String,
    val name: String,
    val role: PlayerRole = PlayerRole.BOWL,
    val isOverseas: Boolean,
    val isDesignatedWk: Boolean = false,
    val balls: Int = 0,
    val maidens: Int = 0,
    val runsConceded: Int = 0,
    val wickets: Int = 0
)

@Serializable
data class InningsState(
    val battingFranchiseId: String,
    val bowlingFranchiseId: String,
    val designatedWkId: String? = null,
    val lastBowlerId: String? = null,
    val runs: Int = 0,
    val wickets: Int = 0,
    val ballsBowled: Int = 0,
    val maxOvers: Int = 20,
    val maxOversPerBowler: Int = 3,
    val maxWickets: Int = 10,
    val impactSubUsed: Boolean = false,
    val impactSubInName: String? = null,
    val battingCard: List<BattingLine> = emptyList(),
    val bowlingCard: List<BowlingLine> = emptyList(),
    val currentOverBalls: List<String> = emptyList(),
    val latestOverSummary: List<String> = emptyList()
)`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/model/LeaderboardModels.kt',
    category: '2. Data Models',
    content: `package com.ipl.auctionsim.model

import kotlinx.serialization.Serializable

@Serializable
data class PointsRow(
    val franchiseId: String,
    val franchiseName: String,
    val played: Int = 0,
    val won: Int = 0,
    val lost: Int = 0,
    val points: Int = 0,
    val nrr: Double = 0.0
)

@Serializable
data class OrangeCapRow(
    val playerId: String,
    val playerName: String,
    val franchiseName: String,
    val matches: Int,
    val innings: Int,
    val runs: Int,
    val highestScore: Int,
    val strikeRate: Double
)

@Serializable
data class PurpleCapRow(
    val playerId: String,
    val playerName: String,
    val franchiseName: String,
    val matches: Int,
    val overs: String,
    val wickets: Int,
    val economy: Double,
    val bestFigures: String
)`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/network/NetworkPacket.kt',
    category: '3. Wi-Fi LAN & Ktor',
    content: `package com.ipl.auctionsim.network

import com.ipl.auctionsim.model.*
import kotlinx.serialization.Serializable

@Serializable
sealed interface NetworkPacket {
    @Serializable
    data class JoinHandshake(val roomPin: String, val franchiseName: String) : NetworkPacket

    @Serializable
    data class JoinAck(val accepted: Boolean, val assignedFranchiseId: String? = null, val error: String? = null) : NetworkPacket

    @Serializable
    data class StateSync(
        val config: RoomConfig,
        val franchises: List<Franchise>,
        val activeSet: String,
        val auctionStatus: String, // SET_PREVIEW | BIDDING | COMPLETE
        val currentLotIndex: Int,
        val currentBidCr: Double,
        val highestBidderId: String?,
        val skippedFranchiseIds: Set<String>,
        val isAcceleratedRound: Boolean,
        val secondsRemaining: Int
    ) : NetworkPacket

    @Serializable
    data class SubmitBid(val franchiseId: String, val amountCr: Double) : NetworkPacket

    @Serializable
    data class ToggleSkip(val franchiseId: String) : NetworkPacket

    @Serializable
    data class SubmitLineup(val lineup: MatchLineup) : NetworkPacket

    @Serializable
    data class TriggerImpactSub(
        val franchiseId: String,
        val subInPlayerId: String,
        val replacePlayerId: String
    ) : NetworkPacket

    @Serializable
    data class CloseRoomAndWipe(val timestampMs: Long) : NetworkPacket
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/network/LanHostServer.kt',
    category: '3. Wi-Fi LAN & Ktor',
    content: `package com.ipl.auctionsim.network

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import io.ktor.server.application.*
import io.ktor.server.cio.*
import io.ktor.server.engine.*
import io.ktor.server.routing.*
import io.ktor.server.websocket.*
import io.ktor.websocket.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableSharedFlow
import kotlinx.coroutines.flow.asSharedFlow
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json
import java.util.concurrent.ConcurrentHashMap

class LanHostServer(
    context: Context,
    private val roomId: String,
    private val expectedPin: String
) {
    private val nsdManager = context.getSystemService(Context.NSD_SERVICE) as NsdManager
    private var server: EmbeddedServer<CIOApplicationEngine, CIOApplicationEngine.Configuration>? = null
    private var nsdListener: NsdManager.RegistrationListener? = null
    private val sessions = ConcurrentHashMap<String, DefaultWebSocketServerSession>()

    private val _inbound = MutableSharedFlow<Pair<String, NetworkPacket>>(extraBufferCapacity = 64)
    val inbound = _inbound.asSharedFlow()

    suspend fun start() = withContext(Dispatchers.IO) {
        val srv = embeddedServer(CIO, port = 0) {
            install(WebSockets)
            routing {
                webSocket("/auction") {
                    val sessionId = System.identityHashCode(this).toString()
                    sessions[sessionId] = this
                    try {
                        for (frame in incoming) {
                            if (frame is Frame.Text) {
                                runCatching {
                                    Json.decodeFromString<NetworkPacket>(frame.readText())
                                }.onSuccess { packet ->
                                    if (packet is NetworkPacket.JoinHandshake && packet.roomPin != expectedPin) {
                                        send(Frame.Text(Json.encodeToString<NetworkPacket>(NetworkPacket.JoinAck(false, error = "Invalid Room PIN"))))
                                    } else {
                                        _inbound.emit(sessionId to packet)
                                    }
                                }
                            }
                        }
                    } finally {
                        sessions.remove(sessionId)
                    }
                }
            }
        }
        server = srv.start(wait = false)
        val boundPort = srv.engine.resolvedConnectors().first().port
        registerNsd(boundPort)
    }

    private fun registerNsd(port: Int) {
        val serviceInfo = NsdServiceInfo().apply {
            serviceName = "IPLAYSIM_$roomId"
            serviceType = "_iplaysim._tcp."
            setPort(port)
        }
        nsdListener = object : NsdManager.RegistrationListener {
            override fun onServiceRegistered(info: NsdServiceInfo) = Unit
            override fun onRegistrationFailed(info: NsdServiceInfo, err: Int) = Unit
            override fun onServiceUnregistered(info: NsdServiceInfo) = Unit
            override fun onUnregistrationFailed(info: NsdServiceInfo, err: Int) = Unit
        }
        runCatching { nsdManager.registerService(serviceInfo, NsdManager.PROTOCOL_DNS_SD, nsdListener) }
    }

    suspend fun broadcast(packet: NetworkPacket) = withContext(Dispatchers.IO) {
        val payload = Json.encodeToString(packet)
        sessions.forEach { (sid, session) ->
            runCatching { session.send(Frame.Text(payload)) }.onFailure { sessions.remove(sid) }
        }
    }

    suspend fun closeRoomAndWipe() = withContext(Dispatchers.IO) {
        broadcast(NetworkPacket.CloseRoomAndWipe(System.currentTimeMillis()))
        nsdListener?.let { runCatching { nsdManager.unregisterService(it) } }
        sessions.clear()
        runCatching { server?.stop(100, 300) }
        server = null
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/network/LanClientManager.kt',
    category: '3. Wi-Fi LAN & Ktor',
    content: `package com.ipl.auctionsim.network

import android.content.Context
import android.net.nsd.NsdManager
import android.net.nsd.NsdServiceInfo
import io.ktor.client.*
import io.ktor.client.engine.cio.*
import io.ktor.client.plugins.websocket.*
import io.ktor.websocket.*
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

class LanClientManager(context: Context) {
    private val nsdManager = context.getSystemService(Context.NSD_SERVICE) as NsdManager
    private val httpClient = HttpClient(CIO) { install(WebSockets) }
    private var wsSession: DefaultClientWebSocketSession? = null
    private var discoveryListener: NsdManager.DiscoveryListener? = null

    private val _discoveredRooms = MutableStateFlow<List<NsdServiceInfo>>(emptyList())
    val discoveredRooms = _discoveredRooms.asStateFlow()

    fun startDiscovery() {
        discoveryListener = object : NsdManager.DiscoveryListener {
            override fun onDiscoveryStarted(regType: String) = Unit
            override fun onServiceFound(service: NsdServiceInfo) {
                if (service.serviceName.startsWith("IPLAYSIM_")) {
                    runCatching {
                        nsdManager.resolveService(service, object : NsdManager.ResolveListener {
                            override fun onResolveFailed(info: NsdServiceInfo, err: Int) = Unit
                            override fun onServiceResolved(resolved: NsdServiceInfo) {
                                _discoveredRooms.value = (_discoveredRooms.value + resolved).distinctBy { it.serviceName }
                            }
                        })
                    }
                }
            }
            override fun onServiceLost(service: NsdServiceInfo) {
                _discoveredRooms.value = _discoveredRooms.value.filterNot { it.serviceName == service.serviceName }
            }
            override fun onDiscoveryStopped(serviceType: String) = Unit
            override fun onStartDiscoveryFailed(serviceType: String, err: Int) = Unit
            override fun onStopDiscoveryFailed(serviceType: String, err: Int) = Unit
        }
        runCatching {
            nsdManager.discoverServices("_iplaysim._tcp.", NsdManager.PROTOCOL_DNS_SD, discoveryListener)
        }
    }

    suspend fun connect(hostIp: String, port: Int, pin: String, franchiseName: String, onPacket: (NetworkPacket) -> Unit) =
        withContext(Dispatchers.IO) {
            runCatching {
                httpClient.webSocket(host = hostIp, port = port, path = "/auction") {
                    wsSession = this
                    send(Frame.Text(Json.encodeToString<NetworkPacket>(NetworkPacket.JoinHandshake(pin, franchiseName))))
                    for (frame in incoming) {
                        if (frame is Frame.Text) {
                            runCatching { Json.decodeFromString<NetworkPacket>(frame.readText()) }
                                .onSuccess(onPacket)
                        }
                    }
                }
            }
        }

    suspend fun send(packet: NetworkPacket) = withContext(Dispatchers.IO) {
        runCatching { wsSession?.send(Frame.Text(Json.encodeToString(packet))) }
    }

    fun disconnect() {
        discoveryListener?.let { runCatching { nsdManager.stopServiceDiscovery(it) } }
        runCatching { httpClient.close() }
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/engine/AuctionEngine.kt',
    category: '4. Auction & Bot AI',
    content: `package com.ipl.auctionsim.engine

import com.ipl.auctionsim.model.*
import kotlin.math.max
import kotlin.math.roundToInt

enum class AuctionStatus { DECK_SELECT, SET_PREVIEW, BIDDING, COMPLETE }

/**
 * AuctionEngine uses exact integer Lakhs (1 Cr = 100 Lakhs) for all bid math,
 * resets consensus skip votes atomically on any bid, and routes BALANCED_SHUFFLE
 * exclusively into UNSOLD_RECALL without overflowing into standard sets.
 */
object AuctionEngine {
    const val LAKHS_PER_CR = 100
    fun toLakhs(cr: Double): Int = (cr * LAKHS_PER_CR).roundToInt()
    fun fromLakhs(lakhs: Int): Double = lakhs / 100.0
    fun roundCr(v: Double): Double = fromLakhs(toLakhs(v))
    fun addCr(a: Double, b: Double): Double = fromLakhs(toLakhs(a) + toLakhs(b))
    fun subCr(a: Double, b: Double): Double = fromLakhs(max(0, toLakhs(a) - toLakhs(b)))

    fun getBidIncrementLakhs(currLakhs: Int): Int = when {
        currLakhs < 100 -> 10
        currLakhs < 500 -> 25
        else -> 50
    }
    fun getBidIncrement(curr: Double): Double = fromLakhs(getBidIncrementLakhs(toLakhs(curr)))
    fun getNextBid(curr: Double, leaderId: String?): Double {
        val currLakhs = toLakhs(curr)
        return if (leaderId == null) fromLakhs(currLakhs)
        else fromLakhs(currLakhs + getBidIncrementLakhs(currLakhs))
    }

    fun requiredBowlersCount(spec: EffectiveModeSpec): Int =
        kotlin.math.ceil(spec.oversPerInnings.toDouble() / spec.maxOversPerBowler).toInt()

    fun validateBid(franchise: Franchise, player: Player, nextBid: Double, leaderId: String?, spec: EffectiveModeSpec): Result<Unit> {
        if (leaderId == franchise.id) return Result.failure(IllegalStateException("Highest bidder"))
        if (franchise.squad.size >= spec.maxSquad) return Result.failure(IllegalStateException("Squad full"))
        if (player.isOverseas && franchise.overseasCount >= spec.maxOverseasSquad) return Result.failure(IllegalStateException("Overseas cap"))
        if (!franchise.hasWicketkeeper && player.role != PlayerRole.WK && (spec.minSquad - franchise.squad.size) <= 1) {
            return Result.failure(IllegalStateException("Final mandatory slot reserved for WK"))
        }
        if (player.role == PlayerRole.WK) {
            val nonWkCount = franchise.squad.count { it.player.role != PlayerRole.WK }
            val remainingAfter = max(0, spec.maxSquad - (franchise.squad.size + 1))
            if (nonWkCount + remainingAfter < requiredBowlersCount(spec)) {
                return Result.failure(IllegalStateException("Reserve slots for non-WK bowlers"))
            }
        }
        val reserveLakhs = max(0, spec.minSquad - (franchise.squad.size + 1)) * 20
        val purseLakhs = toLakhs(franchise.purseRemainingCr)
        val bidLakhs = toLakhs(nextBid)
        if (purseLakhs - bidLakhs < reserveLakhs) return Result.failure(IllegalStateException("Purse reserve lock"))
        return Result.success(Unit)
    }

    fun onBidAcceptedClearSkips(skippedIds: Set<String>): Set<String> = emptySet()

    fun isHumanSkipConsensusReached(franchises: List<Franchise>, skippedIds: Set<String>): Boolean {
        val humans = franchises.filter { !it.isBot }
        return humans.all { it.id in skippedIds }
    }

    fun shouldEnterSetPreview(prev: Player, next: Player?, deckMode: AuctionDeckMode): Boolean =
        deckMode == AuctionDeckMode.SET_WISE && next != null && prev.auctionSet != next.auctionSet

    fun resolveViaBotsOrUnsold(
        franchises: List<Franchise>,
        player: Player,
        spec: EffectiveModeSpec,
        botCaps: Map<String, Double>
    ): Pair<String?, Double> {
        val baseLakhs = toLakhs(player.basePriceCr)
        val eligible = franchises.filter { f ->
            f.isBot &&
                validateBid(f, player, player.basePriceCr, null, spec).isSuccess &&
                toLakhs(botCaps[f.id] ?: 0.0) >= baseLakhs
        }.sortedByDescending { botCaps[it.id] ?: 0.0 }
        if (eligible.isEmpty()) return null to 0.0
        val winner = eligible.first()
        val runnerUpLakhs = eligible.getOrNull(1)?.let { toLakhs(botCaps[it.id] ?: player.basePriceCr) } ?: baseLakhs
        var priceLakhs = baseLakhs
        val winCapLakhs = toLakhs(botCaps[winner.id] ?: player.basePriceCr)
        while (priceLakhs < runnerUpLakhs && priceLakhs < winCapLakhs) {
            val stepLakhs = priceLakhs + getBidIncrementLakhs(priceLakhs)
            val stepCr = fromLakhs(stepLakhs)
            if (stepLakhs > winCapLakhs || validateBid(winner, player, stepCr, null, spec).isFailure) break
            priceLakhs = stepLakhs
        }
        return winner.id to fromLakhs(priceLakhs)
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/engine/RoastQuotes.kt',
    category: '5. Match & Playoffs',
    content: `package com.ipl.auctionsim.engine

object RoastQuotes {
    val WIN_ROASTS = listOf(
        "Congratulations on surviving an algorithmic coin-flip. Even a broken clock gets the NRR right twice a tournament.",
        "You won, mostly because the AI bot had a stroke picking its death bowler. Don't frame this scorecard.",
        "Winning a simulated T20 doesn't pay your rent. Go touch some real turf before your thumbs cramp up.",
        "Imagine flexing a virtual trophy while your actual batting average in gully cricket is still a single-digit tragedy.",
        "Two points on a digital table and zero applause in the real world. Your franchise owner just asked who forgot to turn off easy mode.",
        "You barely scrambled over the line against lines of code that don't even know what a yorker feels like. Keep that parade on hold.",
        "Congrats, your virtual XI clutched a win—shame that tactical genius never shows up when you're picking fantasy captains for real.",
        "A win is a win, even when the opposing bot practically bowled underarm half-volleys in the 19th over out of pity.",
        "Enjoy the dopamine hit while it lasts; nobody outside this screen knows or cares that your top order finally cleared the inner ring.",
        "That victory had all the grace of an inside edge past leg stump for four. Take the two points and hide the wagon wheel.",
        "Your simulated dugout is celebrating like they won the IPL final, ignoring that half your runs came from algorithmic wides.",
        "Wait till the Fair Play algorithm audits how many times you prayed for a misfield in that chase. Ugly wins still count, unfortunately.",
        "Nice two points. Too bad you can't convert Net Run Rate into actual career skills.",
        "Even a blindfolded tailender swings into a lucky six once a season—looks like your virtual roster just used up all its luck for the month.",
        "The bots threw that match harder than a Sunday league fielder with buttered gloves, and you still managed to make it look stressful.",
        "You outsmarted a deterministic RNG script. Truly, the greatest tactical mind since someone decided to bowl spin in the powerplay.",
        "Print that scorecard out and stick it on the fridge—because that's the closest your squad is getting to genuine silverware today.",
        "Congratulations on proving you can hoard expensive auction stars and still squeak past a bot running on reserve players.",
        "You beat the simulation, yet somehow your middle order still looks allergic to rotating strike against a part-timer.",
        "Go ahead and celebrate this simulated thriller; the post-match presentation only lasts until you remember there's zero prize money."
    )

    val LOSS_ROASTS = listOf(
        "You just lost a text simulation to a bot that doesn't even have eyes. Maybe stick to Ludo.",
        "All that fake auction money spent just to get humbled in 12 overs. Your imaginary franchise owner wants his purse back.",
        "With batting collapses like that, even the Unsold Recall rejects are glad you skipped them.",
        "A tactical masterclass in losing from a winning position. At this rate, even the wooden spoon feels overqualified for your cabinet.",
        "Your bowling attack treated the opposition batters like VIP guests—free boundary buffets every single over.",
        "You hand-picked every single player in that XI and somehow still assembled a lineup allergic to chasing.",
        "Not even an Impact Sub could rescue that disasterclass; you needed an entirely different sport.",
        "That Net Run Rate didn't just dip—it dug a tunnel straight through the stadium pitch and vanished.",
        "The AI didn't even break a sweat beating you; it basically clicked random buttons and watched your middle order self-destruct.",
        "Three hours of auction spreadsheets for a scorecard that looks like an international phone number. Brutal.",
        "Your captaincy tactics had all the urgency of a Rain-Delay replay. Next time, try scoring runs instead of hoarding dot balls.",
        "Even the stadium DJ started packing up halfway through the chase because everyone saw that collapse coming.",
        "Congratulations on turning a marquee purse into an elite collection of walking wickets.",
        "Your death bowling plan appeared to be 'throw it in the slot and hope the batter pulls a hamstring.' Bold, ineffective strategy.",
        "If losing were an IPL Orange Cap stat, your top order would already have the trophy engraved by Match 2.",
        "That defeat was so one-sided the post-match interviewer ran out of polite cliches before the final over even finished.",
        "Every time the required run rate climbed past eight, your batters started playing defensive blocks like it was Day 5 of a Test match.",
        "Your auction strategy bought big names and tiny spines—zero clutch gene detected anywhere on that scorecard.",
        "At least nobody can accuse you of stat-padding, because your entire lineup politely declined to score any.",
        "Close the laptop, step away from the dugout, and apologize to the fictional fans who paid virtual tickets to watch that."
    )
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/engine/MatchAndTournament.kt',
    category: '5. Match & Playoffs',
    content: `package com.ipl.auctionsim.engine

import com.ipl.auctionsim.model.*

object TournamentScheduler {
    /**
     * Compulsory Top-4 Playoffs across ALL 4 Modes (Blitz, Standard, Super Realistic, Freestyle):
     * Qualifier 1 (1v2), Eliminator (3v4), Qualifier 2 (Loser Q1 vs Winner Elim), Grand Final.
     */
    fun buildPlayoffs(pointsTable: List<PointsRow>): List<Pair<String, Pair<String, String>>> {
        if (pointsTable.size < 4) return emptyList()
        return listOf(
            "QUALIFIER_1" to (pointsTable[0].franchiseId to pointsTable[1].franchiseId),
            "ELIMINATOR" to (pointsTable[2].franchiseId to pointsTable[3].franchiseId)
        )
    }

    fun calculateNrr(runsScored: Int, ballsFaced: Int, runsConceded: Int, ballsBowled: Int): Double {
        val forRate = if (ballsFaced > 0) runsScored / (ballsFaced / 6.0) else 0.0
        val againstRate = if (ballsBowled > 0) runsConceded / (ballsBowled / 6.0) else 0.0
        return kotlin.math.round((forRate - againstRate) * 1000.0) / 1000.0
    }

    fun effectiveNrrBalls(innings: InningsState): Int =
        if (innings.wickets >= innings.maxWickets) innings.maxOvers * 6 else innings.ballsBowled
}

object InteractiveBowlingAndToss {
    fun canBowlOver(bowler: BowlingLine, innings: InningsState): Result<Unit> {
        if (bowler.isDesignatedWk || bowler.playerId == innings.designatedWkId || bowler.role == PlayerRole.WK) {
            return Result.failure(IllegalStateException("WK - Cannot Bowl"))
        }
        if (bowler.balls >= innings.maxOversPerBowler * 6) {
            return Result.failure(IllegalStateException("Max \${innings.maxOversPerBowler} Ov"))
        }
        if (innings.lastBowlerId == bowler.playerId) {
            return Result.failure(IllegalStateException("Consecutive Over"))
        }
        return Result.success(Unit)
    }
}

object InteractiveImpactSub {
    /**
     * Allows substitution at any natural break (including replacing used 3-over bowlers or dismissed batters).
     * Strictly locks only Permanent Season Captain and Designated WK (unless incoming sub is WK).
     */
    fun canSwap(
        innings: InningsState,
        subIn: Player,
        replaceId: String,
        captainId: String?,
        designatedWkId: String?,
        activePlayers: List<Player>,
        spec: EffectiveModeSpec,
        isBowlingSide: Boolean,
        strikerId: String? = null,
        nonStrikerId: String? = null
    ): Result<Unit> {
        if (captainId != null && replaceId == captainId) {
            return Result.failure(IllegalStateException("Season Captain cannot be substituted out"))
        }
        if (designatedWkId != null && replaceId == designatedWkId && subIn.role != PlayerRole.WK) {
            return Result.failure(IllegalStateException("Designated Wicketkeeper requires a WK sub"))
        }
        val out = activePlayers.find { it.id == replaceId }
            ?: return Result.failure(IllegalArgumentException("Not in active lineup"))
        val nextOvs = activePlayers.count { it.isOverseas } -
            (if (out.isOverseas) 1 else 0) +
            (if (subIn.isOverseas) 1 else 0)
        if (nextOvs > spec.maxOverseasXI) {
            return Result.failure(IllegalStateException("Exceeds overseas cap"))
        }
        if (!isBowlingSide && (replaceId == strikerId || replaceId == nonStrikerId)) {
            val batLine = innings.battingCard.find { it.playerId == replaceId }
            if (batLine != null && !batLine.isOut) {
                return Result.failure(IllegalStateException("Cannot replace batter actively batting at crease"))
            }
        }
        return Result.success(Unit)
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/ui/theme/BroadcastTheme.kt',
    category: '6. Broadcast Compose Theme',
    content: `package com.ipl.auctionsim.ui.theme

import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.sp

object BroadcastPalette {
    val MidnightNavy = Color(0xFF0B1021)
    val StadiumSlate = Color(0xFF111830)
    val CardHighlight = Color(0xFF16203D)
    val MetallicGold = Color(0xFFD4AF37)
    val ElectricCyan = Color(0xFF00E5FF)
    val UrgentCrimson = Color(0xFFF43F5E)
}

object BroadcastTypography {
    val TabularScore = TextStyle(
        fontFamily = FontFamily.Monospace,
        fontWeight = FontWeight.Bold,
        fontSize = 32.sp,
        fontFeatureSettings = "tnum"
    )
}`,
  },
];
