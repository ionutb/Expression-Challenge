package app.family.partygame;

import android.content.ClipData;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import androidx.core.content.FileProvider;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.OutputStream;

/** Saves a picture from the game to the phone's gallery, or hands it to another app. */
@CapacitorPlugin(name = "PhotoKeeper")
public class PhotoKeeper extends Plugin {

    private static final String ALBUM = "Expression Challenge";

    @PluginMethod
    public void save(PluginCall call) {
        // Before Android 10 this would need access to all files on the phone.
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.Q) {
            call.reject("Needs Android 10", "OLD_ANDROID");
            return;
        }
        ContentResolver resolver = getContext().getContentResolver();
        Uri photo = null;
        try {
            byte[] data = readData(call);
            ContentValues values = new ContentValues();
            values.put(MediaStore.Images.Media.DISPLAY_NAME, readName(call));
            values.put(MediaStore.Images.Media.MIME_TYPE, "image/jpeg");
            values.put(MediaStore.Images.Media.RELATIVE_PATH, Environment.DIRECTORY_PICTURES + "/" + ALBUM);
            values.put(MediaStore.Images.Media.IS_PENDING, 1);
            photo = resolver.insert(MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), values);
            if (photo == null) throw new IOException("The gallery refused the photo");
            try (OutputStream output = resolver.openOutputStream(photo)) {
                if (output == null) throw new IOException("The gallery gave no file");
                output.write(data);
            }
            values.clear();
            values.put(MediaStore.Images.Media.IS_PENDING, 0);
            resolver.update(photo, values, null, null);
            call.resolve();
        } catch (Exception error) {
            if (photo != null) resolver.delete(photo, null, null);
            call.reject("Could not save the photo", error);
        }
    }

    @PluginMethod
    public void share(PluginCall call) {
        try {
            File folder = new File(getContext().getCacheDir(), "shared");
            if (!folder.isDirectory() && !folder.mkdirs()) throw new IOException("No folder for the photo");
            // Only the last shared photo is kept; the other app has read the earlier ones by now.
            File[] earlier = folder.listFiles();
            if (earlier != null) for (File file : earlier) file.delete();
            File file = new File(folder, readName(call));
            try (OutputStream output = new FileOutputStream(file)) {
                output.write(readData(call));
            }
            Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", file);
            Intent send = new Intent(Intent.ACTION_SEND)
                .setType("image/jpeg")
                .putExtra(Intent.EXTRA_STREAM, uri)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            send.setClipData(ClipData.newRawUri(null, uri));
            getActivity().startActivity(Intent.createChooser(send, null));
            call.resolve();
        } catch (Exception error) {
            call.reject("Could not share the photo", error);
        }
    }

    private static byte[] readData(PluginCall call) throws IOException {
        String data = call.getString("data");
        if (data == null || data.isEmpty()) throw new IOException("No photo");
        return Base64.decode(data, Base64.DEFAULT);
    }

    /** Letters, digits and dashes only, so the name can never point to another folder. */
    private static String readName(PluginCall call) {
        String name = call.getString("name", "").replaceAll("\\.jpg$", "").replaceAll("[^A-Za-z0-9-]", "");
        return (name.isEmpty() ? "grimasa" : name) + ".jpg";
    }
}
