package com.cipherchat.message;

import com.cipherchat.message.dto.*;
import com.cipherchat.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
public class MessageController {

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    @PostMapping("/api/conversations/{conversationId}/messages")
    public ResponseEntity<MessageResponse> send(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal CurrentUser currentUser,
            @RequestHeader(value = "X-Device-Id") UUID deviceId,
            @Valid @RequestBody CreateMessageRequest req) {
        MessageResponse resp = messageService.createMessage(
                conversationId, currentUser.getUserId(), deviceId, req);
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/api/conversations/{conversationId}/messages")
    public ResponseEntity<List<MessageResponse>> history(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal CurrentUser currentUser,
            @RequestParam(required = false) Instant before,
            @RequestParam(defaultValue = "50") int limit) {
        return ResponseEntity.ok(messageService.getHistory(
                conversationId, currentUser.getUserId(), currentUser.getDeviceId(), before, limit));
    }

    @GetMapping("/api/conversations/{conversationId}/history-envelopes")
    public ResponseEntity<List<EnvelopeResponse>> historyEnvelopes(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal CurrentUser currentUser,
            @RequestParam(required = false) Instant after,
            @RequestParam(defaultValue = "200") int limit) {
        return ResponseEntity.ok(messageService.getHistoryEnvelopes(
                conversationId, currentUser.getUserId(), after, limit));
    }

    @GetMapping("/api/conversations/{conversationId}/member-keys")
    public ResponseEntity<MemberKeysResponse> memberKeys(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal CurrentUser currentUser) {
        return ResponseEntity.ok(messageService.getMemberKeys(
                conversationId, currentUser.getUserId()));
    }

    @GetMapping("/api/sync/envelopes")
    public ResponseEntity<List<EnvelopeResponse>> sync(
            @AuthenticationPrincipal CurrentUser currentUser,
            @RequestParam UUID deviceId,
            @RequestParam(required = false) Instant after) {
        return ResponseEntity.ok(messageService.syncEnvelopes(deviceId, currentUser.getUserId(), after));
    }

    @PostMapping("/api/message-envelopes/{envelopeId}/delivered")
    public ResponseEntity<Void> delivered(
            @PathVariable UUID envelopeId,
            @AuthenticationPrincipal CurrentUser currentUser) {
        messageService.markDelivered(envelopeId, currentUser.getUserId());
        return ResponseEntity.ok().build();
    }

    @PostMapping("/api/message-envelopes/{envelopeId}/read")
    public ResponseEntity<Void> read(
            @PathVariable UUID envelopeId,
            @AuthenticationPrincipal CurrentUser currentUser) {
        messageService.markRead(envelopeId, currentUser.getUserId());
        return ResponseEntity.ok().build();
    }

    @PostMapping("/api/message-envelopes/batch-read")
    public ResponseEntity<Void> batchRead(
            @AuthenticationPrincipal CurrentUser currentUser,
            @RequestBody BatchReadRequest req) {
        messageService.batchMarkRead(req.envelopeIds(), currentUser.getUserId());
        return ResponseEntity.ok().build();
    }

    @DeleteMapping("/api/conversations/{conversationId}/messages/{messageId}")
    public ResponseEntity<Void> deleteMessage(
            @PathVariable UUID conversationId,
            @PathVariable UUID messageId,
            @AuthenticationPrincipal CurrentUser currentUser) {
        messageService.softDeleteMessage(messageId, conversationId, currentUser.getUserId());
        return ResponseEntity.noContent().build();
    }
}
