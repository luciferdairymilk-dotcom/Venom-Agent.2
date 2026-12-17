package com.example

import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.safeDrawing
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.filled.AccountCircle
import androidx.compose.material.icons.filled.CandlestickChart
import androidx.compose.material.icons.filled.Home
import androidx.compose.material.icons.filled.Hub
import androidx.compose.material.icons.filled.QueryStats
import androidx.compose.material.icons.outlined.AccountCircle
import androidx.compose.material.icons.outlined.CandlestickChart
import androidx.compose.material.icons.outlined.Home
import androidx.compose.material.icons.outlined.Hub
import androidx.compose.material.icons.outlined.QueryStats
import androidx.compose.material3.Icon
import androidx.compose.material3.NavigationBar
import androidx.compose.material3.NavigationBarItem
import androidx.compose.material3.NavigationBarItemDefaults
import androidx.compose.material3.NavigationRail
import androidx.compose.material3.NavigationRailItem
import androidx.compose.material3.NavigationRailItemDefaults
import androidx.compose.material3.Scaffold
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.remember
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.testTag
import androidx.compose.ui.unit.dp
import androidx.lifecycle.compose.collectAsStateWithLifecycle
import androidx.lifecycle.viewmodel.compose.viewModel
import com.example.ui.screens.AccountSaasScreen
import com.example.ui.screens.HomeScreen
import com.example.ui.screens.LiveIntelligenceScreen
import com.example.ui.screens.PerformanceLabScreen
import com.example.ui.screens.PlatformEcosystemScreen
import com.example.ui.theme.ElectricBlueContainer
import com.example.ui.theme.ElectricBlueLight
import com.example.ui.theme.SlateSilver
import com.example.ui.theme.TitaniumWhite
import com.example.ui.theme.VenomAgentTheme
import com.example.ui.theme.VenomCharcoal
import com.example.ui.theme.VenomObsidian
import com.example.ui.viewmodel.HomeSubPage
import com.example.ui.viewmodel.VenomTab
import com.example.ui.viewmodel.VenomViewModel

class MainActivity : ComponentActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        enableEdgeToEdge(
            statusBarStyle = SystemBarStyle.dark(VenomObsidian.toArgb()),
            navigationBarStyle = SystemBarStyle.dark(VenomCharcoal.toArgb())
        )
        setContent {
            VenomAgentTheme {
                VenomAppRoot()
            }
        }
    }
}

