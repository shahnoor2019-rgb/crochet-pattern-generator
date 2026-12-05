package com.noor.backend.api;

import com.noor.backend.engine.Gauge;
import com.noor.backend.engine.Round;
import com.noor.backend.engine.Shape;
import com.noor.backend.engine.SizeRules;
import java.util.ArrayList;
import java.util.List;

// One part worked out at its gauge, with the size rules applied: too-small parts are written at
// their smallest workable size (with a warning), very big ones get a warning, impossible ones an error.
// Both /generate and /limits/check go through here so they always agree.
final class PartSizing {

    record Worked(GenerateRequest.PartInput part, Gauge gauge, SizeRules.Rule rule, boolean tooSmall,
                  SizeRules.Size finished, List<Round> rounds, int roundCount, double yards, List<String> warnings) {}

    private PartSizing() {}

    static Gauge gauge(GenerateRequest.GaugeInput input) {
        return new Gauge(input.stitchesPerInch(), input.rowsPerInch());
    }

    static Worked work(GenerateRequest.PartInput part, Gauge projectGauge) {
        Gauge gauge = part.gauge() != null ? gauge(part.gauge()) : projectGauge;
        SizeRules.Rule rule = SizeRules.ruleFor(part.kind(), part.type());
        double width = part.diameter();
        double height = part.heightOrDiameter();
        SizeRules.requireCrochetable(part.name(), width, height, gauge);

        List<String> warnings = new ArrayList<>();
        boolean tooSmall = SizeRules.tooSmall(rule, width, height, gauge);
        SizeRules.Size finished = SizeRules.snap(rule, width, height, gauge);
        GenerateRequest.PartInput worked = part;
        if (tooSmall) {
            warnings.add(tooSmallMessage(rule, gauge));
            worked = part.resized(finished.width(), finished.height());
        }

        Shape shape = ShapeFactory.create(worked);
        List<Round> rounds = shape.generate(gauge);
        warnings.addAll(shape.warnings(gauge));
        int roundCount = (int) rounds.stream().filter(r -> !r.isNote()).count();
        double yards = SizeRules.yards(rounds, gauge);
        if (roundCount > SizeRules.MANY_ROUNDS || yards > SizeRules.LOTS_OF_YARN) {
            warnings.add("This part needs about " + roundCount + " rounds and " + Math.round(yards)
                    + " yd of yarn. That's a big project; a thicker yarn would make it quicker.");
        }
        return new Worked(part, gauge, rule, tooSmall, finished, rounds, roundCount, yards, warnings);
    }

    static String tooSmallMessage(SizeRules.Rule rule, Gauge gauge) {
        SizeRules.Limits l = SizeRules.limits(rule, gauge);
        String smallest = rule.height() == SizeRules.Height.ROWS && !rule.eitherSide() && l.minHeight() > 0
                ? inches(l.minWidth()) + " wide and " + inches(l.minHeight()) + " tall"
                : inches(l.minWidth());
        return "Too small to crochet at this gauge: the smallest " + rule.label() + " is " + smallest
                + ", so it's written at that size. Use a thinner yarn for it, or embroider it instead.";
    }

    private static String inches(double v) {
        return SizeRules.inches(v);
    }
}
