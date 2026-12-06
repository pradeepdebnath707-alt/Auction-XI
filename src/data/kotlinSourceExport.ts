export interface KotlinDeliverableFile {
  path: string;
  category: string;
  content: string;
}

export const KOTLIN_DELIVERABLES: KotlinDeliverableFile[] = [
  {
    path: 'app/src/main/AndroidManifest.xml',
    category: '1. Manifest & Gradle',
    content: `<?xml version="1.0" encoding="utf-8"?>
<manifest xmlns:android="http://schemas.android.com/apk/res/android">

    <!-- Nearby Connections API (Bluetooth + Wi-Fi Direct) -->
    <uses-permission android:name="android.permission.BLUETOOTH" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADMIN" android:maxSdkVersion="30" />
    <uses-permission android:name="android.permission.ACCESS_WIFI_STATE" />
    <uses-permission android:name="android.permission.CHANGE_WIFI_STATE" />
    <uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" android:maxSdkVersion="32" />
    <uses-permission android:name="android.permission.BLUETOOTH_SCAN" android:usesPermissionFlags="neverForLocation" />
    <uses-permission android:name="android.permission.BLUETOOTH_ADVERTISE" />
    <uses-permission android:name="android.permission.BLUETOOTH_CONNECT" />
    <uses-permission android:name="android.permission.NEARBY_WIFI_DEVICES" android:usesPermissionFlags="neverForLocation" />

    <application
        android:allowBackup="false"
        android:label="IPL Strategic Auction"
        android:theme="@style/Theme.Material3.Dark.NoActionBar">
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
    path: 'app/build.gradle.kts',
    category: '1. Manifest & Gradle',
    content: `plugins {
    id("com.android.application")
    id("org.jetbrains.kotlin.android")
    id("org.jetbrains.kotlin.plugin.compose")
    id("org.jetbrains.kotlin.plugin.serialization")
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
    buildFeatures { compose = true }
    compileOptions {
        sourceCompatibility = JavaVersion.VERSION_17
        targetCompatibility = JavaVersion.VERSION_17
    }
    kotlinOptions { jvmTarget = "17" }
}

dependencies {
    val composeBom = platform("androidx.compose:compose-bom:2025.02.00")
    implementation(composeBom)
    implementation("androidx.compose.material3:material3")
    implementation("androidx.compose.ui:ui")
    implementation("androidx.compose.ui:ui-tooling-preview")
    implementation("androidx.activity:activity-compose:1.10.0")
    implementation("androidx.lifecycle:lifecycle-viewmodel-compose:2.8.7")
    implementation("org.jetbrains.kotlinx:kotlinx-serialization-json:1.8.0")
    implementation("com.google.android.gms:play-services-nearby:19.3.0")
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
enum class EraPool(val label: String) {
    ERA_2008_2010("2008-2010"),
    ERA_2011_2015("2011-2015"),
    ERA_2016_2020("2016-2020"),
    ERA_2021_2027("2021-2027")
}

@Serializable
data class PublicStats(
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
    val nationality: String,
    val isOverseas: Boolean,
    val basePriceCr: Double,
    val eras: List<String>,
    val publicStats: PublicStats,
    val hiddenEngine: HiddenEngine
)`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/model/RoomConfig.kt',
    category: '2. Data Models',
    content: `package com.ipl.auctionsim.model

import kotlinx.serialization.Serializable

@Serializable
enum class GameMode(
    val label: String,
    val minSquad: Int,
    val maxSquad: Int,
    val playingCount: Int,
    val startingPurseCr: Double,
    val maxOverseasSquad: Int,
    val maxOverseasXI: Int,
    val bidTimerSec: Int,
    val hasFullPlayoffs: Boolean
) {
    BLITZ("Blitz Mode", 6, 6, 5, 40.0, 2, 2, 8, false),
    STANDARD("Standard Mode", 15, 15, 11, 80.0, 5, 3, 12, false),
    SUPER_REALISTIC("Super Realistic", 18, 25, 11, 130.0, 8, 4, 15, true)
}

@Serializable
data class RoomConfig(
    val roomId: String,
    val roomPin: String,
    val hostFranchiseName: String,
    val totalTeams: Int,
    val mode: GameMode,
    val selectedEras: Set<String>,
    val leagueRounds: Int = 1,
    val rtmEnabled: Boolean = false // Strictly disabled
)`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/model/Franchise.kt',
    category: '2. Data Models',
    content: `package com.ipl.auctionsim.model

import kotlinx.serialization.Serializable

@Serializable
data class AcquiredPlayer(
    val player: Player,
    val boughtPriceCr: Double
)

@Serializable
data class Franchise(
    val id: String,
    val name: String,
    val endpointId: String? = null,
    val isBot: Boolean,
    val isHost: Boolean,
    val purseRemainingCr: Double,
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
    val impactPlayerId: String?
)

@Serializable
data class BattingLine(
    val playerId: String,
    val name: String,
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
    val balls: Int = 0,
    val runsConceded: Int = 0,
    val wickets: Int = 0
)

@Serializable
data class InningsState(
    val battingFranchiseId: String,
    val bowlingFranchiseId: String,
    val runs: Int = 0,
    val wickets: Int = 0,
    val ballsBowled: Int = 0,
    val maxOvers: Int = 20,
    val maxWickets: Int = 10,
    val impactSubUsed: Boolean = false,
    val impactSubInName: String? = null,
    val battingCard: List<BattingLine> = emptyList(),
    val bowlingCard: List<BowlingLine> = emptyList(),
    val commentaryLog: List<String> = emptyList()
)

@Serializable
data class PointsRow(
    val franchiseId: String,
    val franchiseName: String,
    val played: Int = 0,
    val won: Int = 0,
    val lost: Int = 0,
    val points: Int = 0,
    val nrr: Double = 0.0
)`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/engine/AuctionEngine.kt',
    category: '3. Auction & Bot AI',
    content: `package com.ipl.auctionsim.engine

import com.ipl.auctionsim.model.*
import kotlin.math.max
import kotlin.math.roundToInt

object AuctionEngine {
    fun roundCr(value: Double): Double = (value * 100.0).roundToInt() / 100.0

    fun getBidIncrement(currentBidCr: Double): Double {
        val b = roundCr(currentBidCr)
        return when {
            b < 1.0 -> 0.10
            b < 5.0 -> 0.25
            else -> 0.50
        }
    }

    fun getNextBidAmount(currentBidCr: Double, highestBidderId: String?): Double =
        if (highestBidderId == null) roundCr(currentBidCr)
        else roundCr(currentBidCr + getBidIncrement(currentBidCr))

    fun filterAndDeduplicatePool(players: List<Player>, selectedEras: Set<String>): List<Player> {
        val seen = HashSet<String>()
        return players.filter { p ->
            p.eras.any { it in selectedEras } && seen.add(p.id)
        }
    }

    fun validateBid(
        franchise: Franchise,
        player: Player,
        nextBidCr: Double,
        highestBidderId: String?,
        mode: GameMode
    ): Result<Unit> {
        if (highestBidderId == franchise.id) return Result.failure(IllegalStateException("Holding highest bid"))
        if (franchise.squad.size >= mode.maxSquad) return Result.failure(IllegalStateException("Squad full"))
        if (player.isOverseas && franchise.overseasCount >= mode.maxOverseasSquad) {
            return Result.failure(IllegalStateException("Overseas cap reached"))
        }
        val remainingMandatory = max(0, mode.minSquad - (franchise.squad.size + 1))
        val reserveRequired = roundCr(remainingMandatory * 0.20)
        val purseAfter = roundCr(franchise.purseRemainingCr - nextBidCr)
        if (purseAfter < reserveRequired) {
            return Result.failure(IllegalStateException("Reserve ₹0.20 Cr/slot lock"))
        }
        return Result.success(Unit)
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/engine/BotBidderAI.kt',
    category: '3. Auction & Bot AI',
    content: `package com.ipl.auctionsim.engine

import com.ipl.auctionsim.model.*
import kotlin.math.max
import kotlin.math.min
import kotlin.random.Random

object BotBidderAI {
    fun evaluateMaxCapCr(bot: Franchise, player: Player, mode: GameMode): Double {
        val s = player.publicStats
        val baseScore = when (player.role) {
            PlayerRole.BAT -> ((s.runs ?: 0) / 1200.0) * 1.1 + max(0.0, ((s.strikeRate ?: 120.0) - 115.0) / 14.0)
            PlayerRole.BOWL -> ((s.wickets ?: 0) / 32.0) * 1.15 + max(0.0, (9.2 - (s.economy ?: 8.5)) * 1.3)
            PlayerRole.AR -> ((s.runs ?: 0) / 1400.0) * 0.8 + ((s.wickets ?: 0) / 40.0) * 0.9
            PlayerRole.WK -> ((s.runs ?: 0) / 1200.0) * 0.95 + (s.catches ?: 0) / 65.0
        }
        var fair = max(player.basePriceCr, baseScore * 1.45 * (mode.startingPurseCr / 80.0))
        // ±15% personality variance
        fair *= Random.nextDouble(0.85, 1.15)
        // +30% boost if lacking WK or < 3 bowlers
        if ((player.role == PlayerRole.WK && !bot.hasWicketkeeper) ||
            ((player.role == PlayerRole.BOWL || player.role == PlayerRole.AR) && bot.bowlingOptionsCount < 3)
        ) {
            fair *= 1.30
        }
        return AuctionEngine.roundCr(min(bot.purseRemainingCr * 0.48, fair * 1.12))
    }

    fun decideNextBotBid(
        franchises: List<Franchise>,
        player: Player,
        currentBidCr: Double,
        highestBidderId: String?,
        mode: GameMode,
        caps: Map<String, Double>
    ): Pair<String, Double>? {
        val nextBid = AuctionEngine.getNextBidAmount(currentBidCr, highestBidderId)
        val leaderIsHuman = franchises.find { it.id == highestBidderId }?.isBot == false
        val candidates = franchises.filter { bot ->
            bot.isBot &&
                AuctionEngine.validateBid(bot, player, nextBid, highestBidderId, mode).isSuccess &&
                nextBid <= (caps[bot.id] ?: player.basePriceCr)
        }
        if (candidates.isEmpty()) return null
        val chosen = candidates.maxByOrNull { caps[it.id] ?: 0.0 } ?: return null
        val cap = caps[chosen.id] ?: player.basePriceCr
        // 25% price-pusher trap against human bidders up to cap
        if (leaderIsHuman && nextBid >= cap * 0.85 && Random.nextDouble() > 0.25) return null
        return chosen.id to nextBid
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/engine/MatchSimulator.kt',
    category: '4. Match & Tournament',
    content: `package com.ipl.auctionsim.engine

import com.ipl.auctionsim.model.*
import kotlin.math.max
import kotlin.math.min
import kotlin.random.Random

object MatchSimulator {
    fun simulateBall(
        innings: InningsState,
        batter: Player,
        bowler: Player,
        fieldingAvg: Double,
        impactPlayer: Player?,
        target: Int?
    ): InningsState {
        if (target != null && innings.runs >= target) return innings
        if (innings.wickets >= innings.maxWickets || innings.ballsBowled >= innings.maxOvers * 6) return innings

        // Impact Sub automatic trigger at 14th over (78 balls) or 5 wickets collapse
        val collapseWickets = if (innings.maxWickets <= 5) 3 else 5
        val impactTriggered = !innings.impactSubUsed && impactPlayer != null &&
            (innings.ballsBowled >= 78 || innings.wickets >= collapseWickets)

        val overIdx = innings.ballsBowled / 6
        val phaseAgg = when {
            overIdx >= 15 -> 1.24
            overIdx < 6 -> 1.12
            else -> 0.96
        }

        val bHit = batter.hiddenEngine.hittingRate
        val bBound = batter.hiddenEngine.boundaryBias
        val wAcc = bowler.hiddenEngine.wicketAccuracy
        val eCtrl = bowler.hiddenEngine.economyControl

        val wicketProb = min(0.16, max(0.02, (0.042 + wAcc * 0.045 + fieldingAvg * 0.014 - bHit * 0.032) * if (overIdx >= 15) 1.22 else 1.0))
        val boundProb = min(0.34, max(0.08, (0.11 + bHit * 0.12 + bBound * 0.09 - eCtrl * 0.10) * phaseAgg))
        val dotProb = min(0.45, max(0.16, 0.34 + eCtrl * 0.12 - bHit * 0.12))

        val roll = Random.nextDouble()
        var runs = 0
        var wkt = 0
        val line: String
        when {
            roll < wicketProb -> { wkt = 1; line = "OUT! \${bowler.name} removes \${batter.name}!" }
            roll < wicketProb + boundProb -> {
                runs = if (Random.nextDouble() < min(0.55, max(0.22, bBound * 0.55))) 6 else 4
                line = if (runs == 6) "SIX! \${batter.name} clears the ropes!" else "FOUR! Pierces the infield!"
            }
            roll < wicketProb + boundProb + dotProb -> { line = "Dot ball." }
            else -> { runs = if (Random.nextDouble() < 0.72) 1 else 2; line = "\$runs run(s)." }
        }

        val prefix = if (impactTriggered) "[IMPACT SUB: \${impactPlayer!!.name} IN] " else ""
        return innings.copy(
            runs = innings.runs + runs,
            wickets = innings.wickets + wkt,
            ballsBowled = innings.ballsBowled + 1,
            impactSubUsed = innings.impactSubUsed || impactTriggered,
            impactSubInName = if (impactTriggered) impactPlayer?.name else innings.impactSubInName,
            commentaryLog = listOf("\$prefix\${overIdx}.\${(innings.ballsBowled % 6) + 1} \$line") + innings.commentaryLog
        )
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/network/NetworkPacket.kt',
    category: '5. Nearby P2P_STAR',
    content: `package com.ipl.auctionsim.network

import com.ipl.auctionsim.model.Franchise
import com.ipl.auctionsim.model.MatchLineup
import com.ipl.auctionsim.model.RoomConfig
import kotlinx.serialization.Serializable

@Serializable
sealed interface NetworkPacket {
    @Serializable
    data class JoinRequest(val roomPin: String, val franchiseName: String) : NetworkPacket

    @Serializable
    data class JoinResponse(val accepted: Boolean, val reason: String? = null, val assignedFranchiseId: String? = null) : NetworkPacket

    @Serializable
    data class StateSync(
        val config: RoomConfig,
        val franchises: List<Franchise>,
        val currentLotIndex: Int,
        val currentBidCr: Double,
        val highestBidderId: String?,
        val secondsRemaining: Int
    ) : NetworkPacket

    @Serializable
    data class PlaceBid(val franchiseId: String, val amountCr: Double) : NetworkPacket

    @Serializable
    data class SubmitLineup(val lineup: MatchLineup) : NetworkPacket

    @Serializable
    data class CloseRoomAndWipe(val timestampMs: Long) : NetworkPacket
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/network/NearbyManagers.kt',
    category: '5. Nearby P2P_STAR',
    content: `package com.ipl.auctionsim.network

import android.content.Context
import com.google.android.gms.nearby.Nearby
import com.google.android.gms.nearby.connection.*
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.serialization.encodeToString
import kotlinx.serialization.json.Json

class NearbyHostManager(context: Context) {
    private val client = Nearby.getConnectionsClient(context)
    private val serviceId = "com.ipl.auctionsim.P2P_STAR"
    private val connectedEndpoints = mutableSetOf<String>()

    private val _incomingPackets = MutableStateFlow<Pair<String, NetworkPacket>?>(null)
    val incomingPackets = _incomingPackets.asStateFlow()

    fun startAdvertising(roomId: String, hostName: String) {
        val options = AdvertisingOptions.Builder().setStrategy(Strategy.P2P_STAR).build()
        client.startAdvertising("\$roomId|\$hostName", serviceId, lifecycleCallback, options)
    }

    fun broadcast(packet: NetworkPacket) {
        if (connectedEndpoints.isEmpty()) return
        val bytes = Json.encodeToString(packet).encodeToByteArray()
        client.sendPayload(connectedEndpoints.toList(), Payload.fromBytes(bytes))
    }

    fun closeRoomAndWipe() {
        broadcast(NetworkPacket.CloseRoomAndWipe(System.currentTimeMillis()))
        client.stopAdvertising()
        client.stopAllEndpoints()
        connectedEndpoints.clear()
    }

    private val lifecycleCallback = object : ConnectionLifecycleCallback() {
        override fun onConnectionInitiated(endpointId: String, info: ConnectionInfo) {
            client.acceptConnection(endpointId, payloadCallback)
        }
        override fun onConnectionResult(endpointId: String, result: ConnectionResolution) {
            if (result.status.isSuccess) connectedEndpoints.add(endpointId)
        }
        override fun onDisconnected(endpointId: String) { connectedEndpoints.remove(endpointId) }
    }

    private val payloadCallback = object : PayloadCallback() {
        override fun onPayloadReceived(endpointId: String, payload: Payload) {
            payload.asBytes()?.decodeToString()?.let { raw ->
                _incomingPackets.value = endpointId to Json.decodeFromString<NetworkPacket>(raw)
            }
        }
        override fun onPayloadTransferUpdate(endpointId: String, update: PayloadTransferUpdate) = Unit
    }
}

class NearbyClientManager(context: Context) {
    private val client = Nearby.getConnectionsClient(context)
    private val serviceId = "com.ipl.auctionsim.P2P_STAR"
    private var hostEndpointId: String? = null

    fun startDiscovery(onHostFound: (String, String) -> Unit) {
        val options = DiscoveryOptions.Builder().setStrategy(Strategy.P2P_STAR).build()
        client.startDiscovery(serviceId, object : EndpointDiscoveryCallback() {
            override fun onEndpointFound(endpointId: String, info: DiscoveredEndpointInfo) {
                onHostFound(endpointId, info.endpointName)
            }
            override fun onEndpointLost(endpointId: String) = Unit
        }, options)
    }

    fun sendPacket(packet: NetworkPacket) {
        val target = hostEndpointId ?: return
        val bytes = Json.encodeToString(packet).encodeToByteArray()
        client.sendPayload(target, Payload.fromBytes(bytes))
    }

    fun disconnect() {
        client.stopDiscovery()
        client.stopAllEndpoints()
        hostEndpointId = null
    }
}`,
  },
  {
    path: 'app/src/main/java/com/ipl/auctionsim/ui/Screens.kt',
    category: '6. Compose UI Screens',
    content: `package com.ipl.auctionsim.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.ipl.auctionsim.model.*

private val MidnightNavy = Color(0xFF0B1021)
private val StadiumSlate = Color(0xFF111830)
private val MetallicGold = Color(0xFFD4AF37)
private val ElectricCyan = Color(0xFF00E5FF)

@Composable
fun HomeScreen(onHostRoom: () -> Unit, onJoinRoom: () -> Unit) {
    Column(
        modifier = Modifier.fillMaxSize().background(MidnightNavy).padding(24.dp),
        verticalArrangement = Arrangement.Center
    ) {
        Text("IPL STRATEGIC AUCTION", style = MaterialTheme.typography.displaySmall, color = Color.White, fontWeight = FontWeight.Bold)
        Spacer(Modifier.height(8.dp))
        Text("Offline P2P_STAR · RAM-Only Lifecycle", color = ElectricCyan)
        Spacer(Modifier.height(24.dp))
        Button(onClick = onHostRoom, colors = ButtonDefaults.buttonColors(containerColor = MetallicGold, contentColor = MidnightNavy)) {
            Text("Host Room", fontWeight = FontWeight.Bold)
        }
        Spacer(Modifier.height(12.dp))
        OutlinedButton(onClick = onJoinRoom) { Text("Join Room", color = ElectricCyan) }
    }
}

@Composable
fun AuctionArenaScreen(
    player: Player,
    currentBidCr: Double,
    secondsRemaining: Int,
    canBid: Boolean,
    lockReason: String?,
    onBid: () -> Unit
) {
    Column(modifier = Modifier.fillMaxSize().background(MidnightNavy).padding(20.dp)) {
        Card(colors = CardDefaults.cardColors(containerColor = StadiumSlate), modifier = Modifier.fillMaxWidth()) {
            Column(Modifier.padding(20.dp)) {
                Text("\${player.role} · \${player.nationality}", color = ElectricCyan)
                Text(player.name, style = MaterialTheme.typography.headlineLarge, color = Color.White, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(12.dp))
                // Strictly render publicStats only — hiddenEngine never exposed
                Text("Runs: \${player.publicStats.runs ?: "-"}  SR: \${player.publicStats.strikeRate ?: "-"}", color = Color.LightGray)
                Text("Wickets: \${player.publicStats.wickets ?: "-"}  Econ: \${player.publicStats.economy ?: "-"}", color = Color.LightGray)
                Spacer(Modifier.height(16.dp))
                Text("Bid: ₹\${"%.2f".format(currentBidCr)} Cr · Timer: \${secondsRemaining}s", color = MetallicGold, fontWeight = FontWeight.Bold)
            }
        }
        Spacer(Modifier.height(16.dp))
        Button(onClick = onBid, enabled = canBid, modifier = Modifier.fillMaxWidth().height(52.dp)) {
            Text(lockReason ?: "Place Bid")
        }
    }
}`,
  },
];
