
package com.briefready.controller;

import java.util.Map;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;
import org.springframework.web.server.ResponseStatusException;

import com.briefready.service.BriefReadyService;

@RestController
@RequestMapping("/api")
public class BriefReadyController {

    private final BriefReadyService briefReadyService;

    public BriefReadyController(BriefReadyService briefReadyService) {
        this.briefReadyService = briefReadyService;
    }

    // Backend health check
    @GetMapping("/health")
    public Map<String, Object> health() {
        return Map.of(
            "status", "UP",
            "application", "BriefReady",
            "message", "BriefReady backend is running"
        );
    }

    // Analyze original client message
    @PostMapping("/analyze")
    public Map<String, Object> analyze(
            @RequestBody(required = false) Map<String, Object> request) {

        String message = getMessage(request, "message");

        if (message.isBlank() || message.length() < 10) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Please provide a client message containing at least 10 characters."
            );
        }

        if (message.length() > 15000) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "The client message cannot exceed 15000 characters."
            );
        }

        return briefReadyService.analyze(message);
    }

    // Merge client reply
    @PostMapping("/reply/merge")
    public Map<String, Object> mergeReply(
            @RequestBody(required = false) Map<String, Object> request) {

        String reply = getMessage(request, "reply");
        String originalMessage = getMessage(request, "originalMessage");

        if (originalMessage.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Original client message is missing."
            );
        }

        if (reply.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Please provide the client's reply."
            );
        }

        if (reply.length() > 15000 || originalMessage.length() > 15000) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Messages cannot exceed 15000 characters."
            );
        }

        return briefReadyService.mergeReply(originalMessage, reply);
    }

    // Validate final brief
    @PostMapping("/brief/validate")
    public Map<String, Object> validateBrief(
            @RequestBody(required = false) Map<String, Object> request) {

        String briefText = getMessage(request, "briefText");

        if (briefText.isBlank()) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Brief content is empty."
            );
        }

        if (briefText.length() > 30000) {
            throw new ResponseStatusException(
                HttpStatus.BAD_REQUEST,
                "Brief content cannot exceed 30000 characters."
            );
        }

        return briefReadyService.validateBrief(request);
    }

    // Safely extract request values
    private String getMessage(
            Map<String, Object> request,
            String key) {

        if (request == null) {
            return "";
        }

        Object value = request.get(key);

        return value == null ? "" : value.toString();
    }
}
