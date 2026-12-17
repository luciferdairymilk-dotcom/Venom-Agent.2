package com.example.data.remote

import com.example.BuildConfig
import com.squareup.moshi.Moshi
import com.squareup.moshi.kotlin.reflect.KotlinJsonAdapterFactory
import okhttp3.OkHttpClient
import okhttp3.logging.HttpLoggingInterceptor
import retrofit2.Retrofit
import retrofit2.converter.moshi.MoshiConverterFactory
import java.util.concurrent.TimeUnit

object NetworkModule {
    private val moshi: Moshi = Moshi.Builder()
        .addLast(KotlinJsonAdapterFactory())
        .build()

    private val okHttpClient: OkHttpClient = OkHttpClient.Builder()
        .connectTimeout(15, TimeUnit.SECONDS)
        .readTimeout(30, TimeUnit.SECONDS)
        .addInterceptor(
            HttpLoggingInterceptor().apply {
                level = if (BuildConfig.DEBUG) {
                    HttpLoggingInterceptor.Level.BASIC
                } else {
                    HttpLoggingInterceptor.Level.NONE
                }
            }
        )
        .build()

    val supabaseUrl: String
        get() = BuildConfig.SUPABASE_URL.trim().trimEnd('/')

    val supabaseAnonKey: String
        get() = BuildConfig.SUPABASE_ANON_KEY.trim()

    val backendBaseUrl: String
        get() = BuildConfig.VENOM_API_BASE_URL.trim().trimEnd('/')

    val isSupabaseConfigured: Boolean
        get() = supabaseUrl.startsWith("https://") &&
            !supabaseUrl.contains("PLACEHOLDER") &&
            supabaseAnonKey.isNotBlank() &&
            !supabaseAnonKey.contains("PLACEHOLDER")

    val isBackendApiConfigured: Boolean
        get() = (backendBaseUrl.startsWith("https://") || backendBaseUrl.startsWith("http://")) &&
            !backendBaseUrl.contains("PLACEHOLDER")

    fun createSupabaseAuthService(): SupabaseAuthService? {
        if (!isSupabaseConfigured) return null
        return Retrofit.Builder()
            .baseUrl("$supabaseUrl/")
            .client(okHttpClient)
            .addConverterFactory(MoshiConverterFactory.create(moshi))
            .build()
            .create(SupabaseAuthService::class.java)
    }

    fun createSupabaseRestService(): SupabaseRestService? {
        if (!isSupabaseConfigured) return null
        return Retrofit.Builder()
            .baseUrl("$supabaseUrl/")
            .client(okHttpClient)
            .addConverterFactory(MoshiConverterFactory.create(moshi))
            .build()
            .create(SupabaseRestService::class.java)
    }

    fun createVenomBackendService(): VenomBackendService? {
        if (!isBackendApiConfigured) return null
        return Retrofit.Builder()
            .baseUrl("$backendBaseUrl/")
            .client(okHttpClient)
            .addConverterFactory(MoshiConverterFactory.create(moshi))
            .build()
            .create(VenomBackendService::class.java)
    }
}
