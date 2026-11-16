package expo.modules.paymentnotifications

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject
import kotlin.math.abs

/** Pending payments waiting for the user, plus recent sightings for de-duplication. */
object PaymentStore {
  private const val PREFS = "budgeter_detected_payments"
  // SMS, the UPI app and the bank email for one payment usually land within minutes.
  // two identical-amount payments without UPI refs inside this window merge into one.
  private const val SAME_PAYMENT_WINDOW_MS = 20 * 60 * 1000L

  private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

  /** Saves the payment unless it's a repeat of one seen recently. Returns the new id, or null for a duplicate. */
  @Synchronized
  fun add(ctx: Context, p: DetectedPayment, postedAt: Long, source: String, text: String): String? {
    val prefs = prefs(ctx)
    val recent = JSONArray(prefs.getString("recent", "[]"))
    val kept = JSONArray()
    var duplicate = false
    for (i in 0 until recent.length()) {
      val r = recent.getJSONObject(i)
      val dt = abs(postedAt - r.getLong("at"))
      if (dt > SAME_PAYMENT_WINDOW_MS * 3) continue
      kept.put(r)
      val refs = listOf(r.optString("ref"), p.ref.orEmpty())
      val refsClash = refs.all { it.isNotEmpty() } && refs[0] != refs[1]
      if (r.getLong("amount") == p.amountPaise && dt <= SAME_PAYMENT_WINDOW_MS && !refsClash) duplicate = true
    }
    kept.put(JSONObject().put("amount", p.amountPaise).put("at", postedAt).put("ref", p.ref ?: ""))
    val edit = prefs.edit().putString("recent", kept.toString())
    if (duplicate) {
      edit.apply()
      return null
    }
    val id = "det_$postedAt"
    val pending = JSONArray(prefs.getString("pending", "[]")).put(
      JSONObject()
        .put("id", id)
        .put("amount", p.amountPaise)
        .put("payee", p.payee ?: "")
        .put("postedAt", postedAt)
        .put("source", source)
        .put("text", text.take(300)),
    )
    edit.putString("pending", pending.toString()).apply()
    return id
  }

  fun pending(ctx: Context): String = prefs(ctx).getString("pending", "[]")!!

  @Synchronized
  fun remove(ctx: Context, id: String) {
    val all = JSONArray(pending(ctx))
    val left = JSONArray()
    for (i in 0 until all.length()) all.getJSONObject(i).let { if (it.getString("id") != id) left.put(it) }
    prefs(ctx).edit().putString("pending", left.toString()).apply()
  }
}
