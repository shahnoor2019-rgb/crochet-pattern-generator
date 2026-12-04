package com.noor.backend.engine;

import java.util.ArrayList;
import java.util.List;

// A flat circle folded in half and joined through both layers: a classic bear or mouse ear
public class FlatEar implements Shape {
    private final Circle circle;

    public FlatEar(double diameterInches) {
        this.circle = new Circle(diameterInches);
    }

    @Override
    public List<Round> generate(Gauge gauge) {
        List<Round> rounds = new ArrayList<>(circle.generate(gauge));
        int across = rounds.get(rounds.size() - 1).stitchCount() / 2;
        rounds.add(Round.note("Fold in half. Working through both layers, sc across (" + across + " sts)."));
        rounds.add(Round.note("Fasten off, leaving a long tail. Sew the folded edge to the head."));
        return rounds;
    }
}
