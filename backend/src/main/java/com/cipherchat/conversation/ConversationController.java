package com.cipherchat.conversation;

import com.cipherchat.conversation.dto.*;
import com.cipherchat.security.CurrentUser;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/conversations")
public class ConversationController {

    private final ConversationService conversationService;

    public ConversationController(ConversationService conversationService) {
        this.conversationService = conversationService;
    }

    @PostMapping("/group")
    public ResponseEntity<ConversationResponse> createGroup(
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody CreateGroupConversationRequest req) {
        return ResponseEntity.ok(conversationService.createGroup(currentUser.getUserId(), req));
    }

    @PutMapping("/{conversationId}/details")
    public ResponseEntity<ConversationResponse> updateGroupDetails(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody UpdateGroupDetailsRequest req) {
        return ResponseEntity.ok(conversationService.updateGroupDetails(conversationId, currentUser.getUserId(), req));
    }

    @PostMapping("/{conversationId}/members")
    public ResponseEntity<ConversationResponse> addGroupMember(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody AddGroupMemberRequest req) {
        return ResponseEntity.ok(conversationService.addGroupMember(conversationId, currentUser.getUserId(), req.memberUserId()));
    }

    @DeleteMapping("/{conversationId}/members/me")
    public ResponseEntity<Void> leaveGroup(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal CurrentUser currentUser) {
        conversationService.leaveGroup(conversationId, currentUser.getUserId());
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/direct")
    public ResponseEntity<ConversationResponse> createDirect(
            @AuthenticationPrincipal CurrentUser currentUser,
            @Valid @RequestBody CreateDirectConversationRequest req) {
        return ResponseEntity.ok(conversationService.createOrGetDirect(currentUser.getUserId(), req));
    }

    @GetMapping
    public ResponseEntity<List<ConversationResponse>> list(@AuthenticationPrincipal CurrentUser currentUser) {
        return ResponseEntity.ok(conversationService.listForUser(currentUser.getUserId()));
    }

    @GetMapping("/{conversationId}")
    public ResponseEntity<ConversationResponse> get(
            @PathVariable UUID conversationId,
            @AuthenticationPrincipal CurrentUser currentUser) {
        return ResponseEntity.ok(conversationService.getById(conversationId, currentUser.getUserId()));
    }
}
