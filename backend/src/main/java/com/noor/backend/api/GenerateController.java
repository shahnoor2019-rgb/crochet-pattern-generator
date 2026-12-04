package com.noor.backend.api;

import com.noor.backend.engine.Gauge;
import com.noor.backend.engine.Round;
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
        Gauge gauge = new Gauge(request.gauge().stitchesPerInch(), request.gauge().rowsPerInch());

        List<GenerateResponse.PartPattern> parts = request.parts().stream()
                .map(part -> {
                    List<Round> rounds = ShapeFactory.create(part).generate(gauge);
                    return new GenerateResponse.PartPattern(
                            part.name(),
                            part.type(),
                            (int) rounds.stream().filter(r -> !r.isNote()).count(),
                            rounds.stream().map(Round::toString).toList());
                })
                .toList();

        return new GenerateResponse(parts);
    }
}