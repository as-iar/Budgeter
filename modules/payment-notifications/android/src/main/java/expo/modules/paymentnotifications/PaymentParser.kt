package expo.modules.paymentnotifications

import java.math.BigDecimal

data class DetectedPayment(val amountPaise: Long, val payee: String?, val ref: String?)

/** Pulls a debit out of a bank SMS / UPI app / bank email notification. Null if it isn't one. */
object PaymentParser {
  private val I = RegexOption.IGNORE_CASE
  private val amount = Regex("""(?:₹|\bRs\.?|\bINR|\bdebited by)\s*([\d,]+(?:\.\d{1,2})?)""", I)
  private val debit = Regex("""\b(debited|paid|sent|spent|payment of|withdrawn|transferred)\b""", I)
  // keyword heuristic; add per-bank patterns if real debits get missed or promos slip through.
  private val notDebit = Regex(
    """\b(otp|requests?|requested|failed|declined|reversed|refund(ed)?|will be debited|is due|due on|cashback|received|credited to your|collect|reminder)\b""",
    I,
  )
  private val upiRef = Regex("""\b(\d{12})\b""")
  private val payee = Regex(
    """\b(?:paid to|sent to|to|at)\s+(?:VPA\s+)?([A-Za-z0-9@._&' -]{2,40}?)(?=\s+(?:on|ref|refno|via|upi|from|dated|using|is|has|was|for)\b|\s+successful|[.,(]|$)""",
    I,
  )

  fun parse(text: String): DetectedPayment? {
    if (!debit.containsMatchIn(text) || notDebit.containsMatchIn(text)) return null
    val raw = amount.find(text)?.groupValues?.get(1)?.replace(",", "") ?: return null
    val paise = raw.toBigDecimalOrNull()?.movePointRight(2)?.toLong() ?: return null
    if (paise <= 0) return null
    val who = payee.find(text)?.groupValues?.get(1)?.trim()
      ?.takeUnless { Regex("""^(a/c|ac|acct|account|your|you|the|xx)""", I).containsMatchIn(it) }
    return DetectedPayment(paise, who, upiRef.find(text)?.value)
  }
}
