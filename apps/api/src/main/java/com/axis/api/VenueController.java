package com.axis.api;

import java.util.regex.Pattern;

import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.Resource;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Serves the files the React map app asks for (see apps/map/src/hooks/useVenueData.ts):
 *
 *   GET /api/venues/{venueId}/bundle        -> venue-bundle.json
 *   GET /api/venues/{venueId}/svg/{file}    -> floor svg, e.g. oakville-place-l1.svg
 *
 * Files live in src/main/resources/venues/{venueId}/.
 * The QR "starting point" (?from=qr-l1-north) is handled by the React app, not here.
 */
@RestController
@RequestMapping("/api/venues")
public class VenueController {

    // only simple names, so nobody can ask for ../../something
    private static final Pattern SAFE_ID = Pattern.compile("[a-z0-9-]+");
    private static final Pattern SAFE_SVG = Pattern.compile("[a-z0-9-]+\\.svg");

    @GetMapping("/{venueId}/bundle")
    public ResponseEntity<Resource> bundle(@PathVariable String venueId) {
        return serve(venueId, "venue-bundle.json", MediaType.APPLICATION_JSON);
    }

    @GetMapping("/{venueId}/svg/{file}")
    public ResponseEntity<Resource> svg(@PathVariable String venueId, @PathVariable String file) {
        if (!SAFE_SVG.matcher(file).matches()) {
            return ResponseEntity.badRequest().build();
        }
        return serve(venueId, file, MediaType.valueOf("image/svg+xml"));
    }

    private ResponseEntity<Resource> serve(String venueId, String file, MediaType type) {
        if (!SAFE_ID.matcher(venueId).matches()) {
            return ResponseEntity.badRequest().build();
        }
        Resource res = new ClassPathResource("venues/" + venueId + "/" + file);
        if (!res.exists()) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok().contentType(type).body(res);
    }
}
