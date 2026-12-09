package com.experloom.app

import android.os.Bundle
import com.getcapacitor.BridgeActivity
import com.solana.mobilewalletadapter.clientlib.ActivityResultSender

class MainActivity : BridgeActivity() {
    // Must be created before the activity is STARTED (registers an activity-result launcher).
    lateinit var activityResultSender: ActivityResultSender

    override fun onCreate(savedInstanceState: Bundle?) {
        activityResultSender = ActivityResultSender(this)
        registerPlugin(MwaPlugin::class.java)
        super.onCreate(savedInstanceState)
    }
}
