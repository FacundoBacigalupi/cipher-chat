package com.cipherchat.verification;

import com.cipherchat.user.User;
import com.cipherchat.user.UserService;
import com.cipherchat.verification.dto.VerificationStatusResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.util.UUID;

@Service
public class UserVerificationService {

    private final UserVerificationRepository repository;
    private final UserService userService;

    public UserVerificationService(UserVerificationRepository repository, UserService userService) {
        this.repository = repository;
        this.userService = userService;
    }

    public VerificationStatusResponse getStatus(UUID verifierId, UUID verifiedUserId) {
        return repository.findByVerifierIdAndVerifiedUserId(verifierId, verifiedUserId)
                .map(v -> new VerificationStatusResponse(verifiedUserId, true, v.getFingerprint(), v.getVerifiedAt()))
                .orElse(new VerificationStatusResponse(verifiedUserId, false, null, null));
    }

    @Transactional
    public VerificationStatusResponse verify(UUID verifierId, UUID verifiedUserId, String fingerprint) {
        if (verifierId.equals(verifiedUserId)) {
            throw new IllegalArgumentException("Cannot verify yourself");
        }
        if (fingerprint == null || fingerprint.isBlank()) {
            throw new IllegalArgumentException("Fingerprint is required");
        }

        User verifier = userService.getById(verifierId);
        User verifiedUser = userService.getById(verifiedUserId);
        Instant now = Instant.now();

        UserVerification verification = repository
                .findByVerifierIdAndVerifiedUserId(verifierId, verifiedUserId)
                .orElseGet(UserVerification::new);
        verification.setVerifier(verifier);
        verification.setVerifiedUser(verifiedUser);
        verification.setFingerprint(fingerprint.trim());
        if (verification.getVerifiedAt() == null) {
            verification.setVerifiedAt(now);
        }
        verification.setUpdatedAt(now);

        UserVerification saved = repository.save(verification);
        return new VerificationStatusResponse(verifiedUserId, true, saved.getFingerprint(), saved.getVerifiedAt());
    }
}
