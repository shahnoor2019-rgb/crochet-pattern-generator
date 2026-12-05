package com.noor.backend.api;

import com.noor.backend.engine.Gauge;
import com.noor.backend.engine.SizeRules;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Positive;
import java.util.List;
import java.util.Map;
import org.springframework.validation.annotation.Validated;
import org.springframework.web.bind.annotation.*;

// The size rules, so the frontend snaps and checks sizes with the same numbers the generator uses
@RestController
@RequestMapping("/api/limits")
@CrossOrigin(origins = "http://localhost:5173")
@Validated
public class LimitsController {

    public record LimitsResponse(Gauge gauge, Map<String, SizeRules.Limits> parts, List<String> notCrocheted) {}

    public record PartCheck(String name, String kind, boolean tooSmall, double minWidth, double minHeight,
                            double finishedWidth, double finishedHeight, int rounds, double yards,
                            List<String> warnings) {}

    // GET /api/limits?stitchesPerInch=5.25&rowsPerInch=5.75
    @GetMapping
    public LimitsResponse limits(@RequestParam @Positive double stitchesPerInch, @RequestParam @Positive double rowsPerInch) {
        Gauge gauge = new Gauge(stitchesPerInch, rowsPerInch);
        return new LimitsResponse(gauge, SizeRules.limits(gauge), SizeRules.NOT_CROCHETED);
    }

    // Each part's finished size, rounds, yarn and warnings, without writing out the whole pattern
    @PostMapping("/check")
    public List<PartCheck> check(@Valid @RequestBody GenerateRequest request) {
        Gauge projectGauge = PartSizing.gauge(request.gauge());
        return request.parts().stream().map(part -> {
            PartSizing.Worked w = PartSizing.work(part, projectGauge);
            SizeRules.Limits l = w.rule() == null ? null : SizeRules.limits(w.rule(), w.gauge());
            return new PartCheck(part.name(), part.kind(), w.tooSmall(),
                    l == null ? 0 : l.minWidth(), l == null ? 0 : l.minHeight(),
                    w.finished().width(), w.finished().height(), w.roundCount(),
                    Math.round(w.yards() * 10) / 10.0, w.warnings());
        }).toList();
    }
}
