package expo.modules.pomodorowidget

import android.appwidget.AppWidgetManager
import android.content.ComponentName
import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

object PomodoroWidgetDataStore {
    private const val PREFS_NAME = "pomodoro_routine_widget_prefs"
    private const val KEY_SNAPSHOT = "widget_snapshot_json"
    private const val KEY_ACTIONS = "pending_actions_json"

    fun saveSnapshot(context: Context, json: String) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_SNAPSHOT, json).apply()
        refreshAllWidgets(context)
    }

    fun getSnapshot(context: Context): JSONObject {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val raw = prefs.getString(KEY_SNAPSHOT, null) ?: return JSONObject()
        return try {
            JSONObject(raw)
        } catch (e: Exception) {
            JSONObject()
        }
    }

    fun enqueueAction(context: Context, action: JSONObject) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val existing = try {
            JSONArray(prefs.getString(KEY_ACTIONS, "[]"))
        } catch (e: Exception) {
            JSONArray()
        }
        action.put("timestamp", System.currentTimeMillis())
        existing.put(action)
        prefs.edit().putString(KEY_ACTIONS, existing.toString()).apply()
    }

    fun getPendingActionsJson(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        return prefs.getString(KEY_ACTIONS, "[]") ?: "[]"
    }

    fun clearPendingActions(context: Context) {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        prefs.edit().putString(KEY_ACTIONS, "[]").apply()
    }

    fun refreshAllWidgets(context: Context) {
        try {
            val mgr = AppWidgetManager.getInstance(context)
            val component = ComponentName(context, PomodoroWidgetProvider::class.java)
            val ids = mgr.getAppWidgetIds(component)
            if (ids.isNotEmpty()) {
                for (id in ids) {
                    PomodoroWidgetProvider.updateWidget(context, mgr, id)
                }
            }
        } catch (e: Exception) {
            e.printStackTrace()
        }
    }
}
