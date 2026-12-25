package com.assawin.app;

import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.graphics.Color;
import android.net.Uri;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;

/** Couleur derrière la barre d'état (Android 15 et plus ne laisse plus la barre se colorer elle-même) et ouverture d'un fichier dans une autre application. */
@CapacitorPlugin(name = "Ecran")
public class EcranPlugin extends Plugin {

    @PluginMethod
    public void fond(PluginCall call) {
        try {
            final int couleur = Color.parseColor(call.getString("couleur", "#10171B"));
            getBridge().executeOnMainThread(() -> {
                getActivity().getWindow().getDecorView().setBackgroundColor(couleur);
                call.resolve();
            });
        } catch (IllegalArgumentException e) {
            call.reject("Couleur inconnue");
        }
    }

    @PluginMethod
    public void ouvrir(PluginCall call) {
        try {
            File fichier = new File(Uri.parse(call.getString("uri", "")).getPath()).getCanonicalFile();
            // seuls les fichiers que l'application vient de préparer peuvent sortir
            if (!fichier.getPath().startsWith(new File(getContext().getCacheDir(), "partage").getCanonicalPath() + File.separator)) {
                call.reject("Fichier refusé");
                return;
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", fichier);
            Intent i = new Intent(Intent.ACTION_VIEW).setDataAndType(uri, call.getString("type", "application/octet-stream")).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            getActivity().startActivity(i);
            call.resolve();
        } catch (ActivityNotFoundException e) {
            call.reject("Aucune application pour ce fichier");
        } catch (Exception e) {
            call.reject("Ouverture impossible");
        }
    }
}
