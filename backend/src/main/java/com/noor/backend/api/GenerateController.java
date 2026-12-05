package com.noor.backend.api;

import com.noor.backend.engine.Gauge;
import com.noor.backend.engine.Round;
import com.noor.backend.engine.Shape;
import jakarta.validation.Valid;
import org.springframework.web.bind.annotation.*;
import java.util.List;

@RestController
@RequestMapping("/api")
@CrossOrigin(origins = "http://localhost:5173")
public class GenerateController {

    @GetMapping("/shapes")
    public List<String> shapes() {
        return List.of("circle", "sphere", "cylinder", "cone");
    }

    @PostMapping("/generate")
    public GenerateResponse generate(@Valid @RequestBody GenerateRequest request) {
        Gauge gauge = gauge(request.gauge());
        List<GenerateResponse.PartPattern> parts = request.parts().stream()
                .map(part -> {
                    // sizes are checked against the size rules: see PartSizing
                    PartSizing.Worked w = PartSizing.work(part, gauge);
                    return new GenerateResponse.PartPattern(part.name(), part.type(), w.roundCount(),
                            w.rounds().stream().map(Round::toString).toList(), w.warnings());
                })
                .toList();
        return new GenerateResponse(parts);
    }

    // Live preview for the profile editor: the pattern and warnings for one drawn shape
    @PostMapping("/custom-shape")
    public GenerateResponse.PartPattern customShape(@Valid @RequestBody CustomShapeRequest request) {
        return pattern("Custom shape", "custom", ShapeFactory.custom(request.profile()), gauge(request.gauge()));
    }

    private static Gauge gauge(GenerateRequest.GaugeInput input) {
        return new Gauge(input.stitchesPerInch(), input.rowsPerInch());
    }

    private static GenerateResponse.PartPattern pattern(String name, String type, Shape shape, Gauge gauge) {
        List<Round> rounds = shape.generate(gauge);
        return new GenerateResponse.PartPattern(
                name,
                type,
                (int) rounds.stream().filter(r -> !r.isNote()).count(),
                rounds.stream().map(Round::toString).toList(),
                shape.warnings(gauge));
    }
}
