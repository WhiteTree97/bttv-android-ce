import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import com.android.tools.smali.dexlib2.Opcodes;
import com.android.tools.smali.dexlib2.writer.builder.DexBuilder;
import com.android.tools.smali.dexlib2.writer.io.FileDataStore;
import brut.androlib.mod.SmaliMod;

/** Explicit source-list assembler using the pinned Apktool implementation. */
public final class Twitch32Assemble {
    public static void main(String[] args) throws Exception {
        if (args.length != 2 || Files.exists(Path.of(args[1]))) {
            throw new IllegalArgumentException("Require source list and fresh output");
        }
        DexBuilder builder = new DexBuilder(Opcodes.forApi(28));
        int count = 0;
        for (String name : Files.readAllLines(Path.of(args[0]))) {
            if (!name.endsWith(".smali") || !Files.isRegularFile(Path.of(name))) {
                throw new IllegalArgumentException("Invalid assembly input");
            }
            if (!SmaliMod.assembleSmaliFile(new File(name), builder, 28, false, false)) {
                throw new IllegalStateException("Assembly failed");
            }
            count++;
        }
        if (count == 0) {
            throw new IllegalArgumentException("Empty assembly input");
        }
        FileDataStore output = new FileDataStore(new File(args[1]));
        try {
            builder.writeTo(output);
        } finally {
            output.close();
        }
        System.out.println("Assembled class files: " + count);
    }
}
