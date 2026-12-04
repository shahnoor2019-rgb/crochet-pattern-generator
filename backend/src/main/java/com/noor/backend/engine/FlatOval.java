package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

// An oval worked in rounds around both sides of a foundation chain (muzzles, noses, oval eyes),
// optionally followed by even rounds so it stands out from the surface like a muzzle.
public class FlatOval implements Shape {
    private final double widthInches;
    private final double heightInches;
    private final double depthInches;

    public FlatOval(double widthInches, double heightInches, double depthInches) {
        if (widthInches <= 0 || heightInches <= 0 || depthInches < 0) {
            throw new IllegalArgumentException("Width and height must be positive");
        }
        // Worked along its longer side
        this.widthInches = Math.max(widthInches, heightInches);
        this.heightInches = Math.min(widthInches, heightInches);
        this.depthInches = depthInches;
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        // The straight middle makes up the difference between the width and the height
        int straight = Math.max(0, (int) Math.round((widthInches - heightInches) * gauge.stitchesPerInch()));
        int increaseRounds = Math.max(1, (int) Math.round(heightInches / 2 * gauge.rowsPerInch()));
        int evenRounds = (int) Math.round(depthInches * gauge.rowsPerInch());

        List<Round> rounds = new ArrayList<>();
        int stitches = 0;
        for (int k = 1; k <= increaseRounds; k++) {
            stitches = 2 * straight + 6 * k;
            rounds.add(new Round(k, k == 1 ? firstRound(straight) : increaseRound(k, straight), stitches));
        }
        for (int i = 1; i <= evenRounds; i++) {
            rounds.add(new Round(increaseRounds + i, "sc in each st around", stitches));
        }
        return rounds;
    }

    // 3 sc in the last chain turns the corner; the 2 sc at the end meet the first stitch
    static String firstRound(int straight) {
        String along = straight > 0 ? ", sc in next " + straight : "";
        return "Ch " + (straight + 3) + ", sc in 2nd ch from hook" + along + ", 3 sc in last ch; "
                + "working along the other side of the chain" + (straight > 0 ? ", sc in next " + straight : "")
                + ", 2 sc in last ch";
    }

    // The straight sides stay the same; the 3 + 2 stitches at the two ends each get an increase
    static String increaseRound(int k, int straight) {
        String side = straight > 0 ? ", sc in next " + straight + ", " : ", ";
        return group(k, 1) + side + group(k, 3) + side + group(k, 2);
    }

    private static String group(int k, int times) {
        String unit = k == 2 ? "inc" : "(" + (k - 2) + " sc, inc)";
        return times == 1 ? unit : unit + " x" + times;
    }
}
