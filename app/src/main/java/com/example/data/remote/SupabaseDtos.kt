package com.example.data.remote

import com.squareup.moshi.Json
import com.squareup.moshi.JsonClass

@JsonClass(generateAdapter = true)
data class SupabaseAuthRequest(
    val email: String,
    val password: String
)

@JsonClass(generateAdapter = true)
data class SupabaseUserDto(
    val id: String = "",
    val email: String = ""
)

@JsonClass(generateAdapter = true)
data class SupabaseAuthResponse(
    @Json(name = "access_token") val accessToken: String? = null,
    @Json(name = "refresh_token") val refreshToken: String? = null,
    val user: SupabaseUserDto? = null
)

@JsonClass(generateAdapter = true)
data class PlanDto(
    val id: String,
    val code: String,
    val name: String,
    val description: String,
    @Json(name = "price_pkr") val pricePkr: Int,
    @Json(name = "price_usd") val priceUsd: Double,
    @Json(name = "duration_days") val durationDays: Int,
    @Json(name = "ad_free") val adFree: Boolean,
    @Json(name = "telegram_enabled") val telegramEnabled: Boolean,
    @Json(name = "ai_explanations_enabled") val aiExplanationsEnabled: Boolean,
    @Json(name = "is_active") val isActive: Boolean
)

@JsonClass(generateAdapter = true)
data class PaymentInsertDto(
    @Json(name = "user_id") val userId: String,
    @Json(name = "plan_id") val planId: String,
    val provider: String,
    @Json(name = "receiving_account") val receivingAccount: String,
    @Json(name = "amount_pkr") val amountPkr: Int,
    @Json(name = "transaction_reference") val transactionReference: String,
    @Json(name = "proof_storage_path") val proofStoragePath: String?,
    val status: String = "PENDING_APPROVAL"
)

@JsonClass(generateAdapter = true)
data class GeminiExplainRequestDto(
    val instrument: String,
    val timeframe: String,
    val direction: String,
    val strength: String,
    val trendDirection: String,
    val patterns: List<String>,
    val structureTags: List<String>,
    val atr14: Double,
    val bodyToRangeRatio: Double,
    val htfConfluence: String
)

@JsonClass(generateAdapter = true)
data class GeminiExplainResponseDto(
    val narrative: String,
    val model: String? = null
)

@JsonClass(generateAdapter = true)
data class ApprovePaymentRequestDto(
    val paymentId: String
)

@JsonClass(generateAdapter = true)
data class ApprovePaymentResponseDto(
    val status: String,
    val rawKey: String,
    val keyPrefix: String,
    val expiresAt: String
)

@JsonClass(generateAdapter = true)
data class ActivateKeyRequestDto(
    val rawKey: String
)

@JsonClass(generateAdapter = true)
data class ActivateKeyResponseDto(
    val status: String,
    val expiresAt: String
)

@JsonClass(generateAdapter = true)
data class TelegramTokenResponseDto(
    val token: String,
    val expiresAt: String
)
