package com.axis.api;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.util.regex.Pattern;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.io.ClassPathResource;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.util.UriComponentsBuilder;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;

/**
 * What a printed QR code points at:
 *
 *   GET /q/{anchorId}   (e.g. /q/qr-l1-north)
 *
 * Looks the entrance up in the venue bundle to find which floor it is on, then
 * sends the browser (302) to the map app with the start point filled in:
 *
 *   {app.map-url}/?venue={app.venue-id}&floor=L1&from=qr-l1-north
 *
 * Unknown entrances return 404. Change app.map-url in application.properties
 * when the map moves, and the printed QR codes keep working.
 */
@RestController
public class QrRedirectController {

    private static final Pattern SAFE_ANCHOR = Pattern.compile("[a-z0-9-]+");

    private final ObjectMapper mapper;
    private final String mapUrl;
    private final String venueId;

    public QrRedirectController(
            ObjectMapper mapper,
            @Value("${app.map-url}") String mapUrl,
            @Value("${app.venue-id}") String venueId) {
        this.mapper = mapper;
        this.mapUrl = mapUrl.replaceAll("/+$", "");
        this.venueId = venueId;
    }

    @GetMapping("/q/{anchorId}")
    public ResponseEntity<Void> redirect(@PathVariable String anchorId) throws IOException {
        if (!SAFE_ANCHOR.matcher(anchorId).matches()) {
            return ResponseEntity.notFound().build();
        }
        String floor = findFloor(anchorId);
        if (floor == null) {
            return ResponseEntity.notFound().build();
        }
        URI target = UriComponentsBuilder.fromUriString(mapUrl)
                .path("/")
                .queryParam("venue", venueId)
                .queryParam("floor", floor)
                .queryParam("from", anchorId)
                .build()
                .toUri();
        return ResponseEntity.status(HttpStatus.FOUND).location(target).build();
    }

    // searches floors[].entrances[] in the bundle for this anchor_id and returns that floor's short_name
    private String findFloor(String anchorId) throws IOException {
        ClassPathResource bundle = new ClassPathResource("venues/" + venueId + "/venue-bundle.json");
        if (!bundle.exists()) {
            return null;
        }
        try (InputStream in = bundle.getInputStream()) {
            JsonNode root = mapper.readTree(in);
            for (JsonNode floor : root.path("floors")) {
                for (JsonNode entrance : floor.path("entrances")) {
                    if (anchorId.equals(entrance.path("anchor_id").asText())) {
                        return floor.path("short_name").asText();
                    }
                }
            }
        }
        return null;
    }
}
