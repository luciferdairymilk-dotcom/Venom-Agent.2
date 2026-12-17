package com.example

import com.example.data.repository.VenomRepository
import com.example.domain.engine.QuantAnalysisEngine
import com.example.domain.model.Candle
import com.example.domain.model.CandleValidationStatus
import com.example.domain.model.InstrumentCategory
import com.example.domain.model.Timeframe
import org.junit.Assert.assertEquals
import org.junit.Assert.assertTrue
import org.junit.Test

class VenomQuantEngineTest {

    @Test
    fun `otc category strictly returns unconfigured notice and zero candles`() {
        val feed = QuantAnalysisEngine.getMarketFeed(
            instrument = "EUR/USD (Quotex OTC)",
            category = InstrumentCategory.OTC,
            timeframe = Timeframe.M5
        )
        assertEquals("OTC DATA SOURCE NOT CONFIGURED.", feed.statusNotice)
        assertTrue(feed.candles.isEmpty())
        assertEquals(CandleValidationStatus.PROVIDER_OUTAGE, feed.validationStatus)
    }

    @Test
    fun `forex watchlist contains 20 configurable pairs`() {
        assertEquals(20, QuantAnalysisEngine.defaultForexWatchlist.size)
    }

    @Test
    fun `candle validation detects duplicate timestamps and invalid OHLC`() {
        val now = 1_700_000_000_000L
        val dupCandles = listOf(
            Candle(now, 1.08, 1.09, 1.07, 1.085),
            Candle(now, 1.085, 1.09, 1.08, 1.087)
        )
        assertEquals(
            CandleValidationStatus.DUPLICATE_TIMESTAMP,
            QuantAnalysisEngine.validateCandles(dupCandles, Timeframe.M5, now)
        )

        val badOhlc = listOf(
            Candle(now, 1.08, 1.07, 1.09, 1.085) // high < low
        )
        assertEquals(
            CandleValidationStatus.INVALID_OHLC,
            QuantAnalysisEngine.validateCandles(badOhlc, Timeframe.M5, now)
        )
    }

    @Test
    fun `walk forward backtest prevents lookahead bias and computes metrics`() {
        val result = QuantAnalysisEngine.runWalkForwardBacktest(
            instrument = "EUR/USD",
            category = InstrumentCategory.FOREX,
            timeframe = Timeframe.M15
        )
        assertTrue(result.lookaheadBiasCheck.contains("PASSED"))
        assertTrue(result.candleCountEvaluated >= 100)
        assertTrue(result.totalSignals + result.waitDecisions > 0)
    }

    @Test
    fun `activation keys hash deterministically with sha256`() {
        val repo = VenomRepository()
        val plan = repo.initialPlans().first { it.durationDays == 30 }
        val (raw, record) = repo.generateActivationKeyPair(plan, "tester@candlemind.ai")
        assertEquals(repo.sha256(raw), record.hashedCredential)
        assertTrue(raw.startsWith("VNM-"))
    }
}
