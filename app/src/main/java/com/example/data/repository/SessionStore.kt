package com.example.data.repository

import android.content.Context
import androidx.datastore.preferences.core.booleanPreferencesKey
import androidx.datastore.preferences.core.edit
import androidx.datastore.preferences.core.stringPreferencesKey
import androidx.datastore.preferences.preferencesDataStore
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.map

private val Context.venomPrefs by preferencesDataStore(name = "venom_session_prefs")

data class StoredSession(
    val accessToken: String? = null,
    val userId: String? = null,
    val email: String? = null,
    val reducedMotion: Boolean = false
)

class SessionStore(private val context: Context) {
    private object Keys {
        val ACCESS_TOKEN = stringPreferencesKey("supabase_access_token")
        val USER_ID = stringPreferencesKey("supabase_user_id")
        val USER_EMAIL = stringPreferencesKey("supabase_user_email")
        val REDUCED_MOTION = booleanPreferencesKey("reduced_motion")
    }

    val sessionFlow: Flow<StoredSession> = context.venomPrefs.data.map { prefs ->
        StoredSession(
            accessToken = prefs[Keys.ACCESS_TOKEN],
            userId = prefs[Keys.USER_ID],
            email = prefs[Keys.USER_EMAIL],
            reducedMotion = prefs[Keys.REDUCED_MOTION] ?: false
        )
    }

    suspend fun saveAuthSession(accessToken: String, userId: String, email: String) {
        context.venomPrefs.edit { prefs ->
            prefs[Keys.ACCESS_TOKEN] = accessToken
            prefs[Keys.USER_ID] = userId
            prefs[Keys.USER_EMAIL] = email
        }
    }

    suspend fun clearAuthSession() {
        context.venomPrefs.edit { prefs ->
            prefs.remove(Keys.ACCESS_TOKEN)
            prefs.remove(Keys.USER_ID)
            prefs.remove(Keys.USER_EMAIL)
        }
    }

    suspend fun setReducedMotion(enabled: Boolean) {
        context.venomPrefs.edit { prefs ->
            prefs[Keys.REDUCED_MOTION] = enabled
        }
    }
}
