package com.experloom.app

import android.net.Uri
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.solana.mobilewalletadapter.clientlib.ConnectionIdentity
import com.solana.mobilewalletadapter.clientlib.MobileWalletAdapter
import com.solana.mobilewalletadapter.clientlib.Solana
import com.solana.mobilewalletadapter.clientlib.TransactionResult
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch

/**
 * Native Mobile Wallet Adapter bridge for the Experloom web app.
 * A WebView cannot host the MWA local-association WebSocket, so wallet requests run natively.
 * One adapter instance is kept so the wallet's auth token is reused between connect, sign-in and payments.
 * Experloom's server is the fee payer and broadcasts: the wallet only signs (signTransactions), it never sends.
 */
@CapacitorPlugin(name = "Mwa")
class MwaPlugin : Plugin() {
    private val scope = CoroutineScope(Dispatchers.Main)
    private var adapter: MobileWalletAdapter? = null
    private var cluster = "mainnet"

    private fun adapterFor(call: PluginCall): MobileWalletAdapter {
        val wanted = if (call.getString("cluster") == "devnet") "devnet" else "mainnet"
        val current = adapter
        if (current != null && wanted == cluster) return current
        cluster = wanted
        val created = MobileWalletAdapter(
            connectionIdentity = ConnectionIdentity(
                identityUri = Uri.parse("https://experloom.com"),
                iconUri = Uri.parse("icons/icon-192.png"),
                identityName = "Experloom"
            )
        )
        created.blockchain = if (wanted == "devnet") Solana.Devnet else Solana.Mainnet
        adapter = created
        return created
    }

    private fun b64(bytes: ByteArray) = Base64.encodeToString(bytes, Base64.NO_WRAP)
    private fun unb64(text: String) = Base64.decode(text, Base64.NO_WRAP)

    private fun <T> run(call: PluginCall, block: suspend com.solana.mobilewalletadapter.clientlib.AdapterOperations.(ByteArray) -> T, done: (T, ByteArray) -> JSObject) {
        val sender = (activity as MainActivity).activityResultSender
        val mwa = adapterFor(call)
        scope.launch {
            try {
                val result = mwa.transact(sender) { auth ->
                    val pubkey = auth.accounts.first().publicKey
                    Pair(block(pubkey), pubkey)
                }
                when (result) {
                    is TransactionResult.Success -> call.resolve(done(result.payload.first, result.payload.second))
                    is TransactionResult.NoWalletFound -> call.reject("No Solana wallet app supporting Mobile Wallet Adapter was found.", "no_wallet")
                    is TransactionResult.Failure -> call.reject(result.e.message ?: "mwa_failure", "mwa_failure")
                }
            } catch (e: Exception) {
                call.reject(e.message ?: "mwa_exception", "mwa_exception")
            }
        }
    }

    /** Authorize the wallet and return its account (base64 public key). */
    @PluginMethod
    fun authorize(call: PluginCall) {
        run(call, { _ -> Unit }) { _, pubkey -> JSObject().apply { put("publicKey", b64(pubkey)) } }
    }

    /** Sign an arbitrary message (sign-in challenge). Returns the 64-byte signature. */
    @PluginMethod
    fun signMessage(call: PluginCall) {
        val message = call.getString("message") ?: return call.reject("no_message")
        run(call, { pubkey ->
            signMessagesDetached(arrayOf(unb64(message)), arrayOf(pubkey)).messages.first().signatures.first()
        }) { signature, pubkey -> JSObject().apply { put("publicKey", b64(pubkey)); put("signature", b64(signature)) } }
    }

    /** Sign (but do not send) a serialized transaction that the server already signed as fee payer. */
    @PluginMethod
    fun signTransaction(call: PluginCall) {
        val tx = call.getString("transaction") ?: return call.reject("no_transaction")
        run(call, { _ ->
            signTransactions(arrayOf(unb64(tx))).signedPayloads.first()
        }) { signed, pubkey -> JSObject().apply { put("publicKey", b64(pubkey)); put("transaction", b64(signed)) } }
    }

    /** Forget the authorization (disconnect). */
    @PluginMethod
    fun disconnect(call: PluginCall) {
        adapter = null
        call.resolve()
    }
}
