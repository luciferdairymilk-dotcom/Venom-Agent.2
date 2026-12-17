package com.example.data.remote

import retrofit2.Response
import retrofit2.http.Body
import retrofit2.http.GET
import retrofit2.http.Header
import retrofit2.http.POST
import retrofit2.http.Query

interface SupabaseAuthService {
    @POST("auth/v1/token?grant_type=password")
    suspend fun signInWithPassword(
        @Header("apikey") apiKey: String,
        @Body request: SupabaseAuthRequest
    ): Response<SupabaseAuthResponse>

    @POST("auth/v1/signup")
    suspend fun signUp(
        @Header("apikey") apiKey: String,
        @Body request: SupabaseAuthRequest
    ): Response<SupabaseAuthResponse>
}

interface SupabaseRestService {
    @GET("rest/v1/plans")
    suspend fun fetchPlans(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearer: String,
        @Query("select") select: String = "*"
    ): Response<List<PlanDto>>

    @POST("rest/v1/payments")
    suspend fun submitPayment(
        @Header("apikey") apiKey: String,
        @Header("Authorization") bearer: String,
        @Header("Prefer") prefer: String = "return=representation",
        @Body payload: PaymentInsertDto
    ): Response<Unit>
}

interface VenomBackendService {
    @POST("api/v1/intelligence/explain")
    suspend fun explainEvidence(
        @Header("Authorization") bearer: String?,
        @Body request: GeminiExplainRequestDto
    ): Response<GeminiExplainResponseDto>

    @POST("api/v1/payments/nayapay/approve")
    suspend fun approveNayaPayPayment(
        @Header("Authorization") bearer: String,
        @Body request: ApprovePaymentRequestDto
    ): Response<ApprovePaymentResponseDto>

    @POST("api/v1/keys/activate")
    suspend fun activateKey(
        @Header("Authorization") bearer: String,
        @Body request: ActivateKeyRequestDto
    ): Response<ActivateKeyResponseDto>

    @POST("api/v1/telegram/link-token")
    suspend fun createTelegramLinkToken(
        @Header("Authorization") bearer: String
    ): Response<TelegramTokenResponseDto>
}
