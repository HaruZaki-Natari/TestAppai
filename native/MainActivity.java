package com.haruzaki.aikeyvault;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HaruAccountPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
