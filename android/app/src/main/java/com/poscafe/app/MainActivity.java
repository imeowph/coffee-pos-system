package com.poscafe.app;

import android.os.Build;
import android.os.Bundle;
import android.view.ViewGroup.MarginLayoutParams;
import androidx.core.graphics.Insets;
import androidx.core.view.ViewCompat;
import androidx.core.view.WindowInsetsCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        // Without a WebView, Capacitor only shows a message.
        if (getBridge() == null) return;
        // From Android 15 the app is drawn behind the system bars and the keyboard. Older versions
        // make room for both by themselves (adjustResize in the manifest).
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.VANILLA_ICE_CREAM) keepClearOfKeyboard();
    }

    /** Replaces Capacitor's adjustMarginsForEdgeToEdge, which leaves out the keyboard. */
    private void keepClearOfKeyboard() {
        int covered =
            WindowInsetsCompat.Type.systemBars() | WindowInsetsCompat.Type.displayCutout() | WindowInsetsCompat.Type.ime();
        ViewCompat.setOnApplyWindowInsetsListener(getBridge().getWebView(), (view, windowInsets) -> {
            Insets insets = windowInsets.getInsets(covered);
            MarginLayoutParams margins = (MarginLayoutParams) view.getLayoutParams();
            margins.setMargins(insets.left, insets.top, insets.right, insets.bottom);
            view.setLayoutParams(margins);
            return WindowInsetsCompat.CONSUMED;
        });
    }
}
