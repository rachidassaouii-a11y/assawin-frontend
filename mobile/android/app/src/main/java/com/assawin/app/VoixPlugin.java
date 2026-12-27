package com.assawin.app;

import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Synthèse vocale française du téléphone : la page web d'une application Android n'en a pas. */
@CapacitorPlugin(name = "Voix")
public class VoixPlugin extends Plugin {

    private final Map<String, PluginCall> enCours = new ConcurrentHashMap<>();
    private TextToSpeech moteur;
    private boolean pret;

    @PluginMethod
    public void parler(PluginCall call) {
        getBridge().executeOnMainThread(() -> {
            if (pret) {
                dire(call);
                return;
            }
            if (moteur != null) moteur.shutdown();   // un premier démarrage a échoué ou n'est pas fini : on repart de zéro
            moteur = new TextToSpeech(getContext(), etat -> getBridge().executeOnMainThread(() -> {
                pret = etat == TextToSpeech.SUCCESS && moteur != null && moteur.setLanguage(Locale.FRANCE) >= TextToSpeech.LANG_AVAILABLE;
                if (!pret) {
                    call.reject("Aucune voix française sur ce téléphone");
                    return;
                }
                moteur.setOnUtteranceProgressListener(new UtteranceProgressListener() {
                    @Override public void onStart(String id) {}
                    @Override public void onDone(String id) { finir(id, true); }
                    @Override public void onStop(String id, boolean interrompu) { finir(id, true); }
                    @Override public void onError(String id) { finir(id, false); }
                });
                dire(call);
            }));
        });
    }

    @PluginMethod
    public void couper(PluginCall call) {
        if (moteur != null) moteur.stop();
        call.resolve();
    }

    private void dire(PluginCall call) {
        String id = call.getCallbackId();
        Bundle reglages = new Bundle();
        reglages.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, call.getFloat("volume", 0.8f));
        moteur.setSpeechRate(call.getFloat("debit", 1.05f));
        enCours.put(id, call);
        if (moteur.speak(call.getString("texte", ""), TextToSpeech.QUEUE_FLUSH, reglages, id) != TextToSpeech.SUCCESS) finir(id, false);
    }

    private void finir(String id, boolean ok) {
        PluginCall call = enCours.remove(id);
        if (call == null) return;
        if (ok) call.resolve(); else call.reject("Lecture impossible");
    }

    @Override
    protected void handleOnDestroy() {
        if (moteur != null) moteur.shutdown();
        moteur = null;
        pret = false;
    }
}
