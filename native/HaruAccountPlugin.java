package com.haruzaki.aikeyvault;

import android.accounts.AccountManager;
import android.app.Activity;
import android.content.Intent;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

// ปลั๊กอินเลือกบัญชี Google จากเครื่องจริง — เด้งรายชื่อบัญชีทั้งหมดที่อยู่ในเครื่องให้กดเลือก
// ไม่ต้องใช้ OAuth Client ID ใด ๆ ได้อีเมลของบัญชีที่เลือกกลับมาทันที
@CapacitorPlugin(name = "HaruAccount")
public class HaruAccountPlugin extends Plugin {

    @PluginMethod
    public void pickGoogleAccount(PluginCall call) {
        try {
            Intent intent = AccountManager.newChooseAccountIntent(
                null,
                null,
                new String[] { "com.google" },
                null,
                null,
                null,
                null
            );
            startActivityForResult(call, intent, "pickAccountResult");
        } catch (Exception e) {
            call.reject("เปิดตัวเลือกบัญชีไม่สำเร็จ: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void pickAccountResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        try {
            JSObject ret = new JSObject();
            if (result != null && result.getResultCode() == Activity.RESULT_OK && result.getData() != null) {
                String email = result.getData().getStringExtra(AccountManager.KEY_ACCOUNT_NAME);
                ret.put("email", email != null ? email : "");
            } else {
                ret.put("email", ""); // ผู้ใช้กดยกเลิก
            }
            call.resolve(ret);
        } catch (Exception e) {
            call.reject("อ่านผลบัญชีไม่สำเร็จ: " + e.getMessage());
        }
    }
}
