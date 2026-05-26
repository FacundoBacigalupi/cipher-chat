package com.cipherchat.auth;

import com.cipherchat.device.Device;
import com.cipherchat.user.User;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Instant;
import java.util.Base64;
import java.util.UUID;

@Service
public class RefreshTokenService {

    private final RefreshTokenRepository refreshTokenRepository;
    private final long refreshTokenDays;

    public RefreshTokenService(RefreshTokenRepository refreshTokenRepository,
                               @Value("${cipherchat.refresh-token-days:30}") long refreshTokenDays) {
        this.refreshTokenRepository = refreshTokenRepository;
        this.refreshTokenDays = refreshTokenDays;
    }

    @Transactional
    public String createRefreshToken(User user, Device device) {
        String rawToken = UUID.randomUUID().toString();
        String hash = hash(rawToken);

        RefreshToken rt = new RefreshToken();
        rt.setUser(user);
        rt.setDevice(device);
        rt.setTokenHash(hash);
        rt.setExpiresAt(Instant.now().plusSeconds(refreshTokenDays * 86400));
        refreshTokenRepository.save(rt);

        return rawToken;
    }

    @Transactional
    public RefreshToken validateAndRotate(String rawToken) {
        String hash = hash(rawToken);
        RefreshToken rt = refreshTokenRepository.findByTokenHash(hash)
                .orElseThrow(() -> new IllegalArgumentException("Invalid refresh token"));
        if (!rt.isValid()) {
            throw new IllegalArgumentException("Refresh token expired or revoked");
        }
        rt.setRevokedAt(Instant.now());
        refreshTokenRepository.save(rt);
        return rt;
    }

    @Transactional
    public void revokeByTokenHash(String rawToken) {
        String hash = hash(rawToken);
        refreshTokenRepository.findByTokenHash(hash).ifPresent(rt -> {
            rt.setRevokedAt(Instant.now());
            refreshTokenRepository.save(rt);
        });
    }

    private String hash(String raw) {
        try {
            MessageDigest digest = MessageDigest.getInstance("SHA-256");
            byte[] bytes = digest.digest(raw.getBytes());
            return Base64.getEncoder().encodeToString(bytes);
        } catch (NoSuchAlgorithmException e) {
            throw new RuntimeException(e);
        }
    }
}