@Composable
fun VenomAppRoot(
    viewModel: VenomViewModel = viewModel()
) {
    val state by viewModel.uiState.collectAsStateWithLifecycle()
    val snackbarHostState = remember { SnackbarHostState() }

    LaunchedEffect(state.toastMessage) {
        val msg = state.toastMessage
        if (!msg.isNullOrBlank()) {
            snackbarHostState.showSnackbar(msg)
            viewModel.clearToast()
        }
    }

    BoxWithConstraints(modifier = Modifier.fillMaxSize()) {
        val useRail = maxWidth >= 640.dp

        Scaffold(
            modifier = Modifier.fillMaxSize(),
            containerColor = VenomObsidian,
            contentWindowInsets = WindowInsets.safeDrawing,
            snackbarHost = { SnackbarHost(hostState = snackbarHostState) },
            bottomBar = {
                if (!useRail) {
                    NavigationBar(
                        containerColor = VenomCharcoal,
                        contentColor = TitaniumWhite
                    ) {
                        VenomTab.entries.forEach { tab ->
                            val selected = state.activeTab == tab
                            NavigationBarItem(
                                selected = selected,
                                onClick = { viewModel.selectTab(tab) },
                                icon = {
                                    Icon(
                                        imageVector = tabIcon(tab, selected),
                                        contentDescription = tab.label
                                    )
                                },
                                label = { Text(tab.label) },
                                colors = NavigationBarItemDefaults.colors(
                                    selectedIconColor = ElectricBlueLight,
                                    selectedTextColor = ElectricBlueLight,
                                    indicatorColor = ElectricBlueContainer,
                                    unselectedIconColor = SlateSilver,
                                    unselectedTextColor = SlateSilver
                                ),
                                modifier = Modifier.testTag("nav_${tab.name.lowercase()}")
                            )
                        }
                    }
                }
            }
        ) { innerPadding ->
            Row(
                modifier = Modifier
                    .fillMaxSize()
                    .padding(innerPadding)
            ) {
                if (useRail) {
                    NavigationRail(
                        containerColor = VenomCharcoal,
                        contentColor = TitaniumWhite
                    ) {
                        VenomTab.entries.forEach { tab ->
                            val selected = state.activeTab == tab
                            NavigationRailItem(
                                selected = selected,
                                onClick = { viewModel.selectTab(tab) },
                                icon = {
                                    Icon(
                                        imageVector = tabIcon(tab, selected),
                                        contentDescription = tab.label
                                    )
                                },
                                label = { Text(tab.label) },
                                colors = NavigationRailItemDefaults.colors(
                                    selectedIconColor = ElectricBlueLight,
                                    selectedTextColor = ElectricBlueLight,
                                    indicatorColor = ElectricBlueContainer,
                                    unselectedIconColor = SlateSilver,
                                    unselectedTextColor = SlateSilver
                                ),
                                modifier = Modifier.testTag("rail_${tab.name.lowercase()}")
                            )
                        }
                    }
                }

                when (state.activeTab) {
                    VenomTab.HOME -> HomeScreen(
                        state = state,
                        onExploreVenom = { viewModel.setHomeSubPage(HomeSubPage.HOW_IT_WORKS) },
                        onOpenLiveIntelligence = { viewModel.selectTab(VenomTab.LIVE) },
                        onSelectHomeSubPage = viewModel::setHomeSubPage,
                        onOpenAccountSubPage = { sub ->
                            viewModel.selectTab(VenomTab.ACCOUNT)
                            viewModel.setAccountSubPage(sub)
                        },
                        onAdClick = { ad -> viewModel.recordAdClick(ad.id) }
                    )

                    VenomTab.LIVE -> LiveIntelligenceScreen(
                        state = state,
                        onSelectCategory = viewModel::selectCategory,
                        onSelectInstrument = viewModel::selectInstrument,
                        onSelectTimeframe = viewModel::selectTimeframe,
                        onRefresh = viewModel::refreshMarketIntelligence,
                        onRequestAiExplanation = viewModel::requestAiExplanation
                    )

                    VenomTab.PLATFORMS -> PlatformEcosystemScreen(
                        state = state,
                        onSelectPlatform = viewModel::selectPlatform
                    )

                    VenomTab.PERFORMANCE -> PerformanceLabScreen(
                        state = state,
                        onRunBacktest = viewModel::runBacktest
                    )

                    VenomTab.ACCOUNT -> AccountSaasScreen(
                        state = state,
                        onSelectSubPage = viewModel::setAccountSubPage,
                        onSignIn = viewModel::signIn,
                        onRegister = viewModel::register,
                        onSignOut = viewModel::signOut,
                        onSwitchRolePreview = viewModel::switchRolePreview,
                        onSelectCheckoutPlan = viewModel::selectCheckoutPlan,
                        onSubmitNayaPay = viewModel::submitNayaPayPayment,
                        onRedeemKey = viewModel::redeemActivationKey,
                        onGenerateTelegramToken = viewModel::generateTelegramLinkToken,
                        onVerifyTelegramId = viewModel::verifyTelegramNumericId,
                        onDisconnectTelegram = viewModel::disconnectTelegram,
                        onUpdateTelegramPrefs = viewModel::updateTelegramPrefs,
                        onToggleReducedMotion = viewModel::toggleReducedMotion,
                        onSubmitSupportTicket = viewModel::submitSupportTicket,
                        onApprovePayment = viewModel::approvePayment,
                        onRejectPayment = viewModel::rejectPayment,
                        onRevokeKey = viewModel::revokeActivationKey,
                        onUpdatePlanPricing = viewModel::updatePlanPricing,
                        onSimulateExpiry = viewModel::simulateExpiryNowForTest
                    )
                }
            }
        }
    }
}

private fun tabIcon(tab: VenomTab, selected: Boolean) = when (tab) {
    VenomTab.HOME -> if (selected) Icons.Filled.Home else Icons.Outlined.Home
    VenomTab.LIVE -> if (selected) Icons.Filled.CandlestickChart else Icons.Outlined.CandlestickChart
    VenomTab.PLATFORMS -> if (selected) Icons.Filled.Hub else Icons.Outlined.Hub
    VenomTab.PERFORMANCE -> if (selected) Icons.Filled.QueryStats else Icons.Outlined.QueryStats
    VenomTab.ACCOUNT -> if (selected) Icons.Filled.AccountCircle else Icons.Outlined.AccountCircle
}
